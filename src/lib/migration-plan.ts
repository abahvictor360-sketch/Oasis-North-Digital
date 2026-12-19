/**
 * Pure planning for the admin "Sync database" button: which SQL files in
 * supabase/migrations have run, which are new, and which were edited after
 * they ran. No I/O here, so it can be tested without a database.
 */

/**
 * Every migration up to and including this file was applied by hand before
 * the sync button existed. When the tracking table is first created they are
 * recorded as applied without running: several of them wipe and re-seed
 * content, which would undo edits made in the admin since.
 */
export const BASELINE_MIGRATION = "2026-12-20-moncton.sql";

export type MigrationFile = { name: string; checksum: string; sql: string };
export type AppliedMigration = { name: string; checksum: string };

export type MigrationStatus = {
  name: string;
  state: "applied" | "pending" | "changed";
};

/** Only dated .sql files, in the order their names sort. */
export function isMigrationFile(name: string) {
  return /^\d{4}-\d{2}-\d{2}-[\w.-]+\.sql$/.test(name);
}

export function sortMigrations<T extends { name: string }>(files: T[]): T[] {
  return [...files].sort((a, b) => a.name.localeCompare(b.name));
}

export function baselineMigrations<T extends { name: string }>(files: T[]) {
  return files.filter((f) => f.name <= BASELINE_MIGRATION);
}

export function planMigrations(
  files: MigrationFile[],
  applied: AppliedMigration[],
): { status: MigrationStatus[]; pending: MigrationFile[] } {
  const done = new Map(applied.map((a) => [a.name, a.checksum]));
  const ordered = sortMigrations(files);
  const status = ordered.map<MigrationStatus>((f) => {
    const checksum = done.get(f.name);
    if (checksum === undefined) return { name: f.name, state: "pending" };
    if (checksum !== "baseline" && checksum !== f.checksum)
      return { name: f.name, state: "changed" };
    return { name: f.name, state: "applied" };
  });
  return { status, pending: ordered.filter((f) => !done.has(f.name)) };
}
