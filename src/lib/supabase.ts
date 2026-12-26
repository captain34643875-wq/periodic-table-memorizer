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
 * 로그인 상태 유지 설정. 꺼 두면(“0”) 로그인 세션을 sessionStorage에만 보관한다.
 * 그러면 브라우저 탭을 닫을 때 세션이 사라진다.
 */
const KEEP_SIGNED_IN_KEY = "periodic-table-memorizer:keep-signed-in";
const LEGACY_TEMP_SESSION_KEY = "periodic-table-memorizer:temp-session";
const authStorageKey = hasValidUrl ? `sb-${new URL(supabaseUrl).hostname.split(".")[0]}-auth-token` : "";

function prefersTemporarySession(): boolean {
  try {
    return localStorage.getItem(KEEP_SIGNED_IN_KEY) === "0";
  } catch {
    return false;
  }
}

const authStorage = {
  getItem(key: string): string | null {
    try {
      return (prefersTemporarySession() ? sessionStorage : localStorage).getItem(key);
    } catch {
      return null;
    }
  },
  setItem(key: string, value: string): void {
    try {
      if (prefersTemporarySession()) {
        sessionStorage.setItem(key, value);
        localStorage.removeItem(key);
      } else {
        localStorage.setItem(key, value);
        sessionStorage.removeItem(key);
      }
    } catch {
      /* 저장 공간이 막혀도 로그인은 계속된다. */
    }
  },
  removeItem(key: string): void {
    try {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    } catch {
      /* 무시 */
    }
  },
};

/**
 * 로그인 상태 유지 값을 저장하고, 지금 있는 세션 토큰을 그에 맞는 저장소로 옮긴다.
 * keep이 false면 localStorage의 토큰을 sessionStorage로 옮긴다.
 */
export function setKeepSignedIn(keep: boolean): void {
  try {
    localStorage.setItem(KEEP_SIGNED_IN_KEY, keep ? "1" : "0");
    sessionStorage.removeItem(LEGACY_TEMP_SESSION_KEY);
    if (!authStorageKey) return;
    if (keep) {
      const temporary = sessionStorage.getItem(authStorageKey);
      if (temporary !== null) {
        localStorage.setItem(authStorageKey, temporary);
        sessionStorage.removeItem(authStorageKey);
      }
    } else {
      const persistent = localStorage.getItem(authStorageKey);
      if (persistent !== null) {
        sessionStorage.setItem(authStorageKey, persistent);
        localStorage.removeItem(authStorageKey);
      }
    }
  } catch {
    /* 저장 공간이 막혀도 로그인은 계속된다. */
  }
}

/** Supabase가 URL의 해시를 지우기 전에 재설정 링크로 열렸는지 기억한다. */
export const authRecoveryInUrl: boolean = (() => {
  if (typeof window === "undefined") return false;
  try {
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const search = new URLSearchParams(window.location.search);
    if (hash.get("type") === "recovery" || search.get("type") === "recovery") return true;
    const marker = hash.get("auth") === "recovery" || search.get("auth") === "recovery";
    const hasToken = Boolean(
      hash.get("access_token") ||
        search.get("access_token") ||
        search.get("token_hash") ||
        search.get("code"),
    );
    return marker && hasToken;
  } catch {
    return false;
  }
})();

/**
 * Browser-safe Supabase client.
 *
 * Only the publishable key belongs in a Vite client bundle. Never use a
 * service_role or other secret key here.
 */
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabasePublishableKey, { auth: { storage: authStorage } })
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
