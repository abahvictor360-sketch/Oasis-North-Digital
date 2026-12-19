"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import type { SyncResult } from "@/lib/migrations";
import { syncDatabase } from "./actions";

export default function SyncButton({ pending }: { pending: number }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [result, setResult] = useState<SyncResult | null>(null);

  const run = () => {
    if (
      !confirm(
        `Run ${pending} pending migration${pending === 1 ? "" : "s"} on the live database? This cannot be undone from here.`,
      )
    )
      return;
    start(async () => {
      try {
        setResult(await syncDatabase());
      } catch (err) {
        setResult({
          ran: [],
          failed: {
            name: "sync",
            error: err instanceof Error ? err.message : String(err),
          },
        });
      }
      router.refresh();
    });
  };

  return (
    <div>
      <button
        type="button"
        onClick={run}
        disabled={busy || pending === 0}
        className="inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-on-accent transition hover:bg-accent-dim disabled:cursor-not-allowed disabled:opacity-50"
      >
        <RefreshCw className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} />
        {busy
          ? "Syncing…"
          : pending === 0
            ? "Database is up to date"
            : `Sync database (${pending} pending)`}
      </button>
      {result && (
        <div role="status" className="mt-4 space-y-2 text-sm">
          {result.ran.length > 0 && (
            <p className="text-accent">
              Applied: {result.ran.join(", ")}
            </p>
          )}
          {result.failed ? (
            <p className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-red-400">
              {result.failed.name} failed and was rolled back:{" "}
              {result.failed.error}
            </p>
          ) : (
            result.ran.length === 0 && (
              <p className="text-muted">Nothing to apply.</p>
            )
          )}
        </div>
      )}
    </div>
  );
}
