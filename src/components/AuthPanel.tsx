import { useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { ensureProfile, getAuthErrorMessage, signInWithEmail, signUpWithEmail, signOut, type Profile } from "../lib/auth";

export function AuthPanel({
  language,
  session,
  profile,
  loading,
  onProfile,
}: {
  language: "ko" | "en";
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  onProfile: (profile: Profile | null) => void;
}) {
  const en = language === "en";
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nickname, setNickname] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const resetMessages = () => {
    setError("");
    setNotice("");
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    resetMessages();
    if (mode === "signup" && nickname.trim().length < 1) {
      setError(en ? "Enter a nickname." : "닉네임을 입력해 주세요.");
      return;
    }

    setBusy(true);
    try {
      if (mode === "signup") {
        const result = await signUpWithEmail(email.trim(), password, nickname.trim());
        setNotice(
          result.needsEmailConfirmation
            ? en
              ? "Check your email to confirm your account, then sign in."
              : "이메일함에서 인증을 완료한 뒤 로그인해 주세요."
            : en
              ? "Your account is ready."
              : "회원가입이 완료됐어요.",
        );
        if (result.needsEmailConfirmation) setMode("signin");
      } else {
        await signInWithEmail(email.trim(), password);
        setNotice(en ? "Signed in successfully." : "로그인했어요.");
      }
    } catch (authError) {
      setError(getAuthErrorMessage(authError, language));
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    resetMessages();
    setBusy(true);
    try {
      await signOut();
      setNotice(en ? "You are signed out." : "로그아웃했어요.");
    } catch (authError) {
      setError(getAuthErrorMessage(authError, language));
    } finally {
      setBusy(false);
    }
  };

  const completeProfile = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    resetMessages();
    if (!nickname.trim()) {
      setError(en ? "Enter a nickname." : "닉네임을 입력해 주세요.");
      return;
    }
    setBusy(true);
    try {
      const savedProfile = await ensureProfile(session!.user, nickname.trim());
      onProfile(savedProfile);
      setNotice(en ? "Your profile is ready." : "프로필 설정이 완료됐어요.");
    } catch (profileError) {
      setError(getAuthErrorMessage(profileError, language));
    } finally {
      setBusy(false);
    }
  };

  if (session) {
    if (!profile) {
      return (
        <section className="auth-card">
          <div className="auth-card-heading">
            <div>
              <small>{en ? "Finish your profile" : "프로필 설정"}</small>
              <h2>{en ? "Choose a nickname" : "닉네임을 정해 주세요"}</h2>
              <p>{en ? "Your account is signed in. Add a unique nickname to sync your study record." : "로그인됐어요. 학습 기록을 연결하려면 중복되지 않는 닉네임을 입력해 주세요."}</p>
            </div>
            <b className="auth-status">{en ? "SIGNED IN" : "로그인됨"}</b>
          </div>
          <form className="auth-form" onSubmit={completeProfile}>
            <label>
              <span>{en ? "Nickname" : "닉네임"}</span>
              <input value={nickname} onChange={(event) => setNickname(event.target.value)} maxLength={50} autoComplete="nickname" autoFocus placeholder={en ? "Your study nickname" : "학습에 사용할 닉네임"} />
            </label>
            <button className="primary-button auth-button" type="submit" disabled={busy || loading}>
              {busy ? (en ? "Saving…" : "저장 중…") : en ? "Save nickname" : "닉네임 저장"}
            </button>
          </form>
          {error && <p className="auth-message error" role="alert">{error}</p>}
          {notice && <p className="auth-message success" role="status">{notice}</p>}
        </section>
      );
    }
    return (
      <section className="auth-card signed-in-card">
        <div className="auth-card-heading">
          <div>
            <small>{en ? "Account" : "계정"}</small>
            <h2>{profile?.nickname || (en ? "Element Explorer" : "원소 탐험가")}</h2>
            <p>{session.user.email}</p>
          </div>
          <b className="auth-status">{en ? "SYNCED" : "연결됨"}</b>
        </div>
        <button className="secondary-button auth-button" onClick={handleSignOut} disabled={busy || loading}>
          {busy ? (en ? "Signing out…" : "로그아웃 중…") : en ? "Sign out" : "로그아웃"}
        </button>
        {error && <p className="auth-message error" role="alert">{error}</p>}
        {notice && <p className="auth-message success" role="status">{notice}</p>}
      </section>
    );
  }

  return (
    <section className="auth-card">
      <div className="auth-card-heading">
        <div>
          <small>{en ? "Optional account" : "선택 사항"}</small>
          <h2>{en ? "Save your study anywhere" : "학습 기록을 안전하게 이어가요"}</h2>
          <p>{en ? "You can keep using every study feature without signing in." : "로그인하지 않아도 모든 학습 기능을 계속 사용할 수 있어요."}</p>
        </div>
        <b className="auth-status guest">{en ? "GUEST" : "비회원"}</b>
      </div>
      <div className="auth-mode-switch" role="tablist" aria-label={en ? "Authentication mode" : "인증 방식"}>
        <button type="button" className={mode === "signin" ? "active" : ""} onClick={() => { setMode("signin"); resetMessages(); }}>
          {en ? "Sign in" : "로그인"}
        </button>
        <button type="button" className={mode === "signup" ? "active" : ""} onClick={() => { setMode("signup"); resetMessages(); }}>
          {en ? "Create account" : "회원가입"}
        </button>
      </div>
      <form className="auth-form" onSubmit={submit}>
        {mode === "signup" && (
          <label>
            <span>{en ? "Nickname" : "닉네임"}</span>
            <input value={nickname} onChange={(event) => setNickname(event.target.value)} maxLength={50} autoComplete="nickname" placeholder={en ? "Your study nickname" : "학습에 사용할 닉네임"} />
          </label>
        )}
        <label>
          <span>{en ? "Email" : "이메일"}</span>
          <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" required autoComplete={mode === "signin" ? "email" : "username"} placeholder="you@example.com" />
        </label>
        <label>
          <span>{en ? "Password" : "비밀번호"}</span>
          <input value={password} onChange={(event) => setPassword(event.target.value)} type="password" required minLength={6} autoComplete={mode === "signin" ? "current-password" : "new-password"} placeholder={en ? "At least 6 characters" : "6자 이상"} />
        </label>
        <button className="primary-button auth-button" type="submit" disabled={busy || loading}>
          {busy ? (en ? "Please wait…" : "처리 중…") : mode === "signin" ? (en ? "Sign in" : "로그인") : en ? "Create account" : "회원가입"}
        </button>
      </form>
      {error && <p className="auth-message error" role="alert">{error}</p>}
      {notice && <p className="auth-message success" role="status">{notice}</p>}
    </section>
  );
}
