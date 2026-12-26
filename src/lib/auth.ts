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
  /** Supabase는 이메일 인증이 켜진 프로젝트에서 이미 가입된 이메일에 identities가 빈 사용자를 돌려준다. */
  existingAccount: boolean;
};

function requireClient() {
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }
  return supabase;
}

/**
 * 학습 앱의 기준 주소. VITE_APP_URL이 있으면 그 주소를 쓰고, 없으면 지금 앱을 연
 * 주소와 Vite base 경로를 쓴다. 소개 사이트(memorium.site/)와 앱을 구분하기 위해
 * 항상 앱의 base 경로까지 포함한다.
 */
export function getAppBaseUrl(): string {
  const configured = (import.meta.env?.VITE_APP_URL ?? "").trim();
  if (configured) {
    try {
      const url = new URL(configured);
      if (url.protocol === "https:" || url.protocol === "http:") {
        if (!url.pathname.endsWith("/")) url.pathname = `${url.pathname}/`;
        return url.toString();
      }
    } catch {
      /* 잘못된 값이면 지금 주소를 쓴다. */
    }
  }
  const base = import.meta.env?.BASE_URL || "/";
  return new URL(base, window.location.origin).toString();
}

/**
 * Supabase 메일 링크가 돌아올 주소. "recovery"면 앱의 비밀번호 변경 화면 진입 표시를
 * 붙인다. 앱에는 서버 라우터가 없으므로 경로 대신 쿼리로 표시한다.
 */
export function getAuthRedirectUrl(purpose: "default" | "recovery" = "default"): string {
  const target = new URL(getAppBaseUrl());
  if (purpose === "recovery") target.searchParams.set("auth", "recovery");
  return target.toString();
}

export async function signUpWithEmail(email: string, password: string, nickname: string): Promise<EmailAuthResult> {
  const client = requireClient();
  const { data, error } = await client.auth.signUp({
    email,
    password,
    options: { data: { nickname } },
  });
  if (error) throw error;

  const existingAccount = Boolean(
    data.user &&
      !data.session &&
      Array.isArray(data.user.identities) &&
      data.user.identities.length === 0,
  );

  if (data.user && data.session) {
    await ensureProfile(data.user, nickname);
  }

  return {
    session: data.session,
    user: data.user,
    needsEmailConfirmation: Boolean(data.user && !data.session && !existingAccount),
    existingAccount,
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
    existingAccount: false,
  };
}

export async function resendVerificationEmail(email: string): Promise<void> {
  const client = requireClient();
  const { error } = await client.auth.resend({
    type: "signup",
    email,
    options: { emailRedirectTo: getAuthRedirectUrl() },
  });
  if (error) throw error;
}

export async function resetPasswordForEmail(email: string): Promise<void> {
  const client = requireClient();
  const { error } = await client.auth.resetPasswordForEmail(email, {
    redirectTo: getAuthRedirectUrl("recovery"),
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

export async function updateProfile(userId: string, nickname: string, avatarUrl?: string | null): Promise<Profile> {
  const client = requireClient();
  const updates: { nickname: string; avatar_url?: string | null } = { nickname };
  if (avatarUrl !== undefined) updates.avatar_url = avatarUrl;
  const { data, error } = await client
    .from("profiles")
    .update(updates)
    .eq("id", userId)
    .select("id, nickname, avatar_url")
    .single();

  if (error) throw error;
  return data as Profile;
}

export type AuthLanguage = "ko" | "en";

export type AuthErrorKind =
  | "email_required"
  | "invalid_email"
  | "password_required"
  | "password_too_short"
  | "password_weak"
  | "password_leaked"
  | "password_needs_variety"
  | "password_same"
  | "password_mismatch"
  | "nickname_invalid"
  | "nickname_taken"
  | "terms_required"
  | "email_taken"
  | "invalid_credentials"
  | "email_not_confirmed"
  | "rate_limited"
  | "email_rate_limited"
  | "email_send_failed"
  | "email_not_authorized"
  | "signup_disabled"
  | "account_unavailable"
  | "link_expired"
  | "link_invalid"
  | "session_expired"
  | "network"
  | "server"
  | "not_configured"
  | "unknown";

export type AuthErrorInfo = {
  kind: AuthErrorKind;
  message: string;
};

export type AuthErrorContext =
  | "generic"
  | "signup"
  | "signin"
  | "resend"
  | "reset-request"
  | "reset-password"
  | "profile";

function authErrorText(kind: AuthErrorKind, en: boolean, context: AuthErrorContext = "generic"): string {
  switch (kind) {
    case "email_required":
      return en ? "Enter your email address." : "이메일을 입력해 주세요.";
    case "invalid_email":
      return en
        ? "Enter a valid email address, such as name@example.com."
        : "이메일 형식이 올바르지 않아요. name@example.com 형식으로 입력해 주세요.";
    case "password_required":
      return en ? "Enter your password." : "비밀번호를 입력해 주세요.";
    case "password_too_short":
      return en
        ? "Your password is too short. Use at least 6 characters."
        : "비밀번호가 너무 짧아요. 6자 이상 입력해 주세요.";
    case "password_weak":
      return en
        ? "That password is too weak. Choose one that is hard to guess."
        : "비밀번호가 너무 약해요. 다른 사람이 추측하기 어려운 비밀번호로 정해 주세요.";
    case "password_leaked":
      return en
        ? "This password appears in a known data leak. Choose a different password."
        : "유출된 적이 있는 비밀번호예요. 다른 비밀번호를 사용해 주세요.";
    case "password_needs_variety":
      return en
        ? "Use a mix of uppercase letters, lowercase letters, numbers and symbols."
        : "대문자, 소문자, 숫자, 기호를 섞어 더 안전한 비밀번호를 만들어 주세요.";
    case "password_same":
      return en
        ? "Your new password must be different from your current password."
        : "새 비밀번호가 지금 비밀번호와 같아요. 다른 비밀번호를 입력해 주세요.";
    case "password_mismatch":
      return en
        ? "The passwords do not match. Enter the same password in both fields."
        : "비밀번호 확인이 일치하지 않아요. 두 칸에 같은 비밀번호를 입력해 주세요.";
    case "nickname_invalid":
      return en ? "Choose a nickname between 1 and 50 characters." : "닉네임은 1~50자로 입력해 주세요.";
    case "nickname_taken":
      return en ? "That nickname is already in use. Try another one." : "이미 사용 중인 닉네임이에요. 다른 닉네임을 입력해 주세요.";
    case "terms_required":
      return en
        ? "Agree to the terms and privacy notice to continue."
        : "이용약관과 개인정보 수집·이용에 동의해 주세요.";
    case "email_taken":
      return en
        ? "This email is already registered. Sign in or reset your password."
        : "이미 가입된 이메일이에요. 로그인하거나 비밀번호를 재설정해 주세요.";
    case "invalid_credentials":
      // 보안을 위해 계정이 없는 경우와 비밀번호가 틀린 경우를 구분하지 않는다.
      return en
        ? "The email or password is incorrect. Check them again or reset your password."
        : "이메일 또는 비밀번호가 올바르지 않아요. 다시 확인하거나 비밀번호를 재설정해 주세요.";
    case "email_not_confirmed":
      return en
        ? "Your email is not confirmed yet. Open the verification link in your inbox or resend the email."
        : "이메일 인증이 아직 끝나지 않았어요. 받은편지함의 인증 링크를 누르거나 인증 메일을 다시 받아 주세요.";
    case "rate_limited":
      return en ? "Too many attempts. Wait a moment and try again." : "요청이 너무 잦아요. 잠시 기다렸다가 다시 시도해 주세요.";
    case "email_rate_limited":
      return en
        ? "The email sending limit was reached. Wait a while and try again."
        : "이메일 발송 한도를 넘었어요. 잠시 기다렸다가 다시 시도해 주세요.";
    case "email_send_failed":
      if (context === "reset-request") {
        return en
          ? "We could not send the reset email. Try again shortly."
          : "재설정 메일을 보내지 못했어요. 잠시 후 다시 시도해 주세요.";
      }
      return en
        ? "We could not send the verification email. Try again shortly."
        : "인증 메일을 보내지 못했어요. 잠시 후 다시 시도해 주세요.";
    case "email_not_authorized":
      return en
        ? "We cannot send email to this address. Use a different email address."
        : "이 이메일 주소로는 메일을 보낼 수 없어요. 다른 이메일 주소를 사용해 주세요.";
    case "signup_disabled":
      return en ? "New accounts cannot be created right now. Try again later." : "지금은 새 계정을 만들 수 없어요. 잠시 후 다시 시도해 주세요.";
    case "account_unavailable":
      return en
        ? "This account cannot be used right now. If it continues, contact us through Contact."
        : "이 계정은 지금 사용할 수 없어요. 문제가 계속되면 문의하기로 알려 주세요.";
    case "link_expired":
      return en
        ? "This link has expired or was already used. Verification and reset links work only once. Request a new email."
        : "링크가 만료됐거나 이미 사용됐어요. 인증과 재설정 링크는 한 번만 사용할 수 있어요. 새 메일을 요청해 주세요.";
    case "link_invalid":
      return en
        ? "This link is not valid. Open the most recent link in your email again."
        : "링크가 올바르지 않아요. 이메일의 가장 최근 링크를 다시 눌러 주세요.";
    case "session_expired":
      return en
        ? "Your reset session expired. Request a new password reset link."
        : "재설정 시간이 만료됐어요. 비밀번호 재설정 링크를 다시 받아 주세요.";
    case "network":
      return en
        ? "Cannot reach the network. Check your internet connection and try again."
        : "네트워크에 연결할 수 없어요. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.";
    case "server":
      return en ? "Something is wrong with the server. Try again shortly." : "서버에 문제가 생겼어요. 잠시 후 다시 시도해 주세요.";
    case "not_configured":
      return en ? "Supabase is not configured yet." : "Supabase 설정이 아직 완료되지 않았어요.";
    default:
      return en ? "Something went wrong. Please try again shortly." : "문제가 발생했어요. 잠시 후 다시 시도해 주세요.";
  }
}

export function localAuthError(kind: AuthErrorKind, language: AuthLanguage): AuthErrorInfo {
  return { kind, message: authErrorText(kind, language === "en") };
}

type AuthErrorShape = {
  name?: string;
  code?: string;
  status?: number;
  message?: string;
  reasons?: string[];
};

/**
 * Supabase Auth(GoTrue)가 실제로 돌려주는 code/status/name/message를 기준으로 오류를 분류한다.
 * - 5xx는 auth-js가 AuthRetryableFetchError(status 500)로 감싸고 code는 undefined다.
 * - 네트워크 단절은 AuthRetryableFetchError(status 0)다.
 * - 약한 비밀번호는 AuthWeakPasswordError(code 'weak_password', reasons)다.
 */
export function getAuthErrorInfo(
  error: unknown,
  language: AuthLanguage,
  context: AuthErrorContext = "generic",
): AuthErrorInfo {
  const en = language === "en";
  const make = (kind: AuthErrorKind): AuthErrorInfo => ({ kind, message: authErrorText(kind, en, context) });

  if (!supabase) return make("not_configured");
  if (!error || typeof error !== "object") return make("unknown");

  const shape = error as AuthErrorShape & Partial<AuthError>;
  const name = typeof shape.name === "string" ? shape.name : "";
  const code = typeof shape.code === "string" ? shape.code : "";
  const status = typeof shape.status === "number" ? shape.status : undefined;
  const message = typeof shape.message === "string" ? shape.message.toLowerCase() : "";
  const reasons = Array.isArray(shape.reasons) ? shape.reasons : [];

  // profiles 테이블의 닉네임 unique 제약 (PostgREST)
  if (code === "23505" || message.includes("duplicate key") || message.includes("unique constraint")) {
    return make("nickname_taken");
  }

  // 이메일 발송 실패: GoTrue 500 + unexpected_failure, auth-js에서는 status 500 AuthRetryableFetchError로 도착
  if (message.includes("error sending confirmation email") || message.includes("error sending recovery email")) {
    return make("email_send_failed");
  }

  if (name === "AuthWeakPasswordError" || code === "weak_password") {
    if (reasons.includes("pwned")) return make("password_leaked");
    if (reasons.includes("characters") && !reasons.includes("length")) return make("password_needs_variety");
    if (reasons.includes("length")) return make("password_too_short");
    return make("password_weak");
  }
  if (code === "same_password") return make("password_same");
  if (code === "user_already_exists" || code === "email_exists") return make("email_taken");
  if (
    code === "email_address_invalid" ||
    message.includes("invalid email") ||
    message.includes("unable to validate email address")
  ) {
    return make("invalid_email");
  }
  if (code === "validation_failed" && message.includes("password")) {
    return make("password_weak");
  }
  if (code === "email_not_confirmed") return make("email_not_confirmed");
  if (code === "invalid_credentials") return make("invalid_credentials");
  if (code === "over_email_send_rate_limit") return make("email_rate_limited");
  if (code === "over_request_rate_limit") return make("rate_limited");
  if (code === "email_address_not_authorized") return make("email_not_authorized");
  if (code === "signup_disabled" || code === "email_provider_disabled") return make("signup_disabled");
  if (code === "user_banned") return make("account_unavailable");
  if (code === "otp_expired" || code === "flow_state_expired") return make("link_expired");
  if (code === "flow_state_not_found" || code === "bad_code_verifier" || code === "otp_disabled") {
    return make("link_invalid");
  }
  if (
    name === "AuthSessionMissingError" ||
    code === "session_not_found" ||
    code === "session_expired" ||
    message.includes("auth session missing")
  ) {
    return make("session_expired");
  }
  if (code === "request_timeout" || code === "hook_timeout" || code === "hook_timeout_after_retry") {
    return make("server");
  }

  // 네트워크 오류: fetch 자체가 실패하면 status 0 AuthRetryableFetchError
  if (status === 0 || message.includes("failed to fetch") || message.includes("networkerror") || message.includes("load failed")) {
    return make("network");
  }
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return make("network");
  }
  if (code === "unexpected_failure" || (status !== undefined && status >= 500)) {
    return make("server");
  }
  if (code === "bad_jwt" || code === "no_authorization" || code === "user_not_found") {
    return make("session_expired");
  }

  return make("unknown");
}

export function getAuthErrorMessage(error: unknown, language: AuthLanguage): string {
  return getAuthErrorInfo(error, language).message;
}

/** 이메일 링크가 되돌아온 URL에 GoTrue가 붙인 오류 파라미터(해시 또는 쿼리). */
export type AuthLinkError = {
  error: string;
  errorCode: string;
};

function readUrlParam(hash: URLSearchParams, search: URLSearchParams, key: string): string {
  return hash.get(key) || search.get(key) || "";
}

export function readAuthLinkError(): AuthLinkError | null {
  if (typeof window === "undefined") return null;
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const search = new URLSearchParams(window.location.search);
  const error = readUrlParam(hash, search, "error");
  const errorCode = readUrlParam(hash, search, "error_code");
  if (error || errorCode) return { error, errorCode };
  // 재설정 화면 표시만 있고 토큰이 없는 링크(잘리거나 이미 소모된 링크)는 오류로 본다.
  const marker = readUrlParam(hash, search, "auth");
  const hasRecoveryToken = Boolean(
    readUrlParam(hash, search, "access_token") ||
      readUrlParam(hash, search, "token_hash") ||
      readUrlParam(hash, search, "code") ||
      readUrlParam(hash, search, "type") === "recovery",
  );
  if (marker === "recovery" && !hasRecoveryToken) return { error: "access_denied", errorCode: "link_invalid" };
  return null;
}

export function clearAuthLinkErrorFromUrl(): void {
  if (typeof window === "undefined") return;
  const strip = (params: URLSearchParams) => {
    for (const key of ["error", "error_code", "error_description", "error_id", "sb", "auth"]) params.delete(key);
  };
  const search = new URLSearchParams(window.location.search);
  strip(search);
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  strip(hashParams);
  const nextSearch = search.toString() ? `?${search.toString()}` : "";
  const nextHash = hashParams.toString() ? `#${hashParams.toString()}` : "";
  window.history.replaceState({}, document.title, window.location.pathname + nextSearch + nextHash);
}

export function getAuthLinkErrorInfo(linkError: AuthLinkError, language: AuthLanguage): AuthErrorInfo {
  const en = language === "en";
  const code = linkError.errorCode.toLowerCase();
  const error = linkError.error.toLowerCase();
  const make = (kind: AuthErrorKind): AuthErrorInfo => ({ kind, message: authErrorText(kind, en) });

  if (code === "otp_expired" || code === "flow_state_expired") return make("link_expired");
  if (
    code === "server_error" ||
    code === "unexpected_failure" ||
    code === "request_timeout" ||
    code === "hook_timeout" ||
    error === "server_error"
  ) {
    return make("server");
  }
  return make("link_invalid");
}
