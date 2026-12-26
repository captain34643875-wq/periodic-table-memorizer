import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { MemoriumLogo } from "./BrandLogo";
import { ProfileAvatar } from "./ProfileAvatar";
import {
  ensureProfile,
  getAuthErrorInfo,
  getAuthLinkErrorInfo,
  localAuthError,
  resetPasswordForEmail,
  resendVerificationEmail,
  signInWithEmail,
  signUpWithEmail,
  type AuthErrorContext,
  type AuthErrorInfo,
  type AuthErrorKind,
  type AuthLinkError,
  type Profile,
  updatePassword,
} from "../lib/auth";
import { isValidEmail } from "../lib/inquiry";
import { setKeepSignedIn } from "../lib/supabase";

type AuthMode = "signin" | "signup" | "forgot" | "reset";
type LegalDoc = "terms" | "privacy";
type ErrorActionId = "retry" | "signin" | "forgot" | "resend";
type ErrorAction = { id: ErrorActionId; label: string };

const retryableKinds: AuthErrorKind[] = ["network", "server", "rate_limited", "email_rate_limited", "email_send_failed"];

function errorActionsFor(kind: AuthErrorKind, surface: "profile" | "link" | AuthMode, en: boolean): ErrorAction[] {
  const retry: ErrorAction = { id: "retry", label: en ? "Try again" : "다시 시도" };
  const forgot: ErrorAction = { id: "forgot", label: en ? "Reset password" : "비밀번호 재설정" };
  const signin: ErrorAction = { id: "signin", label: en ? "Go to sign in" : "로그인하기" };
  const resend: ErrorAction = { id: "resend", label: en ? "Resend verification email" : "인증 메일 다시 보내기" };
  if (surface === "profile") return retryableKinds.includes(kind) ? [retry] : [];
  if (surface === "link") {
    return retryableKinds.includes(kind) || kind === "email_not_authorized" ? [retry] : [];
  }
  if (surface === "signup" && kind === "email_taken") return [signin, forgot];
  if (surface === "signin" && kind === "invalid_credentials") return [forgot];
  if (surface === "signin" && kind === "email_not_confirmed") return [resend];
  if (surface === "reset" && kind === "session_expired") {
    return [{ id: "forgot", label: en ? "Request a new reset link" : "재설정 링크 다시 받기" }];
  }
  return retryableKinds.includes(kind) ? [retry] : [];
}

export function AuthScreen({
  language,
  session,
  recovery = false,
  linkError = null,
  onProfile,
  onRecoveryComplete,
  onDismissLinkError,
  onClose,
  onGuest,
}: {
  language: "ko" | "en";
  session: Session | null;
  recovery?: boolean;
  linkError?: AuthLinkError | null;
  onProfile: (profile: Profile | null) => void;
  onRecoveryComplete?: () => void;
  onDismissLinkError?: () => void;
  onClose?: () => void;
  onGuest?: () => void;
}) {
  const en = language === "en";
  const [mode, setMode] = useState<AuthMode>(recovery ? "reset" : "signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [nickname, setNickname] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [legalDoc, setLegalDoc] = useState<LegalDoc | null>(null);
  const [keepSignedIn, setKeepSignedIn] = useState(() => {
    try {
      return localStorage.getItem("periodic-table-memorizer:keep-signed-in") !== "0";
    } catch {
      return true;
    }
  });
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState<AuthErrorInfo | null>(null);
  const [notice, setNotice] = useState("");
  const [linkErrorState, setLinkErrorState] = useState<AuthLinkError | null>(linkError ?? null);

  useEffect(() => {
    if (recovery) setMode("reset");
  }, [recovery]);
  useEffect(() => {
    if (linkError) setLinkErrorState(linkError);
  }, [linkError]);

  const clearMessages = () => {
    setError(null);
    setNotice("");
  };

  const switchMode = (nextMode: AuthMode) => {
    if (busyRef.current) return;
    clearMessages();
    setPassword("");
    setPasswordConfirm("");
    setMode(nextMode);
  };

  const validateEmail = (value: string): AuthErrorInfo | null => {
    if (!value) return localAuthError("email_required", language);
    if (!isValidEmail(value)) return localAuthError("invalid_email", language);
    return null;
  };

  const runResend = async () => {
    if (busyRef.current) return;
    clearMessages();
    const cleanEmail = email.trim();
    const emailProblem = validateEmail(cleanEmail);
    if (emailProblem) {
      setError(emailProblem);
      return;
    }
    busyRef.current = true;
    setBusy(true);
    try {
      await resendVerificationEmail(cleanEmail);
      setNotice(en
        ? "We asked for another verification email. If it was sent, check your inbox and spam folder."
        : "인증 메일을 다시 요청했어요. 메일이 발송됐다면 받은편지함과 스팸함을 확인해 주세요.");
    } catch (authError) {
      setError(getAuthErrorInfo(authError, language, "resend"));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const runSubmit = async () => {
    if (busyRef.current) return;
    clearMessages();
    const cleanEmail = email.trim();
    const cleanNickname = nickname.trim();

    if (mode === "signup") {
      if (cleanNickname.length < 1 || cleanNickname.length > 50) {
        setError(localAuthError("nickname_invalid", language));
        return;
      }
      const emailProblem = validateEmail(cleanEmail);
      if (emailProblem) {
        setError(emailProblem);
        return;
      }
      if (!password) {
        setError(localAuthError("password_required", language));
        return;
      }
      if (password.length < 6) {
        setError(localAuthError("password_too_short", language));
        return;
      }
      if (password !== passwordConfirm) {
        setError(localAuthError("password_mismatch", language));
        return;
      }
      if (!termsAccepted) {
        setError(localAuthError("terms_required", language));
        return;
      }
    }
    if (mode === "signin") {
      const emailProblem = validateEmail(cleanEmail);
      if (emailProblem) {
        setError(emailProblem);
        return;
      }
      if (!password) {
        setError(localAuthError("password_required", language));
        return;
      }
    }
    if (mode === "forgot") {
      const emailProblem = validateEmail(cleanEmail);
      if (emailProblem) {
        setError(emailProblem);
        return;
      }
    }
    if (mode === "reset") {
      if (!password) {
        setError(localAuthError("password_required", language));
        return;
      }
      if (password.length < 6) {
        setError(localAuthError("password_too_short", language));
        return;
      }
      if (password !== passwordConfirm) {
        setError(localAuthError("password_mismatch", language));
        return;
      }
    }

    const context: AuthErrorContext =
      mode === "signup" ? "signup" : mode === "signin" ? "signin" : mode === "forgot" ? "reset-request" : "reset-password";
    busyRef.current = true;
    setBusy(true);
    try {
      if (mode === "signin") {
        await signInWithEmail(cleanEmail, password);
        // 로그인 상태 유지가 꺼져 있으면 세션을 이 탭에만 보관한다.
        setKeepSignedIn(keepSignedIn);
        setNotice(en ? "Signed in. Loading your study space…" : "로그인됐어요. 학습 공간을 불러오는 중이에요…");
      } else if (mode === "signup") {
        const result = await signUpWithEmail(cleanEmail, password, cleanNickname);
        if (result.existingAccount) {
          setError(localAuthError("email_taken", language));
          return;
        }
        setNotice(result.needsEmailConfirmation
          ? en
            ? "We received your sign-up request. If the verification email was sent, check your inbox and spam folder, open the link, then sign in."
            : "가입 요청을 접수했어요. 인증 메일이 발송됐다면 받은편지함과 스팸함에 도착해요. 메일 안의 링크를 눌러 인증을 마친 뒤 로그인해 주세요."
          : en ? "Your account is ready." : "회원가입이 완료됐어요.");
        if (result.needsEmailConfirmation) {
          setMode("signin");
          setPassword("");
          setPasswordConfirm("");
        }
      } else if (mode === "forgot") {
        await resetPasswordForEmail(cleanEmail);
        setNotice(en
          ? "We received your reset request. If this email is registered, a reset link will arrive in your inbox. Check the spam folder too."
          : "재설정 요청을 접수했어요. 가입된 이메일이라면 받은편지함이나 스팸함에 재설정 링크가 도착해요.");
      } else {
        await updatePassword(password);
        // 재설정 표시와 토큰을 주소에서 지운다. 남겨 두면 새로고침 때 만료된 링크로 오인한다.
        window.history.replaceState({}, document.title, window.location.pathname);
        setPassword("");
        setPasswordConfirm("");
        setMode("signin");
        setNotice(en ? "Your password was updated. Your study space is ready." : "새 비밀번호가 저장됐어요. 학습 공간으로 이동합니다.");
        onRecoveryComplete?.();
      }
    } catch (authError) {
      setError(getAuthErrorInfo(authError, language, context));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void runSubmit();
  };

  const runCompleteProfile = async () => {
    if (busyRef.current) return;
    clearMessages();
    const cleanNickname = nickname.trim();
    if (!cleanNickname || cleanNickname.length > 50) {
      setError(localAuthError("nickname_invalid", language));
      return;
    }
    busyRef.current = true;
    setBusy(true);
    try {
      const savedProfile = await ensureProfile(session!.user, cleanNickname);
      onProfile(savedProfile);
    } catch (profileError) {
      setError(getAuthErrorInfo(profileError, language, "profile"));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const completeProfile = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void runCompleteProfile();
  };

  const handleErrorAction = (id: ErrorActionId) => {
    if (busyRef.current) return;
    if (id === "signin") {
      switchMode("signin");
      return;
    }
    if (id === "forgot") {
      switchMode("forgot");
      return;
    }
    if (id === "resend") {
      void runResend();
      return;
    }
    void runSubmit();
  };

  if (linkErrorState) {
    const linkInfo = getAuthLinkErrorInfo(linkErrorState, language);
    const linkActions = errorActionsFor(linkInfo.kind, "link", en);
    const leaveLinkError = (nextMode: AuthMode) => {
      if (busyRef.current) return;
      setLinkErrorState(null);
      onDismissLinkError?.();
      clearMessages();
      switchMode(nextMode);
    };
    const shownError = error ?? linkInfo;
    return (
      <div className="auth-screen auth-screen-v2" lang={language}>
        <main className="auth-layout auth-layout-single">
          <header className="auth-hero">
            <AuthHeroArt />
            <AuthBrand compact />
            <h1 className="auth-hero-title">{en ? "This link did not work." : "링크를 사용할 수 없어요."}</h1>
            <p className="auth-hero-sub">{en ? "Verification and reset links work once and expire after a while. Request a new email below." : "인증과 재설정 링크는 한 번만 사용할 수 있고, 시간이 지나면 만료돼요. 아래에서 새 메일을 요청해 주세요."}</p>
          </header>
          <section className="auth-sheet">
            <AuthErrorFeedback
              error={shownError}
              actions={error ? errorActionsFor(error.kind, "link", en) : linkActions}
              busy={busy}
              onAction={() => void runResend()}
            />
            {notice && <div className="auth-feedback-stack"><AuthFeedback tone="success">{notice}</AuthFeedback></div>}
            <form className="auth-screen-form" onSubmit={(event) => { event.preventDefault(); void runResend(); }} noValidate>
              <AuthField icon="mail" label={en ? "Email" : "이메일"} value={email} onChange={setEmail} placeholder={en ? "Email address" : "이메일 주소"} type="email" autoComplete="email" />
              <button className="auth-primary auth-primary-v2" type="submit" disabled={busy}>{busy ? (en ? "Working…" : "처리 중…") : (en ? "Resend verification email" : "인증 메일 다시 받기")}</button>
            </form>
            <button className="auth-back-link" type="button" onClick={() => leaveLinkError("forgot")} disabled={busy}>{en ? "Send a password reset link instead" : "비밀번호 재설정 링크 받기"}</button>
            <button className="auth-back-link" type="button" onClick={() => leaveLinkError("signin")} disabled={busy}>← {en ? "Back to sign in" : "로그인으로 돌아가기"}</button>
          </section>
        </main>
      </div>
    );
  }

  if (session && mode !== "reset" && mode !== "forgot") {
    return (
      <div className="auth-screen auth-screen-v2" lang={language}>
        <main className="auth-layout auth-layout-single">
          <header className="auth-hero">
            <AuthHeroArt />
            <AuthBrand compact />
            <h1 className="auth-hero-title">{en ? "Make it yours." : "나만의 학습 공간을 만들어요."}</h1>
            <p className="auth-hero-sub">{en ? "Pick a nickname to carry your progress across devices." : "닉네임을 정하면 여러 기기에서 학습 기록을 이어갈 수 있어요."}</p>
          </header>
          <section className="auth-sheet">
            <ProfileAvatar className="auth-profile-setup" />
            <span className="auth-eyebrow auth-profile-eyebrow">{en ? "PROFILE SETUP" : "프로필 설정"}</span>
            <form className="auth-screen-form" onSubmit={completeProfile} noValidate>
              <AuthField icon="user" label={en ? "Nickname" : "닉네임"} value={nickname} onChange={setNickname} placeholder={en ? "Nickname" : "닉네임"} autoComplete="nickname" />
              <button className="auth-primary auth-primary-v2" type="submit" disabled={busy}>{busy ? (en ? "Saving…" : "저장 중…") : (en ? "Save and continue" : "저장하고 시작하기")}</button>
            </form>
            {error && <AuthErrorFeedback error={error} actions={errorActionsFor(error.kind, "profile", en)} busy={busy} onAction={() => void runCompleteProfile()} />}
          </section>
        </main>
      </div>
    );
  }

  const isRecovery = mode === "reset";
  const isForgot = mode === "forgot";
  const isSignup = mode === "signup";
  const heroTitle = isRecovery ? (en ? "New password." : "새 비밀번호를 정해요.")
    : isForgot ? (en ? "Forgot password?" : "비밀번호를 잊으셨나요?")
    : isSignup ? (en ? "Start today." : "오늘부터 시작해요.")
    : (en ? "Welcome back." : "다시 만나서 반가워요.");
  const heroSub = isRecovery ? (en ? "Choose a strong password for your MEMORIUM account." : "MEMORIUM 계정에 쓸 새 비밀번호를 정해 주세요.")
    : isForgot ? (en ? "Enter your email and we’ll send a secure reset link." : "이메일을 입력하면 안전한 재설정 링크를 보내 드려요.")
    : isSignup ? (en ? "Create an account and keep your progress on every device." : "계정을 만들고 여러 기기에서 학습 기록을 이어가세요.")
    : (en ? "Pick up where you left off." : "배우던 곳에서 바로 이어가세요.");

  return (
    <div className="auth-screen auth-screen-v2" lang={language}>
      {onClose && <button type="button" className="auth-close" onClick={onClose} aria-label={en ? "Back" : "뒤로"}><AuthIcon name="chevronLeft" /></button>}
      <main className="auth-layout auth-layout-single">
        <header className="auth-hero">
          <AuthHeroArt />
          <AuthBrand compact />
          <h1 className="auth-hero-title">{heroTitle}</h1>
          <p className="auth-hero-sub">{heroSub}</p>
        </header>
        <section className="auth-sheet">
          {!isRecovery && !isForgot && (
            <div className="auth-tabs" role="tablist" aria-label={en ? "Account mode" : "계정 모드"}>
              <button type="button" role="tab" aria-selected={mode === "signin"} className={mode === "signin" ? "active" : ""} onClick={() => switchMode("signin")} disabled={busy}>{en ? "Sign in" : "로그인"}</button>
              <button type="button" role="tab" aria-selected={mode === "signup"} className={mode === "signup" ? "active" : ""} onClick={() => switchMode("signup")} disabled={busy}>{en ? "Sign up" : "회원가입"}</button>
            </div>
          )}
          {isRecovery && <p className="auth-form-description auth-form-lead">{en ? "This page opened from your secure email link." : "이 화면은 이메일의 안전한 재설정 링크로 열렸어요."}</p>}
          <form className="auth-screen-form" onSubmit={submit} noValidate>
            {isSignup && <AuthField icon="user" label={en ? "Nickname" : "닉네임"} value={nickname} onChange={setNickname} placeholder={en ? "Nickname" : "닉네임"} autoComplete="nickname" />}
            {!isRecovery && <AuthField icon="mail" label={en ? "Email" : "이메일"} value={email} onChange={setEmail} placeholder={en ? "Email address" : "이메일 주소"} type="email" autoComplete="email" />}
            {!isForgot && <div className="auth-password-field"><AuthField icon="lock" label={en ? "Password" : "비밀번호"} value={password} onChange={setPassword} placeholder={mode === "signin" ? (en ? "Password" : "비밀번호") : (en ? "At least 6 characters" : "비밀번호 (6자 이상)")} type={showPassword ? "text" : "password"} autoComplete={mode === "signin" ? "current-password" : "new-password"} /><button type="button" className="auth-password-toggle" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? (en ? "Hide password" : "비밀번호 숨기기") : (en ? "Show password" : "비밀번호 보기")}><AuthIcon name={showPassword ? "eyeOff" : "eye"} /></button></div>}
            {(isSignup || isRecovery) && <AuthField icon="lock" label={en ? "Confirm password" : "비밀번호 확인"} value={passwordConfirm} onChange={setPasswordConfirm} placeholder={en ? "Confirm password" : "비밀번호 확인"} type={showPassword ? "text" : "password"} autoComplete="new-password" blockPaste />}
            {mode === "signin" && <div className="auth-options-row"><label className="auth-check"><input type="checkbox" checked={keepSignedIn} onChange={(event) => setKeepSignedIn(event.target.checked)} /><span>{en ? "Keep me signed in" : "로그인 상태 유지"}</span></label><button type="button" className="auth-forgot-link" onClick={() => switchMode("forgot")} disabled={busy}>{en ? "Forgot password?" : "비밀번호 찾기"}</button></div>}
            {isSignup && <div className="auth-terms"><label className="auth-check"><input type="checkbox" checked={termsAccepted} onChange={(event) => setTermsAccepted(event.target.checked)} /><span>{en ? "[Required] I agree to the Terms of Service and to the collection and use of my personal data." : "[필수] 이용약관과 개인정보 수집·이용에 동의합니다."}</span></label><div className="auth-legal-links"><button type="button" onClick={() => setLegalDoc("terms")}>{en ? "Terms of Service" : "이용약관"}</button><span aria-hidden="true">·</span><button type="button" onClick={() => setLegalDoc("privacy")}>{en ? "Privacy Policy" : "개인정보 처리방침"}</button></div></div>}
            <button className="auth-primary auth-primary-v2" type="submit" disabled={busy}>{busy ? (en ? "Working…" : "처리 중…") : isRecovery ? (en ? "Update password" : "비밀번호 변경하기") : isForgot ? (en ? "Send reset link" : "재설정 링크 보내기") : isSignup ? (en ? "Create account" : "회원가입") : (en ? "Sign in" : "로그인")}</button>
          </form>
          {error && <AuthErrorFeedback error={error} actions={errorActionsFor(error.kind, mode, en)} busy={busy} onAction={handleErrorAction} />}
          {notice && <div className="auth-feedback-stack"><AuthFeedback tone="success">{notice}</AuthFeedback></div>}
          {isForgot && <button className="auth-back-link" type="button" onClick={() => switchMode("signin")}>← {en ? "Back to sign in" : "로그인으로 돌아가기"}</button>}
          {!isRecovery && !isForgot && <p className="auth-switch">{mode === "signin" ? (en ? "New to MEMORIUM?" : "MEMORIUM이 처음인가요?") : (en ? "Already have an account?" : "이미 계정이 있나요?")} <button type="button" onClick={() => switchMode(mode === "signin" ? "signup" : "signin")} disabled={busy}>{mode === "signin" ? (en ? "Sign up" : "회원가입") : (en ? "Sign in" : "로그인")}</button></p>}
          {onGuest && !isRecovery && !isForgot && <button className="auth-guest" type="button" onClick={onGuest} disabled={busy}>{en ? "Continue without an account" : "로그인 없이 시작하기"}</button>}
          {!isSignup && <div className="auth-legal-links footer"><button type="button" onClick={() => setLegalDoc("terms")}>{en ? "Terms" : "이용약관"}</button><span aria-hidden="true">·</span><button type="button" onClick={() => setLegalDoc("privacy")}>{en ? "Privacy" : "개인정보 처리방침"}</button></div>}
        </section>
      </main>
      {legalDoc && <LegalSheet doc={legalDoc} en={en} onClose={() => setLegalDoc(null)} />}
    </div>
  );
}

const LEGAL_TEXT: Record<LegalDoc, { ko: { title: string; lead: string; sections: Array<{ heading: string; body: string }> }; en: { title: string; lead: string; sections: Array<{ heading: string; body: string }> } }> = {
  terms: {
    ko: {
      title: "이용약관",
      lead: "MEMORIUM은 주기율표 원소 암기 학습을 돕는 학습 도구입니다. 서비스 이용 전에 아래 내용을 확인해 주세요. 시행일: 2026년 12월 24일.",
      sections: [
        { heading: "1. 서비스 목적 및 정의", body: "이 약관은 MEMORIUM(이하 서비스)의 이용 조건과 운영자 및 이용자의 권리·의무를 정합니다. 서비스는 주기율표 118개 원소를 익히기 위한 학습 도구로, 원소 카드, 주기율표 보기, 원소 검색, 퀴즈(원소 외우기·실력 테스트), 오답 복습, 스마트 복습, 학습 통계, 랭킹, 공지사항, 문의하기 기능을 제공합니다. 운영자는 서비스의 기획·운영·관리 주체를 말하며, 이용자는 이 약관에 따라 서비스를 이용하는 회원과 게스트를 말합니다." },
        { heading: "2. 회원가입 및 계정 관리", body: "회원가입은 이메일 주소, 비밀번호, 닉네임(1~50자)으로 할 수 있으며, 이메일 인증이나 비밀번호 재설정 절차가 진행될 수 있습니다. 계정 정보는 이용자가 직접 관리하며, 비밀번호와 로그인 수단을 다른 사람에게 알려 주거나 계정을 양도·대여해서는 안 됩니다. 계정 도용이나 무단 이용을 발견하면 즉시 비밀번호를 변경하고 문의하기로 알려 주세요. 회원은 설정 화면에서 닉네임을 바꾸거나 로그아웃·회원탈퇴를 할 수 있으며, 회원탈퇴 시 계정과 학습 기록은 개인정보 처리방침에 따라 삭제됩니다." },
        { heading: "3. 게스트 모드 이용", body: "이용자는 회원가입 없이 게스트 모드로 서비스를 이용할 수 있습니다. 게스트 모드의 학습 기록과 설정은 로그인 계정이 아닌 현재 기기의 브라우저 저장소에만 저장되므로, 기기를 바꾸거나 브라우저 데이터를 삭제하면 기록이 사라질 수 있습니다. 랭킹 등 계정이 필요한 일부 기능은 게스트 모드에서 이용할 수 없습니다. 게스트 기록은 설정의 학습 기록 초기화로 직접 삭제할 수 있습니다." },
        { heading: "4. 학습 데이터 관리", body: "회원의 학습 기록은 계정에 동기화되어 여러 기기에서 이어서 이용할 수 있습니다. 게스트의 학습 기록은 해당 기기에만 보관됩니다. 이용자는 설정 화면에서 학습 데이터를 JSON 파일로 내보내거나 이 기기의 학습 기록을 초기화할 수 있습니다. 회원탈퇴 시 서버와 기기에 저장된 계정·학습 데이터가 삭제되며, 삭제한 데이터는 복구할 수 없습니다. 서비스는 학습 기록의 영구 보존을 보장하지 않으므로 중요한 기록은 이용자가 직접 내보내 두는 것이 좋습니다." },
        { heading: "5. 이용자의 의무", body: "이용자는 본인의 계정과 비밀번호를 안전하게 관리해야 합니다. 다음 행위는 할 수 없습니다. 다른 사람의 계정을 사용하거나 계정 정보를 도용하는 행위, 자동화된 프로그램으로 대량 요청을 보내거나 서비스 운영을 방해하는 행위, 서비스 또는 다른 이용자의 정보를 무단으로 수집·이용하는 행위, 앱의 콘텐츠를 무단으로 복제·배포·수정·상업적으로 이용하는 행위, 법령이나 공공질서에 반하는 내용을 문의 등으로 전송하는 행위." },
        { heading: "6. 서비스 변경 및 중단", body: "운영자는 학습 기능을 개선하거나 운영상 필요에 따라 서비스의 내용·구성을 변경하거나 일부 기능을 제공하지 않을 수 있습니다. 중요한 변경 사항은 앱 내 공지사항 등으로 알려 드립니다. 시스템 점검, 통신 장애, 천재지변 등 부득이한 사유로 서비스를 일시 중단할 수 있으며, 서비스를 종료하는 경우 종료 전에 앱 안에서 안내합니다. 이 약관의 내용이 바뀌는 경우에도 앱 안에서 알려 드립니다." },
        { heading: "7. 지식재산권", body: "MEMORIUM의 이름, 로고, 화면 디자인, 문구, 학습 콘텐츠의 구성과 편집, 소프트웨어 및 코드에 관한 지식재산권은 운영자에게 있습니다. 원소의 명칭·기호·원자번호 등 과학적 사실 정보는 공공 지식에 해당하며, 서비스는 PubChem Periodic Table과 IUPAC 표준 주기율표를 기준으로 내용을 제공합니다. 이용자는 서비스를 개인적인 학습 목적으로만 이용할 수 있고, 운영자의 사전 허락 없이 서비스의 전부 또는 일부를 복제·배포·수정·재판매하거나 다른 서비스에 이용할 수 없습니다." },
        { heading: "8. 책임 및 면책", body: "서비스는 학습을 돕기 위한 참고 도구이며, 콘텐츠의 정확성을 위해 노력하지만 오류가 없음을 보장하지 않습니다. 시험·자격증 등 공식 평가의 기준 자료로 사용할 수 없습니다. 운영자는 천재지변, 통신 장애, 제3자 서비스(Supabase, Web3Forms 등)의 장애, 이용자의 기기·브라우저 문제, 이용자의 부주의로 인한 계정 관리 소홀 등 운영자의 고의·중과실이 없는 사유로 발생한 손해에 대해 책임을 지지 않습니다. 게스트 모드에서 브라우저 데이터 삭제 등으로 사라진 학습 기록도 복구할 수 없습니다. 이 조항은 관련 법령에 따라 이용자에게 보장되는 권리를 제한하지 않습니다." },
        { heading: "9. 분쟁 해결 및 준거법", body: "이 약관은 대한민국 법률에 따라 해석되고 적용됩니다. 서비스 이용과 관련해 분쟁이 생기면 운영자와 이용자는 먼저 성실하게 협의하여 해결하도록 합니다. 협의가 이루어지지 않으면 대한민국 법령과 민사소송법이 정하는 관할 법원에서 해결합니다. 이 약관에 정하지 않은 사항은 관련 법령과 서비스 운영 원칙에 따릅니다." },
      ],
    },
    en: {
      title: "Terms of Service",
      lead: "MEMORIUM is a study tool for memorizing the periodic table. Please read this before you use the service. Effective date: December 24, 2026.",
      sections: [
        { heading: "1. Purpose and definitions", body: "These terms set the rules for using MEMORIUM (the service) and the rights and duties of the operator and users. The service is a study tool for learning the 118 periodic table elements. It offers element cards, the periodic table view, element search, quizzes (memorize and mastery test), wrong-answer review, smart review, study stats, ranking, notices and contact. The operator plans, runs and manages the service. Users are members and guests who use the service under these terms." },
        { heading: "2. Sign-up and account management", body: "You can sign up with an email address, a password and a nickname of 1 to 50 characters. Email verification or password reset steps may apply. You manage your account details yourself and must not share your password or sign-in details or lend your account to others. If you find account theft or unauthorized use, change your password and tell us through Contact. You can change your nickname, sign out or delete your account in the menu. When you delete your account, the account and its study records are deleted under the Privacy Policy." },
        { heading: "3. Guest mode", body: "You can use the service in guest mode without signing up. Guest study records and settings are saved only in this device's browser storage, not in an account, so they can be lost if you change devices or delete browser data. Some features that need an account, such as ranking, are not available in guest mode. You can delete guest records yourself with Reset study record in the settings area." },
        { heading: "4. Study data", body: "Member study records sync to the account and continue across devices. Guest records stay on this device only. In Menu, you can export your study data as a JSON file or reset the study record on this device. When you delete your account, the account and study data on the server and on the device are deleted and cannot be restored. The service does not guarantee permanent storage of study records, so export important records yourself." },
        { heading: "5. User duties", body: "You must keep your account and password safe. You must not use another person's account or steal account details; send automated bulk requests or disrupt the service; collect or use service data or other users' data without permission; copy, distribute, modify or commercially use the app content without permission; or send content that breaks the law or public order through Contact or other means." },
        { heading: "6. Service changes and interruption", body: "The operator may change the content or structure of the service or stop some features to improve learning features or for operational needs. Important changes are announced in the app, such as in Notices. The service may pause for maintenance, network failures, natural disasters or other unavoidable reasons. If the service ends, we give notice in the app before it ends. We also tell you in the app when these terms change." },
        { heading: "7. Intellectual property", body: "The MEMORIUM name, logo, screen design, text, learning content arrangement and software code belong to the operator. Scientific facts such as element names, symbols and atomic numbers are public knowledge, and the service provides content based on the PubChem Periodic Table and the IUPAC standard periodic table. You may use the service for personal study only. You may not copy, distribute, modify or resell all or part of the service, or use it in another service, without the operator's permission." },
        { heading: "8. Liability and limits", body: "The service is a study aid. We work to keep the content accurate but do not guarantee that it has no errors. It is not an official reference for exams or certifications. The operator is not liable for damage caused by events outside the operator's control or serious fault, such as natural disasters, network failures, failures of third-party services (Supabase, Web3Forms and others), device or browser problems, or loss of account control through a user's carelessness. Study records lost in guest mode through deleted browser data cannot be restored. This section does not limit rights that the law guarantees to users." },
        { heading: "9. Disputes and governing law", body: "These terms are interpreted under the laws of the Republic of Korea. If a dispute arises from using the service, the operator and the user first try to solve it in good faith. If they cannot agree, they settle it in the court with jurisdiction under Korean law and the Civil Procedure Act. Matters not covered by these terms follow the law and the service operation rules." },
      ],
    },
  },
  privacy: {
    ko: {
      title: "개인정보 처리방침",
      lead: "MEMORIUM은 대한민국 개인정보 보호법을 기준으로 이용자의 개인정보를 소중히 다루고 안전하게 처리합니다. 시행일: 2026년 12월 24일.",
      sections: [
        { heading: "1. 개인정보 수집 및 이용 목적", body: "회원 식별과 로그인, 이메일 인증과 비밀번호 재설정, 기기 간 학습 기록 동기화, 퀴즈·복습·학습 통계·XP·랭킹 등 학습 기능 제공, 공지사항 전달, 문의 접수와 답변, 계정 관리와 회원탈퇴 처리, 서비스 보안 유지와 부정 이용 방지를 위해 개인정보를 처리합니다." },
        { heading: "2. 수집하는 개인정보 항목", body: "회원가입과 로그인 시 이메일 주소, 비밀번호, 닉네임을 수집하며, 계정에 프로필 이미지 주소가 있는 경우 이를 함께 저장합니다. 로그인한 이용자의 학습 기록으로 학습 완료 원소, 오답 원소, 원소별 정답·오답 횟수, 퀴즈 제출 답안과 정답 여부·문제 유형, 학습 세션 정보(모드, 시작·완료 시각, 문제 수, 정답 수), 일별 학습 활동(날짜, 문제 수, 정답 수, XP), XP 적립 내역, 암기한 원소 수를 처리합니다. 공개 랭킹 설정이 켜진 계정(가입 시 기본으로 켜짐)은 닉네임, 전체·기간별 XP, 암기한 원소 수, 순위가 로그인한 다른 이용자에게 표시되며, 이메일 주소와 사용자 식별자는 랭킹에 표시되지 않습니다. 문의하기를 이용하면 문의 유형, 제목, 내용, 답장 받을 이메일(선택), 로그인 계정 이메일, 앱 버전, 브라우저·기기 정보, 보낸 시각이 처리됩니다. 서비스 이용 과정에서 접속 시각, IP 주소 등 접속 기록이 서버 운영을 위해 자동으로 생성·기록될 수 있습니다." },
        { heading: "3. 개인정보 보유 및 이용 기간", body: "회원의 개인정보와 학습 기록은 회원탈퇴 시까지 보관합니다. 회원탈퇴를 하면 계정, 프로필, 진도, 퀴즈 답안, XP 내역, 학습 세션, 일별 학습 활동이 즉시 삭제됩니다. 문의 내용은 문의 접수·답변을 위해 필요한 기간 동안 보관하며, 목적을 달성하면 지체 없이 파기합니다. 다만 관련 법령에서 일정 기간 보관을 요구하는 경우에는 해당 기간 동안 보관합니다. 게스트 모드의 학습 기록과 설정은 해당 기기에만 보관되며, 이용자가 초기화하거나 브라우저 데이터를 삭제할 때까지 유지됩니다." },
        { heading: "4. 개인정보 제3자 제공", body: "운영자는 이용자의 개인정보를 팔거나 제3자에게 제공하지 않습니다. 다만 법령에 따라 수사기관 등이 적법한 절차로 요구하는 경우에는 그 범위에서 제공할 수 있습니다. 공개 랭킹에 표시되는 닉네임, XP, 암기한 원소 수, 순위는 서비스 안에서 다른 이용자에게 공개되는 정보이며 이메일 주소와 사용자 식별자는 포함되지 않습니다." },
        { heading: "5. 개인정보 처리 위탁 및 외부 서비스", body: "서비스는 회원 인증, 데이터베이스 저장과 로그인 세션 관리를 위해 Supabase를 이용하며, 개인정보는 Supabase의 클라우드 인프라에서 처리됩니다. 문의하기로 보낸 내용은 이메일 전송 대행 서비스인 Web3Forms를 거쳐 운영자 이메일(captain34643875@gmail.com)로 전달되고, 문의 기록은 Supabase 데이터베이스에 저장됩니다. 운영자는 외부 서비스가 개인정보를 안전하게 처리하도록 관리하며, 각 서비스의 개인정보 처리방침에 따라 정보가 처리될 수 있습니다. 서비스는 광고나 분석을 위한 외부 도구를 사용하지 않습니다." },
        { heading: "6. 개인정보 파기 방법", body: "보유 기간이 끝나거나 처리 목적이 달성되면 개인정보를 지체 없이 파기합니다. 회원탈퇴를 하면 설정 화면의 회원탈퇴 기능이 계정과 서버에 저장된 학습 데이터를 삭제하고, 현재 기기에 저장된 해당 계정의 학습 데이터도 함께 삭제합니다. 전자적 파일 형태로 저장된 정보는 복구할 수 없는 방법으로 삭제하며, 종이 문서로 보관하는 개인정보는 없습니다. 학습 기록 초기화 기능은 현재 기기의 학습 기록과 통계를 초기화합니다." },
        { heading: "7. 정보주체의 권리와 행사 방법", body: "이용자는 자신의 개인정보에 대해 열람, 정정, 삭제, 처리 정지를 요구할 수 있습니다. 설정 화면에서 닉네임을 수정하고, 학습 데이터를 내보내거나 학습 기록을 초기화하고, 회원탈퇴로 계정과 데이터를 삭제할 수 있습니다. 그 밖의 요청은 문의하기 또는 개인정보 보호책임자 이메일로 연락하면 지체 없이 처리합니다. 법정대리인 등을 통해 권리를 행사하는 경우에도 동일하게 처리합니다." },
        { heading: "8. 개인정보 보호 및 안전성 확보 조치", body: "운영자는 개인정보 보호를 위해 다음 조치를 합니다. 비밀번호는 앱이 직접 저장하지 않고 Supabase 인증 시스템이 처리하며, 앱은 비밀번호 원문을 확인할 수 없습니다. 서비스 통신은 HTTPS로 암호화합니다. Supabase의 행 수준 보안(RLS)으로 각 이용자는 자신의 학습 데이터에만 접근할 수 있고 다른 이용자의 데이터에는 접근할 수 없습니다. 퀴즈 정답 여부와 XP는 서버 함수가 검증·기록하므로 앱에서 XP를 임의로 조작할 수 없습니다. 공개 랭킹에는 최소한의 정보만 표시하며, 공지사항 작성과 문의 내용 열람은 운영자 계정으로 제한합니다." },
        { heading: "9. 쿠키 및 로컬 저장소 관련 사항", body: "서비스는 광고·분석 목적의 쿠키를 사용하지 않으며, 자체적으로 쿠키를 설정하지 않습니다. 다만 학습 데이터와 설정을 브라우저 로컬 저장소(localStorage)에 저장합니다. 로컬 저장소에는 원소 학습 상태(학습 완료, 오답, 원소별 정답·오답 횟수), 퀴즈 세션과 학습일, 복습 카드와 오늘의 복습 기록, XP와 업적, 화면·학습 설정(테마, 언어, 글자 크기, 하루 목표, 퀴즈 문제 수, 힌트, 문제 유형, 효과음, 애니메이션), 온보딩 진행 상태, 마지막으로 본 카드 위치, 로그인 안내 팝업 노출 정보, 게스트 모드 여부, 로그인 상태 유지 설정, 공지사항의 기기 내 사본이 저장됩니다. 로그인한 경우 Supabase 인증 라이브러리가 로그인 세션 정보를 브라우저 저장소에 보관하며, 로그인 상태 유지를 끄면 로그인 세션을 세션 저장소(sessionStorage)에만 보관해 탭을 닫으면 사라지게 합니다. 이용자는 브라우저 설정에서 저장 데이터를 삭제할 수 있고, 이 경우 로컬 학습 기록·설정·로그인 상태가 사라질 수 있습니다." },
        { heading: "10. 개인정보 보호책임자 및 문의 방법", body: "개인정보 처리에 관한 업무를 총괄하고 이용자의 문의와 불만을 처리하기 위해 개인정보 보호책임자를 지정하고 있습니다. 개인정보 보호책임자: MEMORIUM 운영자, 이메일: captain34643875@gmail.com. 앱의 메뉴에서 문의하기를 통해서도 연락할 수 있습니다. 개인정보 침해에 관한 상담이나 신고는 개인정보침해신고센터(국번 없이 118), 대검찰청(1301), 경찰청(182) 등에 요청할 수 있습니다." },
        { heading: "11. 개인정보 처리방침 변경 안내", body: "이 개인정보 처리방침의 내용이 추가·삭제·수정되는 경우 앱 안에서 변경 내용과 시행일을 공개합니다. 이용자에게 중요한 영향을 주는 변경은 시행일 전에 공지사항 등을 통해 알리며, 필요한 경우 이용자의 동의를 다시 받습니다. 변경된 처리방침은 시행일부터 적용됩니다." },
      ],
    },
    en: {
      title: "Privacy Policy",
      lead: "MEMORIUM handles your personal data with care and safety under the Personal Information Protection Act of the Republic of Korea. Effective date: December 24, 2026.",
      sections: [
        { heading: "1. Purpose of collection and use", body: "We process personal data to identify members and support sign-in, verify email and reset passwords, sync study records across devices, provide learning features such as quizzes, review, study stats, XP and ranking, send notices, receive and answer inquiries, manage accounts and account deletion, keep the service secure and prevent misuse." },
        { heading: "2. Personal data we collect", body: "When you sign up and sign in, we collect your email address, password and nickname, and we store a profile image address if your account has one. For signed-in users, study records include learned elements, wrong elements, correct and wrong counts per element, quiz answers with correctness and question type, study session details (mode, start and end time, question count, correct count), daily study activity (date, question count, correct count, XP), XP history and the number of learned elements. Accounts with the public leaderboard setting on (on by default at sign-up) show their nickname, total and period XP, learned element count and rank to other signed-in users. Email addresses and user identifiers are not shown in the ranking. When you use Contact, we process the inquiry type, title, message, reply email (optional), account email, app version, browser and device information, and send time. Access time, IP address and similar access records may be created and stored automatically to run the server." },
        { heading: "3. Retention period", body: "We keep member personal data and study records until you delete your account. When you delete your account, the account, profile, progress, quiz answers, XP history, study sessions and daily activity are deleted at once. Inquiry messages are kept for the period needed to receive and answer them and are destroyed without delay when the purpose is met. If the law requires a longer period, we keep them for that period. Guest study records and settings stay only on that device until you reset them or delete browser data." },
        { heading: "4. Sharing with third parties", body: "We do not sell or provide your personal data to third parties. We may provide data within the required scope when an investigative agency or other body asks for it under a lawful legal procedure. The nickname, XP, learned element count and rank shown in the public ranking are visible to other users inside the service. They do not include your email address or user identifier." },
        { heading: "5. Processing entrustment and external services", body: "The service uses Supabase for member sign-in, database storage and sign-in session management. Personal data is processed on Supabase cloud infrastructure. Messages sent through Contact go through Web3Forms, an email delivery service, to the operator email (captain34643875@gmail.com), and the inquiry record is stored in the Supabase database. The operator manages external services so that they handle personal data safely, and each service may process data under its own privacy policy. The service does not use external tools for advertising or analytics." },
        { heading: "6. How we destroy personal data", body: "When the retention period ends or the purpose is met, we destroy personal data without delay. When you delete your account, the Delete account feature removes the account and its server study data and also removes that account's study data stored on this device. Electronic files are deleted in a way that cannot be restored. We keep no personal data on paper. Reset study record clears study records and stats on this device." },
        { heading: "7. Your rights and how to use them", body: "You can ask to view, correct, delete or stop the processing of your personal data. In Menu you can change your nickname, export study data, reset your study record, or delete your account and data. For other requests, contact us through Contact or the privacy contact email and we will act without delay. The same applies when a legal representative or another person acts for you." },
        { heading: "8. Protection and safety measures", body: "We take these steps to protect personal data. The app does not store your password itself; Supabase Auth handles it and the app cannot see the plain password. Service traffic is encrypted with HTTPS. Supabase row level security (RLS) lets each user access only their own study data, not other users' data. Server functions check and record quiz correctness and XP, so XP cannot be changed at will from the app. The public ranking shows only minimal information. Writing notices and reading inquiry messages are limited to the operator account." },
        { heading: "9. Cookies and local storage", body: "The service does not use cookies for advertising or analytics and does not set cookies itself. It does save study data and settings in browser local storage (localStorage). Local storage holds element study status (learned, wrong, correct and wrong counts), quiz sessions and study days, review cards and today's review log, XP and achievements, display and study settings (theme, language, text size, daily goal, quiz question count, hints, question type, sound effects, animations), onboarding progress, last card position, sign-in prompt exposure data, guest mode status, keep-signed-in setting and a local copy of notices. When you sign in, the Supabase auth library keeps sign-in session data in browser storage. When keep-signed-in is off, the sign-in session is kept only in session storage (sessionStorage) and ends when you close the tab. You can delete stored data in your browser settings; local study records, settings and sign-in state may then be lost." },
        { heading: "10. Privacy contact", body: "We have a privacy contact who oversees personal data processing and handles your questions and complaints. Privacy contact: MEMORIUM operator, email: captain34643875@gmail.com. You can also reach us through Contact in Menu. For advice or reports about privacy harm, you can contact the Personal Information Dispute Mediation Committee or the Korea Internet and Security Agency privacy call center (118 within Korea), the Supreme Prosecutors' Office (1301) or the National Police Agency (182)." },
        { heading: "11. Changes to this policy", body: "If this Privacy Policy is added to, removed or changed, we publish the change and its effective date in the app. For changes that materially affect you, we give notice before the effective date through notices or other means and ask for your consent again when needed. The changed policy applies from its effective date." },
      ],
    },
  },
};

function LegalSheet({ doc, en, onClose }: { doc: LegalDoc; en: boolean; onClose: () => void }) {
  const copy = LEGAL_TEXT[doc][en ? "en" : "ko"];
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="auth-legal-backdrop" role="dialog" aria-modal="true" aria-labelledby="auth-legal-title" onClick={onClose}>
      <section className="auth-legal-sheet" onClick={(event) => event.stopPropagation()}>
        <header>
          <h2 id="auth-legal-title">{copy.title}</h2>
          <button type="button" className="auth-legal-close" onClick={onClose} aria-label={en ? "Close" : "닫기"}>✕</button>
        </header>
        <p className="auth-legal-lead">{copy.lead}</p>
        <div className="auth-legal-body">
          {copy.sections.map((section) => <div key={section.heading}><h3>{section.heading}</h3><p>{section.body}</p></div>)}
        </div>
        <button type="button" className="auth-primary" onClick={onClose}>{en ? "Close" : "확인"}</button>
      </section>
    </div>
  );
}

function AuthIcon({ name }: { name: "mail" | "lock" | "user" | "eye" | "eyeOff" | "chevronLeft" }) {
  const paths: Record<string, ReactNode> = {
    chevronLeft: <path d="m14.5 5-7 7 7 7" />,
    mail: <><rect x="3" y="5" width="18" height="14" rx="3" /><path d="m4 7.5 8 5.5 8-5.5" /></>,
    lock: <><rect x="5" y="10.5" width="14" height="10" rx="3" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5M12 14.5v2" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4.5 20c1-3.6 4-5.5 7.5-5.5s6.5 1.9 7.5 5.5" /></>,
    eye: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="3" /></>,
    eyeOff: <><path d="M3 3l18 18M10.6 5.6A9.7 9.7 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3.3 4M6.5 7.4A17.4 17.4 0 0 0 2.5 12S6 18.5 12 18.5c1.3 0 2.5-.3 3.6-.8" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></>,
  };
  return <svg className="auth-icon" viewBox="0 0 24 24" aria-hidden="true">{paths[name]}</svg>;
}
/* Decorative banner art only: abstract atom, charcoal spheres and fine dust. */
function AuthHeroArt() {
  return (
    <div className="auth-hero-art" aria-hidden="true">
      <span className="auth-hero-glow" />
      <div className="hero-atom">
        <span className="hero-ring hero-ring-a"><span className="hero-electron hero-electron-a" /></span>
        <span className="hero-ring hero-ring-b"><span className="hero-electron hero-electron-b" /></span>
        <span className="hero-ring hero-ring-c"><span className="hero-electron hero-electron-c" /></span>
        <span className="hero-nucleus" />
      </div>
      <span className="hero-orb hero-orb-a" />
      <span className="hero-orb hero-orb-b" />
      <span className="hero-dust hero-dust-1" />
      <span className="hero-dust hero-dust-2" />
      <span className="hero-dust hero-dust-3" />
      <span className="hero-dust hero-dust-4" />
      <span className="hero-dust hero-dust-5" />
      <span className="hero-dust hero-dust-6" />
    </div>
  );
}
function AuthBrand({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`auth-brand ${compact ? "compact" : ""}`}>
      <MemoriumLogo variant={compact ? "horizontal" : "stacked"} className={`memorium-logo ${compact ? "horizontal" : "stacked"}`} />
    </div>
  );
}
function AuthField({ icon, label, value, onChange, placeholder, type = "text", autoComplete, blockPaste = false }: { icon?: "mail" | "lock" | "user"; label: string; value: string; onChange: (value: string) => void; placeholder: string; type?: string; autoComplete?: string; blockPaste?: boolean }) {
  return (
    <label className="auth-field">
      <span className="auth-field-label">{label}</span>
      <span className="auth-input-wrap">
        {icon && <AuthIcon name={icon} />}
        <input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} type={type} autoComplete={autoComplete} aria-label={label} onPaste={blockPaste ? (event) => event.preventDefault() : undefined} required />
      </span>
    </label>
  );
}
function AuthFeedback({ tone, children }: { tone: "error" | "success"; children: string }) { return <p className={`auth-screen-feedback ${tone}`} role={tone === "error" ? "alert" : "status"}>{children}</p>; }
function AuthErrorFeedback({ error, actions, busy, onAction }: { error: AuthErrorInfo; actions: ErrorAction[]; busy: boolean; onAction: (id: ErrorActionId) => void }) {
  return (
    <div className="auth-feedback-stack">
      <p className="auth-screen-feedback error" role="alert">{error.message}</p>
      {actions.length > 0 && (
        <div className="auth-feedback-actions">
          {actions.map((action) => (
            <button key={action.id} type="button" className="auth-feedback-action" onClick={() => onAction(action.id)} disabled={busy}>{action.label}</button>
          ))}
        </div>
      )}
    </div>
  );
}
