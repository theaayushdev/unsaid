import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | undefined;

/** Service-role client. Bypasses row level security, so it must stay on the server. */
export function db(): SupabaseClient {
  if (!client) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error("Supabase environment variables are missing.");
    client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      db: { retry: false },
      global: {
        // Fail quickly when the database is down instead of hanging the page.
        fetch: (input, init) =>
          fetch(input, { ...init, cache: "no-store", signal: AbortSignal.timeout(6000) }),
      },
    });
  }
  return client;
}
