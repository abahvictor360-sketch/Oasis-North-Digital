import "server-only";
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import postgres from "postgres";
import {
  baselineMigrations,
  isMigrationFile,
  planMigrations,
  sortMigrations,
  type AppliedMigration,
  type MigrationFile,
} from "./migration-plan";

/**
 * Runs supabase/migrations/*.sql against the database from the admin.
 *
 * Needs SUPABASE_DB_URL: the Postgres connection string from Supabase
 * (Connect → Session pooler). It is read on the server only and never sent
 * to the browser. The public anon key cannot change tables, so without this
 * variable the sync page explains what to add instead of running anything.
 */
const DB_URL = process.env.SUPABASE_DB_URL;
export const isMigrationRunnerConfigured = Boolean(DB_URL);

const MIGRATIONS_DIR = path.join(process.cwd(), "supabase", "migrations");
const LOCK_KEY = 726_311_004; // any constant; serialises concurrent syncs

const TRACKING_TABLE = `
  create table if not exists public.schema_migrations (
    name        text primary key,
    checksum    text not null,
    applied_at  timestamptz not null default now()
  );
  alter table public.schema_migrations enable row level security;
`;

function connect() {
  if (!DB_URL) throw new Error("SUPABASE_DB_URL is not set.");
  // prepare: false keeps it compatible with Supabase's transaction pooler too.
  return postgres(DB_URL, {
    max: 1,
    prepare: false,
    idle_timeout: 5,
    onnotice: () => {},
  });
}

export async function readMigrationFiles(): Promise<MigrationFile[]> {
  const names = (await readdir(MIGRATIONS_DIR)).filter(isMigrationFile);
  const files = await Promise.all(
    names.map(async (name) => {
      const sql = await readFile(path.join(MIGRATIONS_DIR, name), "utf8");
      const checksum = createHash("sha256").update(sql).digest("hex");
      return { name, sql, checksum };
    }),
  );
  return sortMigrations(files);
}

/** Creates the tracking table on first use and records the baseline. */
async function ensureTracking(
  sql: postgres.Sql,
  files: MigrationFile[],
): Promise<AppliedMigration[]> {
  return sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(${LOCK_KEY})`;
    await tx.unsafe(TRACKING_TABLE);
    const [{ count }] = await tx<
      { count: number }[]
    >`select count(*)::int as count from public.schema_migrations`;
    if (count === 0) {
      for (const f of baselineMigrations(files)) {
        await tx`insert into public.schema_migrations (name, checksum)
                 values (${f.name}, 'baseline') on conflict do nothing`;
      }
    }
    return tx<AppliedMigration[]>`
      select name, checksum from public.schema_migrations`;
  });
}

export async function migrationStatus() {
  const files = await readMigrationFiles();
  const sql = connect();
  try {
    return planMigrations(files, await ensureTracking(sql, files)).status;
  } finally {
    await sql.end();
  }
}

export type SyncResult = {
  ran: string[];
  failed?: { name: string; error: string };
};

/**
 * Runs each pending file in its own transaction, oldest first, and stops at
 * the first failure. A failed file is rolled back and left pending.
 */
export async function runPendingMigrations(): Promise<SyncResult> {
  const files = await readMigrationFiles();
  const sql = connect();
  const ran: string[] = [];
  try {
    const { pending } = planMigrations(files, await ensureTracking(sql, files));
    for (const file of pending) {
      try {
        await sql.begin(async (tx) => {
          await tx`select pg_advisory_xact_lock(${LOCK_KEY})`;
          const [already] = await tx`
            select 1 from public.schema_migrations where name = ${file.name}`;
          if (already) return; // another sync got there first
          await tx.unsafe(file.sql);
          await tx`insert into public.schema_migrations (name, checksum)
                   values (${file.name}, ${file.checksum})`;
        });
        ran.push(file.name);
      } catch (err) {
        return {
          ran,
          failed: {
            name: file.name,
            error: err instanceof Error ? err.message : String(err),
          },
        };
      }
    }
    return { ran };
  } finally {
    await sql.end();
  }
}
