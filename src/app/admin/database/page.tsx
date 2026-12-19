import { CheckCircle2, CircleDashed, TriangleAlert } from "lucide-react";
import {
  isMigrationRunnerConfigured,
  migrationStatus,
} from "@/lib/migrations";
import type { MigrationStatus } from "@/lib/migration-plan";
import SyncButton from "./SyncButton";

export const dynamic = "force-dynamic";

const LABEL: Record<MigrationStatus["state"], string> = {
  applied: "Applied",
  pending: "Pending",
  changed: "Edited after it ran",
};

export default async function DatabasePage() {
  let status: MigrationStatus[] = [];
  let error: string | null = null;
  if (isMigrationRunnerConfigured) {
    try {
      status = await migrationStatus();
    } catch (err) {
      error = err instanceof Error ? err.message : String(err);
    }
  }
  const pending = status.filter((s) => s.state === "pending").length;
  const changed = status.filter((s) => s.state === "changed").length;

  return (
    <div className="max-w-3xl">
      <h1 className="font-display text-2xl font-bold">Database</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        New SQL files added to <code>supabase/migrations</code> appear here as
        pending after a deploy. Sync runs them on the live database, oldest
        first, each in its own transaction. A file that fails is rolled back
        and stays pending.
      </p>

      {!isMigrationRunnerConfigured ? (
        <div className="mt-6 rounded-2xl border border-border bg-bg-card p-6 text-sm leading-relaxed">
          <p className="font-semibold">Sync is not set up yet.</p>
          <p className="mt-2 text-muted">
            Add <code className="text-accent">SUPABASE_DB_URL</code> to the
            hosting environment variables and redeploy. Use the connection
            string from Supabase → Connect → <strong>Session pooler</strong>,
            with your database password filled in. It stays on the server and
            is never sent to the browser.
          </p>
        </div>
      ) : error ? (
        <p className="mt-6 rounded-2xl border border-red-500/40 bg-red-500/10 p-5 text-sm text-red-400">
          Could not reach the database: {error}
        </p>
      ) : (
        <>
          <div className="mt-6">
            <SyncButton pending={pending} />
          </div>
          {changed > 0 && (
            <p className="mt-4 text-sm text-amber-400">
              {changed} file{changed === 1 ? " was" : "s were"} edited after
              running. Edits to applied files are not re-run; add a new
              migration file instead.
            </p>
          )}
          <ul className="mt-8 divide-y divide-border rounded-2xl border border-border bg-bg-card">
            {[...status].reverse().map((m) => (
              <li
                key={m.name}
                className="flex items-center justify-between gap-4 px-5 py-3 text-sm"
              >
                <code className="truncate">{m.name}</code>
                <span
                  className={`flex shrink-0 items-center gap-1.5 text-xs ${
                    m.state === "applied"
                      ? "text-muted"
                      : m.state === "pending"
                        ? "text-accent"
                        : "text-amber-400"
                  }`}
                >
                  {m.state === "applied" ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : m.state === "pending" ? (
                    <CircleDashed className="h-4 w-4" />
                  ) : (
                    <TriangleAlert className="h-4 w-4" />
                  )}
                  {LABEL[m.state]}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
