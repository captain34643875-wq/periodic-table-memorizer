import type { AuthError, Session, User } from "@supabase/supabase-js";
import { supabase } from "./supabase";

export type Profile = {
  id: string;
  nickname: string;
  avatar_url: string | null;
};

export type EmailAuthResult = {
  session: Session | null;
  user: User | null;
  needsEmailConfirmation: boolean;
};

function requireClient() {
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }
  return supabase;
}

export async function signUpWithEmail(email: string, password: string, nickname: string): Promise<EmailAuthResult> {
  const client = requireClient();
  const { data, error } = await client.auth.signUp({
    email,
    password,
    options: { data: { nickname } },
  });
  if (error) throw error;

  if (data.user && data.session) {
    await ensureProfile(data.user, nickname);
  }

  return {
    session: data.session,
    user: data.user,
    needsEmailConfirmation: Boolean(data.user && !data.session),
  };
}

export async function signInWithEmail(email: string, password: string): Promise<EmailAuthResult> {
  const client = requireClient();
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;

  if (data.user) {
    await ensureProfile(data.user);
  }

  return {
    session: data.session,
    user: data.user,
    needsEmailConfirmation: false,
  };
}

export type OAuthProvider = "google" | "apple" | "kakao" | "azure" | "github";

function getAuthRedirectUrl(): string {
  return new URL("/", window.location.origin).toString();
}

export async function signInWithOAuth(provider: OAuthProvider): Promise<void> {
  const client = requireClient();
  const { error } = await client.auth.signInWithOAuth({
    provider,
    options: { redirectTo: getAuthRedirectUrl() },
  });
  if (error) throw error;
}

export async function resetPasswordForEmail(email: string): Promise<void> {
  const client = requireClient();
  const { error } = await client.auth.resetPasswordForEmail(email, {
    redirectTo: getAuthRedirectUrl(),
  });
  if (error) throw error;
}

export async function updatePassword(password: string): Promise<void> {
  const client = requireClient();
  const { error } = await client.auth.updateUser({ password });
  if (error) throw error;
}

export async function signOut(): Promise<void> {
  const client = requireClient();
  const { error } = await client.auth.signOut();
  if (error) throw error;
}

export class DeleteAccountUnavailableError extends Error {
  constructor() {
    super("The delete_account function is not installed in the database.");
    this.name = "DeleteAccountUnavailableError";
  }
}

export function isDeleteAccountUnavailable(error: unknown): boolean {
  return error instanceof DeleteAccountUnavailableError;
}

export async function deleteAccount(): Promise<void> {
  const client = requireClient();
  const { error } = await client.rpc("delete_account");
  if (error) {
    const code = (error as { code?: string }).code ?? "";
    const missingFunction =
      code === "PGRST202" ||
      code === "42883" ||
      /could not find the function|function .* does not exist|schema cache/i.test(error.message);
    if (missingFunction) throw new DeleteAccountUnavailableError();
    throw error;
  }
  await client.auth.signOut();
}

export async function ensureProfile(user: User, nickname?: string): Promise<Profile | null> {
  const client = requireClient();
  const { data: existing, error: readError } = await client
    .from("profiles")
    .select("id, nickname, avatar_url")
    .eq("id", user.id)
    .maybeSingle();

  if (readError) throw readError;
  if (existing) return existing as Profile;

  const candidate = (nickname ?? user.user_metadata?.nickname)?.trim();
  if (!candidate) return null;

  const { data, error } = await client
    .from("profiles")
    .insert({
      id: user.id,
      nickname: candidate,
      avatar_url: typeof user.user_metadata?.avatar_url === "string" ? user.user_metadata.avatar_url : null,
    })
    .select("id, nickname, avatar_url")
    .single();

  if (error) throw error;
  return data as Profile;
}

export function getAuthErrorMessage(error: unknown, language: "ko" | "en"): string {
  const code = (error as AuthError | null)?.code ?? "";
  const message = error instanceof Error ? error.message.toLowerCase() : "";
  const en = language === "en";

  if (code === "user_already_exists" || message.includes("already registered") || message.includes("user already registered")) {
    return en ? "This email is already registered. Try signing in." : "이미 가입된 이메일이에요. 로그인해 보세요.";
  }
  if (code === "invalid_credentials" || message.includes("invalid login credentials")) {
    return en ? "The email or password is incorrect." : "이메일 또는 비밀번호가 올바르지 않아요.";
  }
  if (code === "email_not_confirmed" || message.includes("email not confirmed")) {
    return en ? "Please confirm your email before signing in." : "이메일 인증을 완료한 뒤 로그인해 주세요.";
  }
  if (code === "weak_password" || message.includes("password should be") || message.includes("password is too short")) {
    return en ? "Use a password with at least 6 characters." : "비밀번호는 6자 이상으로 입력해 주세요.";
  }
  if (code === "validation_failed" || message.includes("invalid email")) {
    return en ? "Enter a valid email address." : "올바른 이메일 주소를 입력해 주세요.";
  }
  if (message.includes("provider") && (message.includes("not enabled") || message.includes("unsupported"))) {
    return en
      ? "This social login is not enabled in Supabase yet. Ask the project owner to enable the provider and add the callback URL."
      : "이 소셜 로그인 제공자가 Supabase에서 아직 활성화되지 않았어요. 제공자 설정과 콜백 URL을 먼저 등록해 주세요.";
  }
  if (code === "23505" || message.includes("duplicate key") || message.includes("unique constraint")) {
    return en ? "That nickname is already in use." : "이미 사용 중인 닉네임이에요.";
  }
  if (!supabase) {
    return en ? "Supabase is not configured yet." : "Supabase 설정이 아직 완료되지 않았어요.";
  }
  return en ? "Something went wrong. Please try again." : "문제가 발생했어요. 잠시 후 다시 시도해 주세요.";
}
