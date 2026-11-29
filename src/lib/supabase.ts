import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? "";
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ?? "";

function isValidSupabaseUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

const hasRequiredEnvironmentVariables = Boolean(supabaseUrl && supabasePublishableKey);
const hasValidUrl = isValidSupabaseUrl(supabaseUrl);
const configurationError = !hasRequiredEnvironmentVariables
  ? "Supabase environment variables are not configured."
  : !hasValidUrl
    ? "VITE_SUPABASE_URL is not a valid URL."
    : undefined;

export const isSupabaseConfigured = configurationError === undefined;

/**
 * Browser-safe Supabase client.
 *
 * Only the publishable key belongs in a Vite client bundle. Never use a
 * service_role or other secret key here.
 */
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabasePublishableKey)
  : null;

export type SupabaseConnectionResult = {
  ok: boolean;
  configured: boolean;
  error?: string;
};

/**
 * Checks that the configured Supabase project can be reached.
 * This only asks Auth for the current session; it does not sign in a user or
 * require any database table to exist.
 */
export async function checkSupabaseConnection(): Promise<SupabaseConnectionResult> {
  if (!supabase) {
    return {
      ok: false,
      configured: false,
      error: configurationError ?? "Supabase is not configured.",
    };
  }

  try {
    const { error } = await supabase.auth.getSession();
    if (error) {
      return { ok: false, configured: true, error: error.message };
    }
    return { ok: true, configured: true };
  } catch (error) {
    return {
      ok: false,
      configured: true,
      error: error instanceof Error ? error.message : "Supabase connection failed.",
    };
  }
}
