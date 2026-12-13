import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  ensureProfile,
  getAuthErrorMessage,
  resetPasswordForEmail,
  signInWithEmail,
  signUpWithEmail,
  type Profile,
  updatePassword,
} from "../lib/auth";
import { isSupabaseConfigured } from "../lib/supabase";

type AuthMode = "signin" | "signup" | "forgot" | "reset";
type LegalDoc = "terms" | "privacy";

export function AuthScreen({
  language,
  session,
  recovery = false,
  onProfile,
  onRecoveryComplete,
  onClose,
  onGuest,
}: {
  language: "ko" | "en";
  session: Session | null;
  recovery?: boolean;
  onProfile: (profile: Profile | null) => void;
  onRecoveryComplete?: () => void;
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
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (recovery) setMode("reset");
  }, [recovery]);

  const clearMessages = () => {
    setError("");
    setNotice("");
  };

  const switchMode = (nextMode: AuthMode) => {
    clearMessages();
    setPassword("");
    setPasswordConfirm("");
    setMode(nextMode);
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
        setError(en ? "Please agree to the terms and privacy notice to continue." : "이용약관과 개인정보 수집·이용에 동의해 주세요.");
        return;
      }
    }

    if (mode === "forgot" && !cleanEmail) {
      setError(en ? "Enter your email address first." : "재설정 안내를 받을 이메일을 입력해 주세요.");
      return;
    }
    if (mode === "reset") {
      if (password.length < 6) {
        setError(en ? "Use a password with at least 6 characters." : "비밀번호는 6자 이상으로 입력해 주세요.");
        return;
      }
      if (password !== passwordConfirm) {
        setError(en ? "The passwords do not match." : "비밀번호가 서로 다릅니다.");
        return;
      }
    }

    setBusy(true);
    try {
      if (mode === "signin") {
        await signInWithEmail(cleanEmail, password);
        try {
          localStorage.setItem("periodic-table-memorizer:keep-signed-in", keepSignedIn ? "1" : "0");
          if (keepSignedIn) sessionStorage.removeItem("periodic-table-memorizer:temp-session");
          else sessionStorage.setItem("periodic-table-memorizer:temp-session", "1");
        } catch {
          /* 저장 공간이 막혀도 로그인은 계속된다. */
        }
        setNotice(en ? "Signed in. Loading your study space…" : "로그인됐어요. 학습 공간을 불러오는 중이에요…");
      } else if (mode === "signup") {
        const result = await signUpWithEmail(cleanEmail, password, cleanNickname);
        setNotice(result.needsEmailConfirmation
          ? en ? "Check your email to confirm your account, then sign in." : "이메일 인증을 완료한 뒤 로그인해 주세요."
          : en ? "Your account is ready." : "회원가입이 완료됐어요.");
        if (result.needsEmailConfirmation) {
          setMode("signin");
          setPassword("");
          setPasswordConfirm("");
        }
      } else if (mode === "forgot") {
        await resetPasswordForEmail(cleanEmail);
        setNotice(en ? "Reset instructions are on their way. Check your email." : "비밀번호 재설정 안내를 이메일로 보냈어요. 받은 편지함을 확인해 주세요.");
      } else {
        await updatePassword(password);
        window.history.replaceState({}, document.title, window.location.pathname + window.location.search);
        setPassword("");
        setPasswordConfirm("");
        setNotice(en ? "Your password was updated. Your study space is ready." : "새 비밀번호가 저장됐어요. 학습 공간으로 이동합니다.");
        onRecoveryComplete?.();
      }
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

  if (session && mode !== "reset") {
    return (
      <div className="auth-screen">
        <div className="auth-orbit orbit-one" /><div className="auth-orbit orbit-two" />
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

  const isRecovery = mode === "reset";
  const isForgot = mode === "forgot";
  const title = isRecovery ? (en ? "Set a new password" : "새 비밀번호 설정") : isForgot ? (en ? "Reset your password" : "비밀번호 재설정") : mode === "signin" ? (en ? "Sign in to continue" : "로그인하고 계속하기") : (en ? "Create your account" : "계정 만들기");
  const eyebrow = isRecovery ? (en ? "PASSWORD RECOVERY" : "비밀번호 복구") : isForgot ? (en ? "ACCOUNT ACCESS" : "계정 찾기") : mode === "signin" ? (en ? "WELCOME BACK" : "다시 만나서 반가워요") : (en ? "NEW EXPLORER" : "새로운 탐험가");

  return (
    <div className="auth-screen">
      <div className="auth-orbit orbit-one" /><div className="auth-orbit orbit-two" /><div className="auth-orbit orbit-three" />
      {onClose && <button type="button" className="auth-close" onClick={onClose}>← {en ? "Back" : "뒤로"}</button>}
      <main className="auth-layout auth-layout-stack auth-layout-single">
        <section className="auth-glass auth-form-glass">
          <div className="auth-card-brand"><AuthBrand en={en} /></div>
          {!isSupabaseConfigured && <p className="auth-screen-feedback error">{en ? "Sign-in is not connected yet. Add the Supabase keys to turn it on." : "로그인 기능이 아직 연결되지 않았어요. Supabase 키를 넣으면 켜져요."}</p>}
          {mode !== "signin" && <div className="auth-simple-title"><span className="auth-eyebrow">{eyebrow}</span><h2>{title}</h2></div>}
          {(isForgot || isRecovery) && <p className="auth-form-description">{isRecovery ? (en ? "Choose a strong password for your Periodic Table account." : "주기율표 암기 계정에서 사용할 새 비밀번호를 정해 주세요.") : (en ? "Enter your email and we’ll send a secure reset link." : "이메일을 입력하면 안전한 재설정 링크를 보내 드려요.")}</p>}
          <form className="auth-screen-form" onSubmit={submit}>
            {(mode === "signup") && <AuthField label={en ? "Nickname" : "닉네임"} value={nickname} onChange={setNickname} placeholder={en ? "How should we call you?" : "어떻게 불러드릴까요?"} autoComplete="nickname" />}
            {!isRecovery && <AuthField label={en ? "Email" : "이메일"} value={email} onChange={setEmail} placeholder="you@example.com" type="email" autoComplete="email" />}
            {(!isForgot) && <div className="auth-password-field"><AuthField label={en ? "Password" : "비밀번호"} value={password} onChange={setPassword} placeholder={en ? "At least 6 characters" : "6자 이상"} type={showPassword ? "text" : "password"} autoComplete={mode === "signin" ? "current-password" : "new-password"} /><button type="button" className="auth-password-toggle" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? (en ? "Hide password" : "비밀번호 숨기기") : (en ? "Show password" : "비밀번호 보기")}>{showPassword ? (en ? "Hide" : "숨기기") : (en ? "Show" : "보기")}</button></div>}
            {(mode === "signup" || isRecovery) && <AuthField label={en ? "Confirm password" : "비밀번호 확인"} value={passwordConfirm} onChange={setPasswordConfirm} placeholder={en ? "Type it again" : "한 번 더 입력"} type={showPassword ? "text" : "password"} autoComplete="new-password" />}
            {mode === "signin" && <label className="auth-check"><input type="checkbox" checked={keepSignedIn} onChange={(event) => setKeepSignedIn(event.target.checked)} /><span>{en ? "Keep me signed in" : "로그인 상태 유지"}</span></label>}
            {mode === "signup" && <div className="auth-terms"><label className="auth-check"><input type="checkbox" checked={termsAccepted} onChange={(event) => setTermsAccepted(event.target.checked)} /><span>{en ? "[Required] I agree to the Terms of Service and to the collection and use of my personal data." : "[필수] 이용약관과 개인정보 수집·이용에 동의합니다."}</span></label><div className="auth-legal-links"><button type="button" onClick={() => setLegalDoc("terms")}>{en ? "Terms of Service" : "이용약관"}</button><span aria-hidden="true">·</span><button type="button" onClick={() => setLegalDoc("privacy")}>{en ? "Privacy Policy" : "개인정보 처리방침"}</button></div></div>}
            <button className="auth-primary" type="submit" disabled={busy}>{busy ? (en ? "Working…" : "처리 중…") : isRecovery ? (en ? "Update password" : "비밀번호 변경하기") : isForgot ? (en ? "Send reset link" : "재설정 링크 보내기") : mode === "signin" ? (en ? "Sign in" : "로그인") : (en ? "Create account" : "회원가입")} <span>↗</span></button>
          </form>
          {isForgot && <button className="auth-back-link" type="button" onClick={() => switchMode("signin")}>← {en ? "Back to sign in" : "로그인으로 돌아가기"}</button>}
          {isRecovery && <p className="auth-form-description auth-recovery-note">{en ? "This page opened from your secure email link." : "이 화면은 이메일의 안전한 재설정 링크로 열렸어요."}</p>}
          {!isRecovery && !isForgot && <><div className="auth-link-row"><button type="button" onClick={() => switchMode("forgot")} disabled={busy}>{en ? "Forgot password" : "비밀번호 찾기"}</button><span aria-hidden="true">|</span><button type="button" onClick={() => switchMode(mode === "signin" ? "signup" : "signin")} disabled={busy}>{mode === "signin" ? (en ? "Sign up" : "회원가입") : (en ? "Sign in" : "로그인")}</button></div><p className="auth-footnote">{en ? "Your password is handled by Supabase Auth. We never store it in the app." : "비밀번호는 Supabase Auth가 안전하게 처리하며 앱 데이터베이스에 저장하지 않아요."}</p>{onGuest && <button className="auth-guest" type="button" onClick={onGuest} disabled={busy}>{en ? "Continue without an account" : "로그인 없이 시작하기"}</button>}</>}
          {error && <AuthFeedback tone="error">{error}</AuthFeedback>}{notice && <AuthFeedback tone="success">{notice}</AuthFeedback>}
          {mode !== "signup" && <div className="auth-legal-links footer"><button type="button" onClick={() => setLegalDoc("terms")}>{en ? "Terms" : "이용약관"}</button><span aria-hidden="true">·</span><button type="button" onClick={() => setLegalDoc("privacy")}>{en ? "Privacy" : "개인정보 처리방침"}</button></div>}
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
      lead: "주기율표 암기 앱을 쓰기 전에 아래 내용을 확인해 주세요.",
      sections: [
        { heading: "1. 서비스 내용", body: "이 앱은 주기율표 원소를 외우기 위한 학습 도구입니다. 플래시카드, 퀴즈, 오답 복습 기능을 제공합니다." },
        { heading: "2. 계정", body: "회원은 본인 이메일로 가입하고 비밀번호를 안전하게 관리할 책임이 있습니다. 계정을 다른 사람에게 빌려 주지 마세요." },
        { heading: "3. 하지 말아야 할 일", body: "다른 사람의 계정 사용, 서비스 방해, 자동화된 대량 요청, 앱 내용의 무단 복제는 할 수 없습니다." },
        { heading: "4. 학습 기록", body: "학습 기록은 이 기기 또는 로그인한 계정에 저장됩니다. 로그인하지 않으면 기록은 이 기기에만 남습니다." },
        { heading: "5. 서비스 변경", body: "기능은 더 좋게 만들기 위해 바뀔 수 있습니다. 중요한 변경은 앱 안에서 알려 드립니다." },
        { heading: "6. 문의", body: "이용 중 문제가 있으면 앱의 설정 화면에서 의견을 보내 주세요." },
      ],
    },
    en: {
      title: "Terms of Service",
      lead: "Please read this before you use the Periodic Table memorizer.",
      sections: [
        { heading: "1. The service", body: "This app helps you memorize the periodic table. It offers flashcards, quizzes and review of wrong answers." },
        { heading: "2. Your account", body: "You sign up with your own email and you keep your password safe. Do not let other people use your account." },
        { heading: "3. What you must not do", body: "Do not use another person's account, disrupt the service, send automated bulk requests or copy the app content." },
        { heading: "4. Study records", body: "Your study records are saved on this device or in your account. Without sign-in they stay on this device only." },
        { heading: "5. Changes", body: "Features can change as the app improves. We tell you about important changes inside the app." },
        { heading: "6. Contact", body: "If you have a problem, contact us from the settings screen in the app." },
      ],
    },
  },
  privacy: {
    ko: {
      title: "개인정보 처리방침",
      lead: "이 앱은 학습에 필요한 정보만 모으고, 팔지 않습니다.",
      sections: [
        { heading: "1. 모으는 항목", body: "이메일, 닉네임, 비밀번호, 학습 기록(푼 문제, 오답, 연속 학습일)을 모읍니다. 비밀번호는 암호화되어 저장되고 앱은 원문을 보지 않습니다." },
        { heading: "2. 쓰는 목적", body: "로그인 확인, 기기 간 학습 기록 동기화, 오답 복습, 계정 관리에 씁니다." },
        { heading: "3. 보관 기간", body: "회원 탈퇴할 때까지 보관합니다. 탈퇴하면 계정과 학습 기록을 삭제합니다." },
        { heading: "4. 제3자 제공", body: "개인정보를 다른 곳에 팔거나 넘기지 않습니다. 로그인과 저장은 Supabase가 대신 처리합니다." },
        { heading: "5. 이용자의 권리", body: "언제든지 학습 기록 초기화와 회원 탈퇴를 할 수 있습니다. 설정 화면에서 직접 실행할 수 있습니다." },
        { heading: "6. 동의를 거부하면", body: "동의하지 않아도 됩니다. 그때는 로그인 없이 기기에 기록하며 앱을 쓸 수 있습니다." },
      ],
    },
    en: {
      title: "Privacy Policy",
      lead: "This app collects only what study needs. We never sell your data.",
      sections: [
        { heading: "1. What we collect", body: "Email, nickname, password and study records (answered questions, wrong answers, streak). The password is stored encrypted and the app never sees it in plain text." },
        { heading: "2. Why we use it", body: "To check your sign-in, sync your study records across devices, review wrong answers and manage your account." },
        { heading: "3. How long we keep it", body: "Until you delete your account. Deleting your account removes the account and its study records." },
        { heading: "4. Sharing", body: "We do not sell or give your data to other companies. Supabase handles sign-in and storage for us." },
        { heading: "5. Your rights", body: "You can reset your study records and delete your account at any time from the settings screen." },
        { heading: "6. If you say no", body: "You can refuse. You can then use the app without sign-in and keep records on this device." },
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

function AuthBrand({ en, compact = false }: { en: boolean; compact?: boolean }) { return <div className={`auth-brand ${compact ? "compact" : ""}`}><div className="auth-logo"><span>118</span><b>e</b></div><div><strong>Periodic Table</strong><small>{en ? "MEMORIZER" : "원소 암기"}</small></div></div>; }
function AuthField({ label, value, onChange, placeholder, type = "text", autoComplete }: { label: string; value: string; onChange: (value: string) => void; placeholder: string; type?: string; autoComplete?: string }) { return <label className="auth-field"><span>{label}</span><input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} type={type} autoComplete={autoComplete} required /></label>; }
function AuthFeedback({ tone, children }: { tone: "error" | "success"; children: string }) { return <p className={`auth-screen-feedback ${tone}`} role={tone === "error" ? "alert" : "status"}>{children}</p>; }
