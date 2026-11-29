import { useState } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  ensureProfile,
  getAuthErrorMessage,
  resetPasswordForEmail,
  signInWithEmail,
  signInWithOAuth,
  signUpWithEmail,
  type Profile,
} from "../lib/auth";

type AuthMode = "signin" | "signup";
type OAuthProvider = "google" | "github";

export function AuthScreen({
  language,
  session,
  onProfile,
}: {
  language: "ko" | "en";
  session: Session | null;
  onProfile: (profile: Profile | null) => void;
}) {
  const en = language === "en";
  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [nickname, setNickname] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const clearMessages = () => {
    setError("");
    setNotice("");
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearMessages();
    const cleanEmail = email.trim();
    const cleanNickname = nickname.trim();

    if (mode === "signup") {
      if (cleanNickname.length < 1 || cleanNickname.length > 50) {
        setError(en ? "Choose a nickname between 1 and 50 characters." : "닉네임은 1~50자로 입력해 주세요.");
        return;
      }
      if (password !== passwordConfirm) {
        setError(en ? "The passwords do not match." : "비밀번호가 서로 다릅니다.");
        return;
      }
      if (!termsAccepted) {
        setError(en ? "Please agree to the terms to continue." : "이용약관에 동의해 주세요.");
        return;
      }
    }

    setBusy(true);
    try {
      if (mode === "signin") {
        await signInWithEmail(cleanEmail, password);
        setNotice(en ? "Signed in. Loading your study space…" : "로그인됐어요. 학습 공간을 불러오는 중이에요…");
      } else {
        const result = await signUpWithEmail(cleanEmail, password, cleanNickname);
        setNotice(
          result.needsEmailConfirmation
            ? en
              ? "Check your email to confirm your account, then sign in."
              : "이메일 인증을 완료한 뒤 로그인해 주세요."
            : en
              ? "Your account is ready."
              : "회원가입이 완료됐어요.",
        );
        if (result.needsEmailConfirmation) {
          setMode("signin");
          setPassword("");
          setPasswordConfirm("");
        }
      }
    } catch (authError) {
      setError(getAuthErrorMessage(authError, language));
    } finally {
      setBusy(false);
    }
  };

  const socialLogin = async (provider: OAuthProvider) => {
    clearMessages();
    setBusy(true);
    try {
      await signInWithOAuth(provider);
    } catch (authError) {
      setError(getAuthErrorMessage(authError, language));
      setBusy(false);
    }
  };

  const forgotPassword = async () => {
    clearMessages();
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError(en ? "Enter your email first." : "먼저 이메일을 입력해 주세요.");
      return;
    }
    setBusy(true);
    try {
      await resetPasswordForEmail(cleanEmail);
      setNotice(en ? "Password reset instructions have been sent." : "비밀번호 재설정 안내를 이메일로 보냈어요.");
    } catch (authError) {
      setError(getAuthErrorMessage(authError, language));
    } finally {
      setBusy(false);
    }
  };

  const completeProfile = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearMessages();
    const cleanNickname = nickname.trim();
    if (!cleanNickname || cleanNickname.length > 50) {
      setError(en ? "Choose a nickname between 1 and 50 characters." : "닉네임은 1~50자로 입력해 주세요.");
      return;
    }
    setBusy(true);
    try {
      const savedProfile = await ensureProfile(session!.user, cleanNickname);
      onProfile(savedProfile);
    } catch (profileError) {
      setError(getAuthErrorMessage(profileError, language));
    } finally {
      setBusy(false);
    }
  };

  if (session) {
    return (
      <div className="auth-screen">
        <div className="auth-orbit orbit-one" />
        <div className="auth-orbit orbit-two" />
        <section className="auth-glass auth-profile-glass">
          <AuthBrand en={en} compact />
          <div className="auth-profile-icon">{nickname.trim().slice(0, 1).toUpperCase() || "E"}</div>
          <span className="auth-eyebrow">{en ? "PROFILE SETUP" : "프로필 설정"}</span>
          <h1>{en ? "Make this study space yours" : "나만의 학습 공간을 만들어 보세요"}</h1>
          <p>{en ? "Choose a unique nickname to connect your progress across devices." : "여러 기기에서 학습 기록을 이어가려면 닉네임을 설정해 주세요."}</p>
          <form className="auth-screen-form" onSubmit={completeProfile}>
            <AuthField label={en ? "Nickname" : "닉네임"} value={nickname} onChange={setNickname} placeholder={en ? "Your study nickname" : "학습 닉네임"} autoComplete="nickname" />
            <button className="auth-primary" type="submit" disabled={busy}>{busy ? (en ? "Saving…" : "저장 중…") : (en ? "Save and continue" : "저장하고 시작하기")} <span>↗</span></button>
          </form>
          {error && <AuthFeedback tone="error">{error}</AuthFeedback>}
        </section>
      </div>
    );
  }

  return (
    <div className="auth-screen">
      <div className="auth-orbit orbit-one" />
      <div className="auth-orbit orbit-two" />
      <div className="auth-orbit orbit-three" />
      <main className="auth-layout">
        <section className="auth-intro">
          <AuthBrand en={en} />
          <div className="auth-intro-copy">
            <span className="auth-eyebrow">{en ? "A calmer way to remember" : "더 오래 기억하는 과학 학습"}</span>
            <h1>{en ? "Build a periodic table memory." : "주기율표를 내 것으로 기억하세요."}</h1>
            <p>{en ? "Short practice, clear feedback, and one synced place for your progress." : "짧은 연습과 정확한 피드백으로, 학습 기록을 한곳에서 이어가세요."}</p>
          </div>
          <div className="auth-proof-row"><span><b>118</b>{en ? " elements" : "개 원소"}</span><span><b>3</b>{en ? " question types" : "가지 문제 유형"}</span><span><b>∞</b>{en ? " review" : "번 복습"}</span></div>
        </section>

        <section className="auth-glass auth-form-glass">
          <div className="auth-form-topline">
            <div>
              <span className="auth-eyebrow">{mode === "signin" ? (en ? "WELCOME BACK" : "다시 만나서 반가워요") : (en ? "NEW EXPLORER" : "새로운 탐험가")}</span>
              <h2>{mode === "signin" ? (en ? "Sign in to continue" : "로그인하고 계속하기") : (en ? "Create your account" : "계정 만들기")}</h2>
            </div>
            <span className="auth-secure-dot" aria-label={en ? "Secure connection" : "안전한 연결"}>●</span>
          </div>
          <div className="auth-tabs" role="tablist" aria-label={en ? "Authentication mode" : "인증 방식"}>
            <button type="button" className={mode === "signin" ? "active" : ""} onClick={() => { setMode("signin"); clearMessages(); }}>{en ? "Sign in" : "로그인"}</button>
            <button type="button" className={mode === "signup" ? "active" : ""} onClick={() => { setMode("signup"); clearMessages(); }}>{en ? "Sign up" : "회원가입"}</button>
          </div>
          <form className="auth-screen-form" onSubmit={submit}>
            {mode === "signup" && <AuthField label={en ? "Nickname" : "닉네임"} value={nickname} onChange={setNickname} placeholder={en ? "How should we call you?" : "어떻게 불러드릴까요?"} autoComplete="nickname" />}
            <AuthField label={en ? "Email" : "이메일"} value={email} onChange={setEmail} placeholder="you@example.com" type="email" autoComplete="email" />
            <div className="auth-password-field">
              <AuthField label={en ? "Password" : "비밀번호"} value={password} onChange={setPassword} placeholder={en ? "At least 6 characters" : "6자 이상"} type={showPassword ? "text" : "password"} autoComplete={mode === "signin" ? "current-password" : "new-password"} />
              <button type="button" className="auth-password-toggle" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? (en ? "Hide password" : "비밀번호 숨기기") : (en ? "Show password" : "비밀번호 보기")}>{showPassword ? "Hide" : "Show"}</button>
            </div>
            {mode === "signup" && <AuthField label={en ? "Confirm password" : "비밀번호 확인"} value={passwordConfirm} onChange={setPasswordConfirm} placeholder={en ? "Type it again" : "한 번 더 입력"} type={showPassword ? "text" : "password"} autoComplete="new-password" />}
            {mode === "signup" && <label className="auth-check"><input type="checkbox" checked={termsAccepted} onChange={(event) => setTermsAccepted(event.target.checked)} /><span>{en ? "I agree to the terms and privacy notice." : "이용약관과 개인정보 안내에 동의합니다."}</span></label>}
            <button className="auth-primary" type="submit" disabled={busy}>{busy ? (en ? "Working…" : "처리 중…") : mode === "signin" ? (en ? "Sign in" : "로그인") : (en ? "Create account" : "회원가입")} <span>↗</span></button>
          </form>
          {mode === "signin" && <button className="auth-forgot" type="button" onClick={forgotPassword} disabled={busy}>{en ? "Forgot your password?" : "비밀번호를 잊으셨나요?"}</button>}
          <div className="auth-divider"><span>{en ? "or continue with" : "또는 소셜 계정으로 계속"}</span></div>
          <div className="auth-social-row">
            <button type="button" onClick={() => void socialLogin("google")} disabled={busy}><b>G</b> Google</button>
            <button type="button" onClick={() => void socialLogin("github")} disabled={busy}><b>⌘</b> GitHub</button>
          </div>
          {error && <AuthFeedback tone="error">{error}</AuthFeedback>}
          {notice && <AuthFeedback tone="success">{notice}</AuthFeedback>}
          <p className="auth-footnote">{en ? "Your password is handled by Supabase Auth. We never store it in the app." : "비밀번호는 Supabase Auth가 안전하게 처리하며 앱 데이터베이스에 저장하지 않아요."}</p>
        </section>
      </main>
    </div>
  );
}

function AuthBrand({ en, compact = false }: { en: boolean; compact?: boolean }) {
  return <div className={`auth-brand ${compact ? "compact" : ""}`}><div className="auth-logo"><span>118</span><b>e</b></div><div><strong>Periodic Table</strong><small>{en ? "MEMORIZER" : "원소 암기"}</small></div></div>;
}

function AuthField({ label, value, onChange, placeholder, type = "text", autoComplete }: { label: string; value: string; onChange: (value: string) => void; placeholder: string; type?: string; autoComplete?: string }) {
  return <label className="auth-field"><span>{label}</span><input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} type={type} autoComplete={autoComplete} required /></label>;
}

function AuthFeedback({ tone, children }: { tone: "error" | "success"; children: string }) {
  return <p className={`auth-screen-feedback ${tone}`} role={tone === "error" ? "alert" : "status"}>{children}</p>;
}
