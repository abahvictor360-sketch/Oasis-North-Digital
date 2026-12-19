"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase";
import { runPendingMigrations, type SyncResult } from "@/lib/migrations";

export async function syncDatabase(): Promise<SyncResult> {
  const sb = await createServerSupabase();
  const user = sb ? (await sb.auth.getUser()).data.user : null;
  if (!user) redirect("/admin/login");

  const result = await runPendingMigrations();
  // Migrations can change any content, so refresh every public page.
  revalidatePath("/", "layout");
  return result;
}
