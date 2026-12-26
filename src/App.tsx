import { useEffect, useMemo, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { categoryLabel, elementBySymbol, elements, periodicRows, type ElementData } from "./data";
import { detailSources, elementDetailsByNumber, type LocalizedText } from "./elementDetails";
import { AuthScreen } from "./components/AuthScreen";
import { AppSkeleton } from "./components/AppSkeleton";
import { MemoriumMark, MemoriumWordmark } from "./components/BrandLogo";
import { LanguageSwitcher } from "./components/LanguageSwitcher";
import { ProfileAvatar } from "./components/ProfileAvatar";
import { LegacyDataPrompt } from "./components/LegacyDataPrompt";
import { LicenseSheet } from "./components/LicenseSheet";
import { ConfirmSheet, ExportSheet, ImportSheet } from "./components/DataTransferSheet";
import { clearAuthLinkErrorFromUrl, deleteAccount, ensureProfile, getAuthErrorMessage, isDeleteAccountUnavailable, readAuthLinkError, signOut, updateProfile, type AuthLinkError, type Profile } from "./lib/auth";
import { authRecoveryInUrl, isSupabaseConfigured, supabase } from "./lib/supabase";
import { browserStorage, clearLegacySnapshot, clearOwnedStore, createOwnerGate, isValidOwnerId, migrateLegacyStorage, readLegacyAdoptable, readMigrationRecord, readOwnedStoreResult, recordLegacyDecision, writeOwnedStore, type OwnerToken } from "./lib/localStore";
import { completeStudySession, loadRemoteLearningState, setElementLearned, newEventId, recordQuizAnswer, seoulDateKey } from "./lib/learningSync";
import { dismissLoginNudge, registerQuizCompletion } from "./lib/loginNudge";
import { groupMnemonics, memoryTipFor, periodMnemonics } from "./lib/memoryTips";
import { REVIEW_SCHEMA, applyAnswer, ensureReviewCard, removeReviewCard, type ReviewMap } from "./lib/review";
import { migrateReview } from "./lib/reviewMigration";
import { DEFAULT_REVIEW_LIMIT, selectReviewTargets } from "./lib/reviewSelect";
import { normalizeReviewDay, recordReviewAnswer, setReviewTargets, type ReviewDayLog } from "./lib/reviewSession";
import { awardLearnAchievements, learnedCountAfter } from "./lib/achievements";
import { defaultOnboarding, loadOnboarding, saveOnboarding, type OnboardingState } from "./lib/onboarding";
import { Coachmark, EmptyStateGuide, FirstSuccessCelebration, Hotspot, InfoTip, OnboardingChecklist, PostOnboardingAsk, RevealSection, SpotlightTour, type ChecklistTask, type TourStep } from "./components/Onboarding";
import { INQUIRY_BODY_MAX, INQUIRY_BODY_MIN, INQUIRY_EMAIL, INQUIRY_TITLE_MAX, deleteInquiry, isAdminEmail, isValidEmail, loadAllInquiries, loadMyInquiries, submitInquiry, type AdminInquiry, type InquiryKind, type SentInquiry } from "./lib/inquiry";
import { loadAdminMembers, setMemberPublic, type AdminMember } from "./lib/admin";
import { fileToAvatarDataUrl } from "./lib/avatar";
import { NOTICE_BODY_MAX, NOTICE_TITLE_MAX, createNotice, deleteNotice, isServerNotices, loadNotices, updateNotice, type Notice } from "./lib/notices";
import { levelForXp, loadLeaderboard, RankingUnavailableError, type LeaderboardEntry, type RankingPeriod } from "./lib/ranking";
import { readStudyBackup } from "./lib/dataTransfer";

type Tab = "home" | "table" | "search" | "quiz" | "menu" | "review" | "wrong" | "stats" | "ranking" | "notices" | "contact" | "settings";
type SettingsSection = "profile" | "appearance" | "learning" | "notifications" | "effects" | "help" | "data" | "admin";
type QuizMode = "learn" | "test";
type QuestionKind = "symbolToName" | "nameToSymbol" | "numberToName";
type AnswerMode = "choice" | "input";
type Difficulty = "easy" | "normal" | "hard";
type ThemeMode = "light" | "dark" | "system";
type Language = "ko" | "en";
type QuestionPreference = QuestionKind | "mixed";
type SettingsState = {
  sound: boolean; motion: boolean; dailyGoal: number; theme: ThemeMode; language: Language;
  quizCount: number; hints: boolean; questionKind: QuestionPreference; fontSize: "small" | "medium" | "large"; reducedMotion: boolean;
  defaultQuizMode: QuizMode; defaultAnswerMode: AnswerMode; defaultDifficulty: Difficulty; reviewLimit: number;
  dailyReminder: boolean; reminderTime: string; reviewReminder: boolean; loginNudge: boolean; highContrast: boolean; navIconsOnly: boolean;
};
type Mastery = { correct: number; attempts: number; lastAnswered?: string };
type QuizSession = { id?: string; date: string; score: number; total: number; learned: number; mode?: QuizMode; xp?: number };
type StudyDay = { date: string; learned: number };
type StudyState = {
  learned: number[]; wrong: number[]; quizAttempts: number; correctAnswers: number; totalAnswers: number;
  sessions: QuizSession[]; studyDays: StudyDay[]; settings: SettingsState; mastery: Record<string, Mastery>; xp: number; achievements: string[];
  review: ReviewMap; reviewSchema: number;
  reviewDay?: ReviewDayLog;
  ownerId: string;
};
type QuizQuestion = { kind: QuestionKind; target: ElementData; choices: string[]; answer: string; prompt: string; title: string; explanation: string };
type QuizResultData = { score: number; total: number; mode: QuizMode; mistakes: number[]; xp: number; bestCombo?: number };
type QuizConfig = { mode: QuizMode; count: number; answerMode: AnswerMode; difficulty: Difficulty; sessionId: string; review?: boolean; numbers?: number[] };

function resolveTheme(mode: ThemeMode): "light" | "dark" {
  if (mode === "light" || mode === "dark") return mode;
  try { return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark"; } catch { return "dark"; }
}
function initialLanguage(): Language { try { const lang = (navigator.languages && navigator.languages[0]) || navigator.language || "ko"; return lang.toLowerCase().startsWith("ko") ? "ko" : "en"; } catch { return "ko"; } }
const defaultSettings: SettingsState = { sound: true, motion: true, dailyGoal: 10, theme: "system", language: initialLanguage(), quizCount: 10, hints: true, questionKind: "mixed", fontSize: "medium", reducedMotion: false, defaultQuizMode: "learn", defaultAnswerMode: "choice", defaultDifficulty: "normal", reviewLimit: 20, dailyReminder: false, reminderTime: "20:00", reviewReminder: false, loginNudge: true, highContrast: false, navIconsOnly: false };
const defaultState: StudyState = { ownerId: "guest", learned: [], wrong: [], quizAttempts: 0, correctAnswers: 0, totalAnswers: 0, sessions: [], studyDays: [], settings: defaultSettings, mastery: {}, xp: 0, achievements: [], review: {}, reviewSchema: REVIEW_SCHEMA.version };
function emptyState(ownerId: string): StudyState { return { ...defaultState, ownerId }; }
const CARD_INDEX_KEY = "periodic-table-memorizer:card-index";

function readCardIndex() {
  try {
    const value = Number(localStorage.getItem(CARD_INDEX_KEY));
    return Number.isInteger(value) && value >= 0 && value < elements.length ? value : 0;
  } catch { return 0; }
}

function writeCardIndex(index: number) {
  try { localStorage.setItem(CARD_INDEX_KEY, String(index)); } catch { /* 저장이 막혀도 학습은 계속된다. */ }
}

function bumpStudyDay(days: StudyDay[], date: string, delta: number) {
  const next = days.filter((day) => day.date !== date);
  const before = days.find((day) => day.date === date)?.learned || 0;
  const learned = Math.max(0, before + delta);
  return learned > 0 ? [...next, { date, learned }].slice(-180) : next;
}

function studiedOn(state: StudyState, date: string) {
  return state.sessions.some((session) => session.date === date) || state.studyDays.some((day) => day.date === date);
}
const weekLabels = ["월", "화", "수", "목", "금", "토", "일"];
const questionKinds: QuestionKind[] = ["symbolToName", "nameToSymbol", "numberToName"];
const kindLabels: Record<QuestionKind, string> = { symbolToName: "기호 → 이름", nameToSymbol: "이름 → 기호", numberToName: "번호 → 원소" };
const achievementLabels: Record<string, string> = { first: "첫 퀴즈 완료", ten: "10개 원소 정복", half: "절반 이상 암기", perfect: "완벽한 한 세트" };
const achievementLabelsEn: Record<string, string> = { first: "First quiz", ten: "10 elements mastered", half: "Halfway there", perfect: "Perfect set" };
const categoryLabelEn: Record<string, string> = { nonmetal: "Nonmetal", noble: "Noble gas", alkali: "Alkali metal", alkaline: "Alkaline earth metal", metalloid: "Metalloid", halogen: "Halogen", metal: "Post-transition metal", transition: "Transition metal", lanthanide: "Lanthanide", actinide: "Actinide" };
const kindLabelsEn: Record<QuestionKind, string> = { symbolToName: "Symbol → name", nameToSymbol: "Name → symbol", numberToName: "Number → element" };

function normalizeStudyState(parsed: Partial<StudyState> | null | undefined, ownerId: string): StudyState {
  try {
    const base: StudyState = { ...emptyState(ownerId), ...parsed, ownerId, learned: Array.isArray(parsed?.learned) ? parsed!.learned : [], wrong: Array.isArray(parsed?.wrong) ? parsed!.wrong : [], sessions: Array.isArray(parsed?.sessions) ? parsed!.sessions : [], studyDays: Array.isArray(parsed?.studyDays) ? parsed!.studyDays : [], mastery: parsed?.mastery && typeof parsed.mastery === "object" ? parsed.mastery : {}, achievements: Array.isArray(parsed?.achievements) ? parsed.achievements : [], settings: { ...defaultSettings, ...parsed?.settings } };
    const migrated = migrateReview({ review: parsed?.review, reviewSchema: parsed?.reviewSchema, mastery: base.mastery, wrong: base.wrong, learned: base.learned }, dateKey());
    // 미래 schema는 원본을 그대로 둔다. 그 외에는 손상된 reviewDay를 읽을 수 있는 모양으로 복구한다.
    const reviewDay = migrated.reviewSchema > REVIEW_SCHEMA.version
      ? parsed?.reviewDay
      : parsed?.reviewDay === undefined ? undefined : normalizeReviewDay(parsed.reviewDay);
    return { ...base, review: migrated.review, reviewSchema: migrated.reviewSchema, ...(reviewDay === undefined ? {} : { reviewDay }) };
  } catch { return emptyState(ownerId); }
}
// 소유자 저장소를 읽는다. 값이 손상됐거나 소유자가 다르면 읽지 않고, 그 소유자 키에는 저장하지 않는다.
function loadOwnerState(ownerId: string): { state: StudyState; writable: boolean } {
  const storage = browserStorage();
  if (!storage) return { state: emptyState(ownerId), writable: false };
  const result = readOwnedStoreResult<Partial<StudyState>>(storage, ownerId);
  if (result.status === "ok") return { state: normalizeStudyState(result.state, ownerId), writable: true };
  if (result.status === "empty") return { state: emptyState(ownerId), writable: true };
  return { state: emptyState(ownerId), writable: false };
}
function dateKey(date = new Date()) { return seoulDateKey(date); }
function shuffle<T>(items: T[]) { return [...items].sort(() => Math.random() - 0.5); }
function normalize(value: string) { return value.trim().toLocaleLowerCase().replace(/\s+/g, ""); }
function playTone(enabled: boolean, success: boolean) { if (!enabled || typeof window === "undefined") return; try { const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!AudioContextClass) return; const ctx = new AudioContextClass(); const oscillator = ctx.createOscillator(); const gain = ctx.createGain(); oscillator.frequency.value = success ? 660 : 220; oscillator.type = "sine"; gain.gain.setValueAtTime(0.045, ctx.currentTime); gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14); oscillator.connect(gain); gain.connect(ctx.destination); oscillator.start(); oscillator.stop(ctx.currentTime + 0.14); } catch { /* 효과음이 막혀도 학습은 계속된다. */ } }
function makeQuestion(target: ElementData, kind: QuestionKind, language: Language = "ko"): QuizQuestion { const name = language === "en" ? target.english : target.name; const others = shuffle(elements.filter((e) => e.number !== target.number)).slice(0, 3); const otherNames = others.map((e) => language === "en" ? e.english : e.name); if (kind === "symbolToName") return { kind, target, choices: shuffle([name, ...otherNames]), answer: name, prompt: language === "en" ? "What is the name of this element?" : "이 기호의 원소 이름은?", title: target.symbol, explanation: language === "en" ? `${target.symbol} is element ${target.number}, ${name}.` : `${target.symbol}은(는) 원자번호 ${target.number}번 ${name}입니다.` }; if (kind === "nameToSymbol") return { kind, target, choices: shuffle([target.symbol, ...others.map((e) => e.symbol)]), answer: target.symbol, prompt: language === "en" ? "What is the symbol for this element?" : "이 원소의 기호는?", title: name, explanation: language === "en" ? `${name}'s symbol is ${target.symbol}, atomic number ${target.number}.` : `${name}의 원소 기호는 ${target.symbol}이고 원자번호는 ${target.number}번입니다.` }; return { kind, target, choices: shuffle([name, ...otherNames]), answer: name, prompt: language === "en" ? "Which element has this atomic number?" : "이 원자번호의 원소는?", title: language === "en" ? `Atomic number ${target.number}` : `원자번호 ${target.number}`, explanation: language === "en" ? `Element ${target.number} is ${name} (${target.symbol}).` : `${target.number}번 원소는 ${name}(${target.symbol})입니다.` }; }
function Icon({ name }: { name: string }) {   const paths: Record<string, React.ReactNode> = { shield: <><path d="M10 2.8 4.5 5v4.5c0 3.6 2.3 6.5 5.5 7.7 3.2-1.2 5.5-4.1 5.5-7.7V5z" /><path d="m7.5 10 1.8 1.8 3.4-3.6" /></>,  home: <><path d="M3 10.5 10 4l7 6.5" /><path d="M5.5 9.5V17h9V9.5" /></>, table: <><rect x="3" y="3" width="14" height="14" rx="1" /><path d="M3 8h14M8 3v14M13 3v14M3 13h14" /></>, quiz: <><circle cx="10" cy="10" r="7" /><path d="M8.2 8a2 2 0 1 1 2.4 1.9c-.6.2-.6.8-.6 1.1M10 14h.01" /></>, wrong: <><path d="M5 3h9l2 2v12H5zM13 3v3h3" /><path d="m8 10 4 4m0-4-4 4" /></>, stats: <><path d="M4 17V9m6 8V4m6 13v-6" /></>, search: <><circle cx="9" cy="9" r="5.5" /><path d="m13.4 13.4 3.1 3.1" /></>, more: <><circle cx="4" cy="10" r="1.3" /><circle cx="10" cy="10" r="1.3" /><circle cx="16" cy="10" r="1.3" /></>, menu: <path d="M4 6h12M4 10h12M4 14h12" />, review: <><path d="M4 10a6 6 0 0 1 10.2-4.2L16 7.5" /><path d="M16 3.5v4h-4" /><path d="M16 10a6 6 0 0 1-10.2 4.2L4 12.5" /><path d="M4 16.5v-4h4" /></>, settings: <><circle cx="10" cy="10" r="2.5" /><path d="M10 2.8v1.4m0 11.6v1.4M17.2 10h-1.4M4.2 10H2.8m12.3-5.1-1 1M5.9 14.1l-1 1m10.2 0-1-1M5.9 5.9l-1-1" /><circle cx="10" cy="10" r="6" /></>, bulb: <><path d="M10 3.4a4.6 4.6 0 0 0-2.7 8.3c.5.4.8 1 .8 1.6v.2h3.8v-.2c0-.6.3-1.2.8-1.6A4.6 4.6 0 0 0 10 3.4Z" /><path d="M8.4 16.3h3.2" /></>, close: <path d="m5 5 10 10m0-10L5 15" />, notice: <><path d="M10 3.2a4.6 4.6 0 0 0-4.6 4.6c0 3-1.1 4.4-1.8 5.2h12.8c-.7-.8-1.8-2.2-1.8-5.2A4.6 4.6 0 0 0 10 3.2Z" /><path d="M8.3 15.6a1.8 1.8 0 0 0 3.4 0" /></>, contact: <><rect x="3" y="5" width="14" height="10" rx="2" /><path d="m3.8 6.3 6.2 4.8 6.2-4.8" /></>, bug: <><rect x="6" y="6" width="8" height="9.5" rx="4" /><path d="M8 6.2a2 2 0 0 1 4 0M6 9.5H3.5M14 9.5h2.5M6 12.5H3.5M14 12.5h2.5M8.4 15l-1 1.7M11.6 15l1 1.7" /></>, help: <><circle cx="10" cy="10" r="7" /><path d="M8.2 8a1.9 1.9 0 1 1 2.5 1.8c-.6.2-.7.7-.7 1.2M10 13.8h.01" /></>, trophy: <><path d="M6 3.5h8v4.3a4 4 0 0 1-8 0z" /><path d="M6 5H3.8a2.2 2.2 0 0 0 2.3 2.4M14 5h2.2a2.2 2.2 0 0 1-2.3 2.4M10 11.8v2.7M7.2 16.5h5.6" /></>, user: <><circle cx="10" cy="7" r="3" /><path d="M4.5 16.5c.8-2.7 3-4.2 5.5-4.2s4.7 1.5 5.5 4.2" /></>, theme: <path d="M15.5 12.2A6.5 6.5 0 0 1 7.8 4.5a6.5 6.5 0 1 0 7.7 7.7Z" />, learn: <><path d="M4 5.2c2-.6 4-.4 6 .9 2-1.3 4-1.5 6-.9v9.6c-2-.6-4-.4-6 .9-2-1.3-4-1.5-6-.9z" /><path d="M10 6.1v9.6" /></>, effects: <><path d="M4 8h2.5l3-2.5v9L6.5 12H4z" /><path d="M12.5 7.5a3.5 3.5 0 0 1 0 5M14.8 5.2a6.8 6.8 0 0 1 0 9.6" /></>, data: <><path d="M10 3.5v8M7 8.5l3 3 3-3" /><path d="M4.5 13v2.5h11V13" /></>, back: <path d="M12 4.5 6.5 10l5.5 5.5" />, check: <path d="m4.5 10.5 3.5 3.6 7.5-8.2" /> }; return <svg viewBox="0 0 20 20" aria-hidden="true">{paths[name]}</svg>; }
function Header({ eyebrow, streakDays, xp, language, onBack, onOpenRanking }: { eyebrow?: string; streakDays?: number; xp?: number; language?: Language; onBack?: () => void; onOpenRanking?: () => void }) {
  const en = language === "en";
  const level = xp !== undefined ? levelForXp(xp) : null;
  const xpContent = level ? <><i className="xp-level" style={{ "--level-progress": level.progress } as React.CSSProperties}><b>{level.level}</b></i><b className="xp-amount">{xp} XP</b></> : null;
  const xpText = level ? (en ? `Level ${level.level}, ${xp} XP` : `레벨 ${level.level}, ${xp} XP`) : "";
  return (
    <header className="app-header">
      {onBack ? <button type="button" className="header-back" onClick={onBack} aria-label={en ? "Back to menu" : "메뉴로 돌아가기"}><Icon name="back" /></button> : <MemoriumMark className="brand-mark" label="" />}
      <div className="app-header-title"><MemoriumWordmark className="header-wordmark" /><h1>{eyebrow || (en ? "Element Study" : "원소 암기")}</h1></div>
      <div className="header-rewards">
        {level && (onOpenRanking
          ? <button type="button" className="xp-pill" onClick={onOpenRanking} aria-label={`${xpText}${en ? ". Open ranking" : ". 랭킹 열기"}`}>{xpContent}<i className="xp-chevron" aria-hidden="true">›</i></button>
          : <div className="xp-pill">{xpContent}</div>)}
        {streakDays !== undefined && <div className="streak"><i /><strong>{streakDays}</strong>{en ? " day" : "일 연속"}</div>}
        <LanguageSwitcher />
      </div>
    </header>
  );
}
function ElementCell({ element, onClick, learned, language }: { element: ElementData; onClick: (e: ElementData) => void; learned: boolean; language: Language }) { const name = language === "en" ? element.english : element.name; return <button aria-label={`${element.number} ${name}`} data-tour={element.number === 1 ? "table-cell" : undefined} className={`element-cell ${element.category} group-${element.group || "f"} ${learned ? "learned-cell" : ""}`} onClick={() => onClick(element)}><span className="atomic-no">{element.number}</span><strong>{element.symbol}</strong><span className="element-name">{name}</span></button>; }
function PeriodicTable({ onSelect, learned, language }: { onSelect: (e: ElementData) => void; learned: Set<number>; language: Language }) { const bySymbol = useMemo(() => new Map(elements.map((e) => [e.symbol, e])), []); return <div className="table-scroll"><div className="periodic-wrap"><div className="group-numbers">{Array.from({ length: 18 }, (_, i) => <span key={i}>{i + 1}</span>)}</div>{periodicRows.map((row, r) => <div className="period-row" key={r}>{row.map((symbol, i) => symbol ? <ElementCell key={symbol} element={bySymbol.get(symbol)!} learned={learned.has(bySymbol.get(symbol)!.number)} onClick={onSelect} language={language} /> : <span key={i} className="element-gap" />)}</div>)}<div className="series-row"><span className="series-label">{language === "en" ? "Lanthanides" : "란타넘족"}</span>{elements.slice(56, 71).map((e) => <ElementCell key={e.symbol} element={e} learned={learned.has(e.number)} onClick={onSelect} language={language} />)}</div><div className="series-row"><span className="series-label">{language === "en" ? "Actinides" : "악티늄족"}</span>{elements.slice(88, 103).map((e) => <ElementCell key={e.symbol} element={e} learned={learned.has(e.number)} onClick={onSelect} language={language} />)}</div></div></div>; }
function AccountCard({ language, session, profile, onLogin, onOpenAccount, hint }: { language: Language; session: Session | null; profile: Profile | null; onLogin: () => void; onOpenAccount?: () => void; hint?: string }) {
  const en = language === "en";
  if (session) return <button type="button" className="account-cta account-cta--member" onClick={onOpenAccount}><ProfileAvatar src={profile?.avatar_url} className="profile-avatar--sm" /><span className="account-cta-copy"><small>{en ? "Signed in" : "로그인됨"}</small><strong>{profile?.nickname || (en ? "Element Explorer" : "원소 탐험가")}{isAdminEmail(session.user.email) && <span className="admin-badge"><i aria-hidden="true">✓</i>{en ? "Admin" : "관리자"}</span>}</strong><em>{session.user.email ?? ""}</em></span><b aria-hidden="true">›</b></button>;
  return <section className="account-cta"><div className="account-cta-copy"><small>{en ? "MEMORIUM ACCOUNT" : "MEMORIUM 계정"}</small><strong>{en ? "Keep your progress on every device" : "로그인하고 학습 기록을 이어가세요"}</strong><em>{hint ?? (en ? "Your streak and wrong answers are saved to your account." : "연속 학습과 오답 기록을 계정에 저장해요.")}</em></div><button type="button" className="primary-button account-cta-button" onClick={onLogin}>{en ? "Sign in · Sign up" : "로그인 · 회원가입"}</button></section>;
}
function Home({ state, onNavigate, streak, language, guide, session, profile, onLogin }: { state: StudyState; onNavigate: (tab: Tab) => void; streak: number; language: Language; guide?: React.ReactNode; session: Session | null; profile: Profile | null; onLogin: () => void }) { const en = language === "en"; const learned = state.learned.length; const today = state.sessions.filter((s) => s.date === dateKey()).reduce((sum, s) => sum + s.learned, 0) + state.studyDays.filter((d) => d.date === dateKey()).reduce((sum, d) => sum + d.learned, 0); const goalDone = today >= state.settings.dailyGoal; const studiedToday = studiedOn(state, dateKey()); const exploreState = learned > 0 ? "completed" : "current"; const quizState = goalDone ? "completed" : studiedToday || learned > 0 ? "current" : "upcoming"; const reviewState = state.wrong.length && quizState === "completed" ? "current" : "upcoming"; const stepOne = en ? (exploreState === "completed" ? "Complete · Explore" : "Start here · Explore") : (exploreState === "completed" ? "완료 · 탐색" : "시작 · 탐색"); const stepTwo = en ? (quizState === "completed" ? "Complete · Learn" : quizState === "current" ? "In progress · Learn now" : "Next · Learn") : (quizState === "completed" ? "완료 · 학습" : quizState === "current" ? "진행 중 · 지금 학습" : "다음 · 학습"); const stepThree = en ? (reviewState === "current" ? "In progress · Review" : "Waiting · Review") : (reviewState === "current" ? "진행 중 · 복습" : "대기 · 복습"); return <><Header eyebrow={en ? "Element Study" : "원소 암기"} streakDays={streak} xp={state.xp} language={language} onOpenRanking={() => onNavigate("ranking")} /><main className="home-main">{guide}{!session && <AccountCard language={language} session={session} profile={profile} onLogin={onLogin} hint={en ? "Sign in to save your streak and wrong answers to your account." : "로그인하면 연속 학습과 오답 기록을 계정에 저장해요."} />}<HomeNotices language={language} onOpen={() => onNavigate("notices")} /><section className={`streak-panel ${goalDone ? "complete" : ""}`}><div className="streak-copy"><div><span>{en ? "Weekly learning streak" : "이번 주 연속 학습"}</span><strong>{en ? `${streak} day streak` : `${streak}일째 이어가는 중`}</strong></div><b>{goalDone ? (en ? "Completed today" : "오늘 완료") : (en ? "Learning today" : "오늘 학습 중")}</b></div><div className="week-row">{weekLabels.map((day, index) => { const d = new Date(); const offset = (d.getDay() + 6) % 7; const dayDate = new Date(d); dayDate.setDate(d.getDate() - offset + index); const done = studiedOn(state, dateKey(dayDate)); const days = en ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] : weekLabels; return <div key={day} className={done ? "done" : index === offset ? "today" : ""}><span>{done ? "✓" : ""}</span><small>{days[index]}</small></div>; })}</div></section><section className="progress-section" data-tour="home-progress"><div className="section-line"><div><h2>{en ? "Memory progress" : "암기 진행률"}<InfoTip label={en ? "About progress" : "진행률 안내"} text={en ? "Shows how many elements you learned, your daily goal, and your weekly streak." : "배운 원소 수와 오늘의 목표, 이번 주 연속 학습을 보여줘요."} /></h2><p>{en ? `${learned} elements learned so far` : `${learned}개의 원소를 익혔어요`}</p></div><strong className="count-change">{learned} <small>/ 118</small></strong></div><div className="progress-track"><span style={{ width: `${(learned / 118) * 100}%` }} /></div><div className={`daily-goal ${goalDone ? "achieved" : ""}`} data-tour="daily-goal"><span><b>{goalDone ? (en ? "Goal reached" : "목표 달성") : (en ? "Today’s goal" : "오늘의 목표")}</b><small>{en ? `Learn ${state.settings.dailyGoal} elements` : `원소 ${state.settings.dailyGoal}개 학습하기`}</small></span><strong>{Math.min(today, state.settings.dailyGoal)} / {state.settings.dailyGoal}</strong></div></section><section className="learning-path" data-tour="home-path"><div className="section-heading"><div><h2>{en ? "Today’s learning path" : "오늘의 학습 루트"}</h2><p>{en ? "Short sessions, lasting memory" : "짧게 나누어 오래 기억하세요"}</p></div><span>{en ? "3 steps" : "3단계"}</span></div><button className={`path-step ${exploreState}`} onClick={() => onNavigate("table")}><span className="path-node">1</span><span><small>{stepOne}</small><strong>{en ? "Explore the periodic table" : "주기율표 살펴보기"}</strong><em>{en ? `${learned} elements learned` : `${learned}개 학습 완료`}</em></span><b>{en ? "Open →" : "열기 →"}</b></button><button className={`path-step ${quizState}`} onClick={() => onNavigate("quiz")}><span className="path-node">2</span><span><small>{stepTwo}</small><strong>{en ? "Memorize elements" : "원소 외우기"}</strong><em>{en ? "Instant feedback · Hints" : "즉시 피드백 · 힌트 제공"}</em></span><b>{en ? "Start →" : "시작 →"}</b></button><button className={`path-step ${reviewState}`} onClick={() => onNavigate("review")}><span className="path-node">3</span><span><small>{stepThree}</small><strong>{en ? "Review weak elements" : "취약한 원소 다시 보기"}</strong><em>{en ? `${state.wrong.length} waiting` : `${state.wrong.length}개 대기 중`}</em></span><b>{state.wrong.length ? (en ? "Review →" : "복습 →") : (en ? "None" : "없음")}</b></button></section><button className="continue-button" onClick={() => onNavigate("quiz")}><span><small>{en ? "Quick study" : "빠른 학습"}</small><strong>{en ? "Ready to memorize today’s elements?" : "오늘의 원소를 바로 외워 볼까요?"}</strong></span><b>→</b></button></main></>; }
function HomeNotices({ language, onOpen }: { language: Language; onOpen: () => void }) {
  const en = language === "en";
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    loadNotices()
      .then((list) => { if (active) setNotices(list); })
      .catch(() => { /* 홈 공지는 불러오기에 실패하면 표시하지 않는다. */ })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  const shown = notices.slice(0, 2);
  return (
    <section className="home-notices" aria-label={en ? "Notices" : "공지사항"} data-tour="home-notices">
      <div className="section-line">
        <h2>{en ? "Notices" : "공지사항"}</h2>
        <button type="button" className="home-notices-more" onClick={onOpen}>{en ? "See all →" : "전체 보기 →"}</button>
      </div>
      {loading ? (
        <div className="home-notice-list" aria-hidden="true"><span className="home-notice home-notice-skeleton" /></div>
      ) : shown.length > 0 ? (
        <div className="home-notice-list">
          {shown.map((notice) => (
            <button type="button" key={notice.id} className={`home-notice ${notice.pinned ? "pinned" : ""}`} onClick={onOpen}>
              {notice.pinned && <span className="notice-pin-badge">{en ? "Pinned" : "고정"}</span>}
              <strong>{notice.title}</strong>
              <p>{notice.body}</p>
              {noticeDate(notice.createdAt, language) && <time dateTime={notice.createdAt}>{noticeDate(notice.createdAt, language)}</time>}
            </button>
          ))}
        </div>
      ) : (
        <button type="button" className="home-notice home-notice-empty" onClick={onOpen}>
          <span className="home-notice-empty-icon"><Icon name="notice" /></span>
          <span className="home-notice-empty-text"><strong>{en ? "No notices yet" : "아직 공지사항이 없어요"}</strong><small>{en ? "Updates and announcements will appear here." : "새 소식과 안내가 올라오면 여기에 바로 보여요."}</small></span>
        </button>
      )}
    </section>
  );
}
function MnemonicBoard({ onSelect, language }: { onSelect: (e: ElementData) => void; language: Language }) { const en = language === "en"; return <section className="mnemonic-board"><div className="mnemonic-board-head"><b>{en ? "Say each period in one breath" : "두음으로 한 번에 외우기"}</b><small>{en ? "First sounds of the Korean element names, period by period. Tap a group symbol to open it." : "원소 이름의 첫 글자만 이어 붙인 암기 문장이에요. 족별 기호를 누르면 상세 정보가 열려요."}</small></div><div className="mnemonic-block"><h3>{en ? "BY PERIOD" : "주기별"}</h3>{periodMnemonics.map((row) => <div className="mnemonic-line" key={row.period}><div className="mnemonic-text"><span>{en ? row.periodEn : row.period}</span><b>{row.ko}</b></div><p className="mnemonic-symbols">{row.symbols}</p></div>)}</div><div className="mnemonic-block"><h3>{en ? "BY GROUP" : "족별"}</h3>{groupMnemonics.map((row) => <div className="mnemonic-line" key={row.key}><div className="mnemonic-text"><span>{en ? row.labelEn : row.label}</span><b>{row.phrase}</b></div><div className="mnemonic-chips">{row.symbols.map((symbol) => { const element = elementBySymbol.get(symbol); if (!element) return null; return <button type="button" key={symbol} className={`mnemonic-chip ${element.category}`} aria-label={`${element.number} ${en ? element.english : element.name}`} onClick={() => onSelect(element)}>{symbol}</button>; })}</div></div>)}</div></section>; }
function TableScreen({ onSelect, learned, language, mnemonicsOpen, onOpenMnemonics }: { onSelect: (e: ElementData) => void; learned: Set<number>; language: Language; mnemonicsOpen: boolean; onOpenMnemonics: () => void }) { const en = language === "en"; return <><Header eyebrow={en ? "Periodic Table" : "주기율표"} /><main className="table-main"><div className="screen-intro"><p>{en ? "Use the group colors to learn each element’s place." : "분류 색상을 보며 원소의 위치를 익혀 보세요."}</p><span>{learned.size} / 118 {en ? "learned" : "학습"}</span></div><div className="table-scroll-hint">{en ? "← Swipe to explore all 18 groups →" : "← 좌우로 밀어서 18개 족을 모두 확인하세요 →"}</div><PeriodicTable onSelect={onSelect} learned={learned} language={language} /><RevealSection open={mnemonicsOpen} icon="bulb" title={en ? "Memory phrases" : "두음 암기법"} text={en ? "Link the first sounds of each period and group to memorize faster." : "주기와 족의 첫 글자를 이어 붙여 한 번에 외워 보세요."} actionLabel={en ? "Open" : "펼쳐보기"} onOpen={onOpenMnemonics} target="mnemonic-reveal"><MnemonicBoard onSelect={onSelect} language={language} /></RevealSection><div className="tip"><b>{en ? "Study tip" : "학습 팁"}</b><p>{en ? "Tap an element for details, then mark it learned when you remember it." : "원소를 눌러 상세 정보를 확인하고, 기억했으면 학습 완료로 표시해 보세요."}</p></div></main></>; }
function SearchScreen({ language, onSelect }: { language: Language; onSelect: (e: ElementData) => void }) { const en = language === "en"; const [query, setQuery] = useState(""); const q = normalize(query); const nameOf = (e: ElementData) => (en ? e.english : e.name); const categoryNames = useMemo(() => Object.values(en ? categoryLabelEn : categoryLabel), [en]); const pool = useMemo(() => [...categoryNames, ...(en ? ["Hydrogen", "Gold", "Iron", "Copper", "Neon", "Uranium"] : ["수소", "금", "철", "구리", "네온", "우라늄"])], [categoryNames, en]); const results = useMemo(() => { if (!q) return []; return elements.filter((e) => normalize(nameOf(e)).includes(q) || e.symbol.toLowerCase().includes(q) || String(e.number) === q || normalize(en ? categoryLabelEn[e.category] : categoryLabel[e.category]).includes(q)).slice(0, 30); }, [q, en]); const related = useMemo(() => { if (!q) return pool.slice(0, 6); const matched = pool.filter((word) => { const w = normalize(word); return w !== q && (w.includes(q) || q.includes(w) || w.startsWith(q.charAt(0))); }); return (matched.length ? matched : pool).slice(0, 6); }, [q, pool]); const chips = (words: string[]) => <div className="search-chips">{words.map((word) => <button type="button" key={word} className="search-chip" onClick={() => setQuery(word)}>{word}</button>)}</div>; return <><Header eyebrow={en ? "Search" : "검색"} /><main className="search-main"><label className="search-box" data-tour="search-box"><Icon name="search" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={en ? "Name, symbol or atomic number" : "이름, 기호, 원자번호로 검색"} aria-label={en ? "Search elements" : "원소 검색"} />{query && <button type="button" className="search-clear" onClick={() => setQuery("")} aria-label={en ? "Clear" : "지우기"}><Icon name="close" /></button>}</label>{!q ? <div className="search-hints"><div className="screen-intro"><p>{en ? "Find any of the 118 elements by name, symbol or number." : "118개 원소를 이름, 기호, 원자번호로 찾아보세요."}</p></div><b>{en ? "Popular searches" : "자주 찾는 검색어"}</b>{chips(pool.slice(0, 6))}</div> : results.length ? <><div className="search-count">{en ? `${results.length} results` : `${results.length}개 결과`}</div><div className="wrong-list">{results.map((e) => <button key={e.symbol} onClick={() => onSelect(e)}><span className={`symbol-chip ${e.category}`}>{e.symbol}</span><span><strong>{nameOf(e)}</strong><small>{en ? categoryLabelEn[e.category] : categoryLabel[e.category]} · {e.english}</small></span><b>#{e.number}</b><i>›</i></button>)}</div></> : <EmptyStateGuide language={language} icon="search" title={en ? "No results" : "검색 결과가 없어요"} text={en ? `Nothing matched “${query}”. Try one of these searches.` : `“${query}”에 해당하는 원소가 없어요. 이런 검색어는 어떠세요?`} steps={en ? ["Type part of the element name.", "You can also search by symbol or atomic number."] : ["이름의 일부만 입력해 보세요.", "기호나 원자번호로도 찾을 수 있어요."]}>{chips(related)}</EmptyStateGuide>}</main></>; }
function FlashcardScreen({ language, learned, settings, onMarkLearned, onBack, onFlip }: { language: Language; learned: Set<number>; settings: SettingsState; onMarkLearned: (element: ElementData, value: boolean) => void; onBack: () => void; onFlip: () => void }) { const en = language === "en"; const [index, setIndex] = useState(readCardIndex); const [flipped, setFlipped] = useState(false); const [tipTick, setTipTick] = useState(0); const [slide, setSlide] = useState<"" | "next" | "prev">(""); const touchStart = useRef<{ x: number; y: number } | null>(null); const lastSwipe = useRef(0); const element = elements[index]; const isLearned = learned.has(element.number); const move = (delta: number) => { setSlide(delta > 0 ? "next" : "prev"); setIndex((value) => { const next = (value + delta + elements.length) % elements.length; writeCardIndex(next); return next; }); setFlipped(false); };
  useEffect(() => { const onKey = (event: KeyboardEvent) => { if (event.key === "ArrowRight") { move(1); } else if (event.key === "ArrowLeft") { move(-1); } else if (event.key === " " && (event.target as HTMLElement | null)?.tagName !== "BUTTON") { event.preventDefault(); setFlipped((value) => !value); } }; window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey); }, []); const category = en ? categoryLabelEn[element.category] : categoryLabel[element.category]; const tip = memoryTipFor(element, language); const [tipToast, setTipToast] = useState(""); useEffect(() => { if (!flipped || !tip) { setTipToast(""); return; } setTipToast(tip); const timer = window.setTimeout(() => setTipToast(""), 4200); return () => window.clearTimeout(timer); }, [flipped, index, tip, tipTick]); return <><Header eyebrow={en ? "Element cards" : "원소 카드"} /><main className="flashcard-screen"><div className="flashcard-topline"><button className="quiz-exit" onClick={onBack}>{en ? "Back" : "뒤로"}</button><span>{index + 1} / {elements.length}</span><b>{Math.round(((index + 1) / elements.length) * 100)}%</b></div><div className="flashcard-progress"><i style={{ width: `${((index + 1) / elements.length) * 100}%` }} /></div><p className="flashcard-guide">{flipped ? (en ? "Tap again for the front · Swipe left or right" : "다시 누르면 앞면 · 좌우로 밀어 넘기기") : (en ? "Tap to flip · Swipe left or right" : "카드를 눌러 뒤집기 · 좌우로 밀어 넘기기")}</p><div className="flashcard-stage"><span className={`flashcard-peek prev ${elements[(index - 1 + elements.length) % elements.length].category}`} aria-hidden="true" /><span className={`flashcard-peek next ${elements[(index + 1) % elements.length].category}`} aria-hidden="true" /><button className={`flashcard ${element.category} ${flipped ? "is-flipped" : ""} ${slide ? `slide-${slide}` : ""}`} onAnimationEnd={() => setSlide("")} onClick={() => { if (Date.now() - lastSwipe.current < 400) return; if (!flipped) onFlip(); setFlipped((value) => !value); }} onTouchStart={(event) => { const touch = event.touches[0]; touchStart.current = { x: touch.clientX, y: touch.clientY }; }} onTouchEnd={(event) => { const start = touchStart.current; touchStart.current = null; if (!start) return; const touch = event.changedTouches[0]; const dx = touch.clientX - start.x; const dy = touch.clientY - start.y; if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) { lastSwipe.current = Date.now(); move(dx < 0 ? 1 : -1); } }} aria-label={en ? "Flip element card" : "원소 카드 뒤집기"}><span className="flashcard-inner"><span className="flashcard-face flashcard-front"><small>{en ? `Atomic number ${element.number}` : `원자번호 ${element.number}`}</small><strong>{element.symbol}</strong><b>{en ? element.english : element.name}</b><em>{element.atomicWeight} u</em><i>{en ? "Tap to reveal" : "탭하여 뒤집기"}</i></span><span className="flashcard-face flashcard-back"><small>{en ? "Element facts" : "원소 정보"}</small><strong>{en ? element.english : element.name}</strong><b>{element.symbol} · {element.number}</b><div className="flashcard-facts"><span><small>{en ? "Category" : "분류"}</small><b>{category}</b></span><span><small>{en ? "State" : "상온 상태"}</small><b>{en ? (element.state === "고체" ? "Solid" : element.state === "액체" ? "Liquid" : "Gas") : element.state}</b></span><span><small>{en ? "Period / group" : "주기 / 족"}</small><b>{element.period} / {element.group || "f"}</b></span><span><small>{en ? "Atomic weight" : "원자량"}</small><b>{element.atomicWeight} u</b></span></div><i>{en ? "Tap to return" : "탭하여 돌아가기"}</i></span></span></button></div>{tipToast && <div className="tip-toast" role="status"><b>Tip</b><span>{tipToast}</span></div>}<div className="flashcard-actions"><button className={`learned-toggle ${isLearned ? "done" : ""}`} onClick={() => onMarkLearned(element, !isLearned)}>{isLearned ? "✓ " : ""}{isLearned ? (en ? "Learned" : "학습 완료") : (en ? "I learned this" : "암기했어요")}</button></div>{flipped && tip && <div className="flashcard-tools"><button className="flashcard-tip-replay" onClick={() => setTipTick((value) => value + 1)}><Icon name="bulb" />{en ? "Show tip again" : "팁 다시 보기"}</button></div>}{isLearned && <div className="flashcard-note"><span>✦</span><p>{en ? "Great. Keep moving and connect the next element." : "잘했어요. 다음 원소까지 이어서 연결해 보세요."}</p></div>}</main></>; }

function QuizStart({ onStart, onFlashcards, settings, language }: { onStart: (mode: QuizMode, count: number, answerMode: AnswerMode, pool: ElementData[], difficulty?: Difficulty) => void; onFlashcards: () => void; settings: SettingsState; language: Language }) { const en = language === "en"; const [mode, setMode] = useState<QuizMode>(settings.defaultQuizMode); const [count, setCount] = useState(settings.quizCount); const [answerMode, setAnswerMode] = useState<AnswerMode>(settings.defaultAnswerMode); const [difficulty, setDifficulty] = useState<Difficulty>(settings.defaultDifficulty); return <><Header eyebrow={en ? "Today’s quiz" : "오늘의 퀴즈"} /><main className="quiz-home"><button className="flashcard-launch" data-tour="flashcard-launch" onClick={onFlashcards}><span className="flashcard-launch-icon">Aa</span><span><strong>{en ? "Study with element cards" : "원소 카드로 먼저 익히기"}</strong><small>{en ? "Flip, remember, and mark each element learned" : "카드를 뒤집고, 기억하고, 학습 완료로 표시해요"}</small></span><b>→</b></button><div className="mode-switch"><button className={mode === "learn" ? "active" : ""} onClick={() => setMode("learn")}><strong>{en ? "Memorize elements" : "원소 외우기"}</strong><span>{en ? "Get instant answers and hints" : "정답을 바로 확인하고 힌트로 익혀요"}</span></button><button className={mode === "test" ? "active" : ""} onClick={() => setMode("test")}><strong>{en ? "Mastery test" : "실력 테스트"}</strong><span>{en ? "Check your memory at the end" : "끝까지 풀고 암기 완성도를 확인해요"}</span></button></div>{mode === "learn" ? <section className="quiz-options"><div className="mode-kicker">LEARNING MODE</div><h2>{en ? "Remember one element at a time" : "한 문제씩 정확하게 기억하기"}<InfoTip label={en ? "About learning mode" : "학습 모드 안내"} text={en ? "Tap Hint for a small clue such as the atomic number or the symbol." : "힌트 버튼을 누르면 원자번호나 기호 같은 작은 단서를 줘요."} /></h2><p>{en ? "Connect symbols, names, and atomic numbers. Mistakes are added to review." : "기호, 이름, 원자번호를 번갈아 연결해요. 틀린 원소는 자동으로 복습 목록에 들어갑니다."}</p><div className="segmented"><button className={answerMode === "choice" ? "active" : ""} onClick={() => setAnswerMode("choice")}>{en ? "Multiple choice" : "객관식"}</button><button className={answerMode === "input" ? "active" : ""} onClick={() => setAnswerMode("input")}>{en ? "Type answer" : "직접 입력"}</button></div></section> : <section className="quiz-options"><div className="mode-kicker amber">MASTERY TEST</div><h2>{en ? "Check your memory" : "내 암기 실력을 확인해요"}</h2><p>{en ? "Answers stay hidden until the end. You’ll see weak elements in your results." : "테스트 중에는 정답 여부를 알려주지 않아요. 끝난 뒤 취약한 원소와 결과를 보여 드립니다."}</p><div className="count-grid">{[10, 20, 30, 118].map((n) => <button key={n} className={count === n ? "active" : ""} onClick={() => setCount(n)}><strong>{n === 118 ? (en ? "All" : "전체") : n}</strong><span>{n === 118 ? (en ? "118 elements" : "118개 원소") : (en ? "questions" : "문제")}</span></button>)}</div><div className="difficulty-grid"><span>{en ? "Difficulty" : "난이도"}</span><div>{(["easy", "normal", "hard"] as Difficulty[]).map((level) => <button key={level} className={difficulty === level ? "active" : ""} onClick={() => setDifficulty(level)}>{level === "easy" ? (en ? "Easy" : "쉬움") : level === "normal" ? (en ? "Normal" : "보통") : (en ? "Hard" : "어려움")}</button>)}</div></div><div className="test-answer-type"><span>{en ? "Answer type" : "답변 방식"}</span><div className="segmented"><button className={answerMode === "choice" ? "active" : ""} onClick={() => setAnswerMode("choice")}>{en ? "Multiple choice" : "객관식"}</button><button className={answerMode === "input" ? "active" : ""} onClick={() => setAnswerMode("input")}>{en ? "Type answer" : "주관식"}</button></div></div></section>}{mode === "learn" ? <button className="primary-button quiz-start-cta" onClick={() => onStart("learn", count, answerMode, elements)}>{en ? "Start learning" : "학습 시작하기"} <span>→</span></button> : <button className="primary-button amber-button quiz-start-cta" onClick={() => onStart("test", count, answerMode, elements, difficulty)}>{en ? "Start test" : "테스트 시작하기"} <span>→</span></button>}</main></>; }
function Quiz({ pool, mode, count, answerMode, difficulty = "normal", settings, language, onAnswer, onComplete, onBack, sessionId, review = false }: { pool: ElementData[]; mode: QuizMode; count: number; answerMode: AnswerMode; difficulty?: Difficulty; settings: SettingsState; language: Language; onAnswer: (element: ElementData, correct: boolean, mode: QuizMode, answer: string, kind: QuestionKind, sessionId: string, review?: boolean) => void; onComplete: (result: QuizResultData, sessionId: string, review?: boolean) => void; onBack: () => void; sessionId: string; review?: boolean }) {
  const en = language === "en";
  const questionCount = Math.min(count, pool.length);
  const [targets, setTargets] = useState<ElementData[]>(() => shuffle(pool).slice(0, questionCount));
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [hint, setHint] = useState(false);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [mistakes, setMistakes] = useState<number[]>([]);
  const [done, setDone] = useState(false);
  const item = targets[step];
  const kind = mode === "test"
    ? difficulty === "easy" ? "symbolToName" : difficulty === "hard" ? "numberToName" : (item ? questionKinds[(item.number + step) % questionKinds.length] : questionKinds[0])
    : settings.questionKind === "mixed" ? (item ? questionKinds[(item.number + step) % questionKinds.length] : questionKinds[0]) : settings.questionKind;
  const question = useMemo(() => (item ? makeQuestion(item, kind, language) : null), [item, kind, language]);
  const submitted = selected !== null;
  const typedMode = answerMode === "input";
  const isCorrect = !!question && submitted && normalize(selected ?? "") === normalize(question.answer);
  const canCheck = typedMode ? typed.trim().length > 0 : picked !== null;

  const restart = () => {
    setTargets(shuffle(pool).slice(0, questionCount));
    setStep(0);
    setPicked(null);
    setSelected(null);
    setTyped("");
    setHint(false);
    setScore(0);
    setCombo(0);
    setBestCombo(0);
    setMistakes([]);
    setDone(false);
  };
  useEffect(() => { restart(); }, [pool, questionCount]);

  if (!item || !question) return <><Header eyebrow={en ? (review ? "Review quiz" : "Element quiz") : (review ? "복습 퀴즈" : "원소 퀴즈")} /><main className="empty-state"><h2>{review ? (en ? "Nothing to review today" : "오늘 복습할 원소가 없어요") : (en ? "Nothing to review" : "복습할 원소가 없어요")}</h2><p>{review ? (en ? "All of today’s review targets are done." : "오늘 복습 목표를 모두 마쳤어요.") : (en ? "Explore the table or start a regular study session." : "주기율표에서 원소를 살펴보거나 일반 학습을 시작해 보세요.")}</p><button className="primary-button" onClick={onBack}>{review ? (en ? "Back to review" : "복습 홈으로 이동") : (en ? "Back to quiz menu" : "퀴즈 메뉴로 이동")}</button></main></>;

  if (done) return <QuizResult language={language} review={review} result={{ score, total: questionCount, mode, mistakes, xp: review ? 0 : score * (mode === "test" ? 15 : 10), bestCombo }} onRestart={restart} onBack={onBack} />;

  const submit = (answer: string) => {
    if (submitted || !answer.trim()) return;
    const correct = normalize(answer) === normalize(question.answer);
    setSelected(answer);
    onAnswer(item, correct, mode, answer, question.kind, sessionId, review);
    if (mode === "learn") playTone(settings.sound, correct);
    if (correct) {
      const nextCombo = combo + 1;
      setScore((value) => value + 1);
      setCombo(nextCombo);
      setBestCombo((value) => Math.max(value, nextCombo));
    } else {
      setMistakes((value) => [...value, item.number]);
      setCombo(0);
    }
  };
  const next = () => {
    if (!submitted) return;
    if (step === questionCount - 1) {
      onComplete({ score, total: questionCount, mode, mistakes: [...new Set(mistakes)], xp: review ? 0 : score * (mode === "test" ? 15 : 10) }, sessionId, review);
      setDone(true);
      return;
    }
    setStep((value) => value + 1);
    setPicked(null);
    setSelected(null);
    setTyped("");
    setHint(false);
  };
  const check = () => submit(typedMode ? typed : picked ?? "");

  return (
    <>
      <Header eyebrow={review ? (en ? "Review quiz" : "복습 퀴즈") : mode === "learn" ? (en ? "Memorize elements" : "원소 외우기") : (en ? "Mastery test" : "실력 테스트")} />
      <main className={`quiz-main ${mode === "test" ? "test-mode" : "learn-mode"}`}>
        <div className="quiz-hud">
          <button className="quiz-exit" onClick={onBack} aria-label={en ? "Leave quiz" : "퀴즈 나가기"}><Icon name="close" /></button>
          <div className="quiz-progress" role="progressbar" aria-valuemin={0} aria-valuemax={questionCount} aria-valuenow={step + (submitted ? 1 : 0)} aria-label={en ? "Quiz progress" : "퀴즈 진행률"}><i style={{ width: `${((step + (submitted ? 1 : 0)) / questionCount) * 100}%` }} /></div>
          <span className="quiz-hud-score"><b>{step + 1}</b>/{questionCount}</span>
        </div>
        {combo > 1 && <div className="combo-chip" aria-live="polite">★ {en ? `${combo} in a row` : `${combo} 연속 정답`}</div>}
        <section className="question" key={`${step}-${item.number}`}>
          <div className="question-meta">
            <span>{en ? kindLabelsEn[question.kind] : kindLabels[question.kind]}</span>
            {settings.hints && <button className={hint ? "used" : ""} onClick={() => setHint(true)} disabled={hint}>{en ? "Hint" : "힌트"}</button>}
          </div>
          <p className="question-prompt">{question.prompt}</p>
          <h2 className="question-title">{question.title}</h2>
          {hint && <div className="hint-box">{en ? "Hint · " : "힌트 · "}{question.kind === "symbolToName" ? (en ? `Atomic number ${item.number}.` : `원자번호 ${item.number}번이에요.`) : question.kind === "nameToSymbol" ? (en ? `English name: ${item.english}.` : `영어 이름은 ${item.english}이에요.`) : (en ? `Symbol: ${item.symbol}.` : `기호는 ${item.symbol}이에요.`)}</div>}
          {typedMode ? (
            <div className="input-answer">
              <input
                autoFocus
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); check(); } }}
                placeholder={en ? "Type your answer" : "정답을 입력하세요"}
                disabled={submitted}
                aria-label={en ? "Your answer" : "정답 입력"}
              />
            </div>
          ) : (
            <div className="answers">
              {question.choices.map((choice, index) => {
                const state = submitted
                  ? choice === question.answer ? "answer-correct" : selected === choice ? "answer-wrong" : "answer-muted"
                  : picked === choice ? "answer-picked" : "";
                return (
                  <button key={choice} type="button" disabled={submitted} onClick={() => setPicked(choice)} className={state} aria-pressed={picked === choice}>
                    <span className="answer-key" aria-hidden="true">{String.fromCharCode(65 + index)}</span>
                    <span className="answer-text">{choice}</span>
                    <i aria-hidden="true">{state === "answer-correct" ? "✓" : state === "answer-wrong" ? "✕" : ""}</i>
                  </button>
                );
              })}
            </div>
          )}
        </section>
        <div className={`quiz-dock ${submitted ? "is-answered" : ""}`}>
          {submitted && mode === "learn" && (
            <div className={`answer-feedback visible ${isCorrect ? "success" : "error"}`} aria-live="polite">
              <strong><b className="feedback-icon" aria-hidden="true">{isCorrect ? "✓" : "✕"}</b>{isCorrect ? (en ? "Correct!" : "정답!") : (en ? "Not quite" : "조금 아쉬워요")}</strong>
              <span>{isCorrect ? question.explanation : (en ? `Answer: ${question.answer} · ${question.explanation}` : `정답은 ${question.answer} · ${question.explanation}`)}</span>
            </div>
          )}
          {submitted && mode === "test" && <div className="test-note">{en ? "Answer saved. Results appear after the last question." : "답변을 저장했어요. 결과는 마지막 문제 뒤에 공개됩니다."}</div>}
          <button className="quiz-cta" disabled={!submitted && !canCheck} onClick={submitted ? next : check}>
            {submitted ? (step === questionCount - 1 ? (en ? "See results" : "결과 보기") : (en ? "Continue" : "계속")) : (en ? "Check" : "확인")}
          </button>
        </div>
      </main>
    </>
  );
}
function QuizResult({ result, onRestart, onBack, language, review = false }: { result: QuizResultData; onRestart: () => void; onBack: () => void; language: Language; review?: boolean }) {
  const en = language === "en";
  const accuracy = Math.round((result.score / result.total) * 100);
  const weak = result.mistakes.map((n) => elements[n - 1]).filter(Boolean);
  const stars = accuracy >= 90 ? 3 : accuracy >= 60 ? 2 : accuracy > 0 ? 1 : 0;
  return (
    <>
      <Header eyebrow={review ? (en ? "Review results" : "복습 결과") : en ? (result.mode === "test" ? "Test results" : "Study results") : (result.mode === "test" ? "테스트 결과" : "학습 결과")} />
      <main className="result-main">
        <div className="result-stars" aria-hidden="true">{[0, 1, 2].map((index) => <span key={index} className={index < stars ? "on" : ""}>★</span>)}</div>
        <div className="result-hero">
          <span>{accuracy >= 80 ? (en ? "Great work" : "아주 좋아요") : accuracy >= 50 ? (en ? "Good effort" : "잘 하고 있어요") : (en ? "Keep going" : "한 번 더 해 봐요")}</span>
          <strong>{accuracy}<small>%</small></strong>
          <p>{review ? (en ? "Today’s review is saved." : "오늘의 복습 기록을 저장했어요.") : result.mode === "test" ? (en ? "You finished the test without seeing the answers." : "정답을 보지 않고 테스트를 끝냈어요.") : (en ? "The elements you learned are saved." : "배운 원소가 학습 기록에 저장됐어요.")}</p>
          {!review && <b className="result-xp">+{result.xp} XP</b>}
          {result.bestCombo && result.bestCombo > 1 ? <em className="result-combo">★ {en ? `Best streak ${result.bestCombo}` : `최고 ${result.bestCombo} 연속 정답`}</em> : null}
        </div>
        <div className="result-rows">
          <div><span>{en ? "Correct" : "맞힌 문제"}</span><strong className="correct">{result.score}</strong></div>
          <div><span>{en ? "Incorrect" : "틀린 문제"}</span><strong className="incorrect">{result.total - result.score}</strong></div>
          <div><span>{en ? "Answered" : "푼 문제"}</span><strong>{result.total}</strong></div>
        </div>
        {weak.length > 0 && (
          <section className="weak-section">
            <div><h2>{en ? "Review these elements" : "다시 볼 원소"}</h2><span>{weak.length}{en ? " elements" : "개"}</span></div>
            <div className="weak-chips">{weak.slice(0, 8).map((element) => <span key={element.number} className={element.category}>{element.symbol}<small>{en ? element.english : element.name}</small></span>)}</div>
          </section>
        )}
        {weak.length === 0 && <div className="perfect-banner">✓ {en ? "Every element was right." : "이번 세트의 모든 원소를 맞혔어요."}</div>}
        <button className="primary-button" onClick={onRestart}>{review ? (en ? "Try today’s list again" : "오늘 목록 다시 풀기") : (en ? "Try again" : "같은 길이로 다시 풀기")}</button>
        <button className="secondary-button" onClick={onBack}>{review ? (en ? "Back to review" : "복습 홈으로 돌아가기") : (en ? "Back to quiz" : "퀴즈 메뉴로 돌아가기")}</button>
      </main>
    </>
  );
}
function WrongAnswers({ wrong, onSelect, onQuiz, onStartQuiz, language, onBack }: { wrong: ElementData[]; onSelect: (e: ElementData) => void; onQuiz: () => void; onStartQuiz: () => void; language: Language; onBack: () => void }) { const en = language === "en"; return <><Header eyebrow={en ? "Review" : "취약 원소 복습"} language={language} onBack={onBack} /><main className="wrong-main"><div className="screen-intro"><p>{en ? "Start with the elements you miss most." : "자주 틀리는 원소부터 다시 익혀요."}</p><span>{wrong.length}{en ? " elements" : "개"}</span></div>{wrong.length ? <><div className="wrong-list">{wrong.map((e) => <button key={e.symbol} onClick={() => onSelect(e)}><span className={`symbol-chip ${e.category}`}>{e.symbol}</span><span><strong>{en ? e.english : e.name}</strong><small>{en ? categoryLabelEn[e.category] : categoryLabel[e.category]} · {e.english}</small></span><b>#{e.number}</b><i>›</i></button>)}</div><button className="primary-button" style={{ marginTop: 18 }} onClick={onQuiz}>{en ? "Practice weak elements →" : "취약 원소만 다시 풀기 →"}</button></> : <EmptyStateGuide language={language} icon="target" title={en ? "No weak elements yet" : "아직 취약 원소가 없어요"} text={en ? "Elements you miss in quizzes appear here automatically." : "퀴즈에서 틀린 원소가 여기에 자동으로 모여요."} steps={en ? ["Take a quiz and answer a few questions.", "Missed elements are added to this list.", "Practice only your weak elements."] : ["퀴즈를 한 세트 풀어 보세요.", "틀린 원소가 이 목록에 자동으로 쌓여요.", "취약 원소만 골라 다시 풀어 보세요."]} actionLabel={en ? "Start a quiz" : "퀴즈 풀러 가기"} onAction={onStartQuiz} />}<div className="tip"><b>{en ? "Memory strategy" : "기억 전략"}</b><p>{en ? "Say the symbol and atomic number aloud together to build a stronger connection." : "틀린 원소의 기호와 원자번호를 소리 내어 함께 말하면 연결해서 기억하기 좋아요."}</p></div></main></>; }
function Stats({ state, language, onBack }: { state: StudyState; language: Language; onBack: () => void }) { const en = language === "en"; const accuracy = state.totalAnswers ? Math.round((state.correctAnswers / state.totalAnswers) * 100) : 0; const recent = state.sessions.slice(-5).reverse(); const recentDays = (days: { date: string; learned: number }[]) => days.filter((day) => { const diff = Math.floor((Date.now() - new Date(`${day.date}T00:00:00`).getTime()) / 86400000); return diff >= 0 && diff < 7; }).reduce((sum, day) => sum + day.learned, 0); const weekTotal = state.sessions.filter((session) => { const diff = Math.floor((Date.now() - new Date(`${session.date}T00:00:00`).getTime()) / 86400000); return diff >= 0 && diff < 7; }).reduce((sum, session) => sum + session.learned, 0) + recentDays(state.studyDays); const achievements = en ? achievementLabelsEn : achievementLabels; return <><Header eyebrow={en ? "Study stats" : "학습 통계"} xp={state.xp} language={language} onBack={onBack} /><main className="stats-main"><section className="stats-summary"><p>{en ? "Current mastery" : "현재 암기 완성도"}<InfoTip label={en ? "About mastery" : "완성도 안내"} text={en ? "Shows the elements you marked as learned and your overall accuracy." : "학습 완료로 표시한 원소 수와 전체 정답률을 보여줘요."} /></p><div><strong>{state.learned.length}<small> / 118 {en ? "elements" : "원소"}</small></strong><span>{accuracy}% {en ? "overall accuracy" : "누적 정답률"}</span></div><div className="progress-track"><span style={{ width: `${(state.learned.length / 118) * 100}%` }} /></div></section><div className="stat-lines"><div><span>{en ? "Last 7 days" : "최근 7일 학습"}</span><strong>{weekTotal}<small>{en ? " elements" : "개"}</small></strong></div><div><span>{en ? "Quizzes completed" : "퀴즈 풀이 수"}</span><strong>{state.quizAttempts}<small>{en ? "" : "회"}</small></strong></div><div><span>{en ? "Correct / incorrect" : "정답 / 오답"}</span><strong>{state.correctAnswers}<small> / {state.totalAnswers - state.correctAnswers}</small></strong></div></div><section className="achievement-section"><div className="section-line"><div><h2>{en ? "Achievements" : "업적"}</h2><p>{en ? "Unlock badges as you learn." : "학습할수록 새로운 배지를 열어요."}</p></div><strong>{state.achievements.length} / {Object.keys(achievements).length}</strong></div><div className="achievement-grid">{Object.entries(achievements).map(([id, label]) => <div key={id} className={state.achievements.includes(id) ? "unlocked" : ""}><b>{state.achievements.includes(id) ? "✓" : "·"}</b><span>{label}</span></div>)}</div></section><div className="recent"><h2>{en ? "Recent study" : "최근 학습"}</h2>{recent.length ? recent.map((session, i) => <div key={`${session.date}-${i}`}><span>{session.date === dateKey() ? (en ? "Today" : "오늘") : session.date.slice(5)}</span><p><b>{session.mode === "test" ? (en ? "Mastery test" : "실력 테스트") : (en ? "Element study" : "원소 외우기")}</b><small>{session.score} / {session.total} {en ? "correct" : "정답"} · +{session.xp || 0} XP</small></p></div>) : <p className="muted-copy">{en ? "Complete a quiz to see recent study here." : "퀴즈를 완료하면 최근 학습 기록이 표시돼요."}</p>}</div></main></>; }
function Toggle({ checked, onChange }: { checked: boolean; onChange: () => void }) { return <button className={`toggle ${checked ? "on" : ""}`} role="switch" aria-checked={checked} onClick={onChange}><span /></button>; }
function AdminPanel({ language }: { language: Language }) {
  const en = language === "en";
  const [inquiries, setInquiries] = useState<AdminInquiry[]>([]);
  const [members, setMembers] = useState<AdminMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [listError, setListError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [replyId, setReplyId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyReplyAddress = async (id: string, address: string) => {
    try {
      await navigator.clipboard.writeText(address);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((current) => (current === id ? null : current)), 1600);
    } catch {
      // 클립보드를 쓸 수 없으면 주소를 화면에 그대로 보여 준다.
    }
  };
  const load = async () => {
    setLoading(true);
    setError("");
    setListError("");
    try {
      const [nextInquiries, nextMembers] = await Promise.all([loadAllInquiries(), loadAdminMembers()]);
      setInquiries(nextInquiries);
      setMembers(nextMembers);
    } catch {
      setError(en ? "Could not load admin tools. Run the new SQL migration first, then try again." : "관리자 도구를 불러오지 못했어요. 새 SQL 마이그레이션을 먼저 실행한 뒤 다시 시도해 주세요.");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { void load(); }, []);
  const removeInquiry = async (id: string) => {
    setBusyId(id);
    setListError("");
    try {
      await deleteInquiry(id);
      setInquiries((current) => current.filter((item) => item.id !== id));
      setConfirmId(null);
    } catch {
      setListError(en ? "Could not delete the inquiry. Please try again." : "문의를 삭제하지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusyId(null);
    }
  };
  const togglePublic = async (member: AdminMember) => {
    const next = !member.publicLeaderboard;
    setBusyId(member.id);
    setListError("");
    try {
      await setMemberPublic(member.id, next);
      setMembers((current) => current.map((item) => (item.id === member.id ? { ...item, publicLeaderboard: next } : item)));
    } catch {
      setListError(en ? "Could not change the leaderboard setting. Please try again." : "랭킹 공개 설정을 바꾸지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusyId(null);
    }
  };
  if (loading) {
    return <section className="settings-group"><h2>{en ? "Admin tools" : "관리자 도구"}</h2><p className="settings-hint">{en ? "Loading…" : "불러오는 중…"}</p></section>;
  }
  return (
    <section className="settings-group admin-group">
      <h2>{en ? "Admin tools" : "관리자 도구"}</h2>
      {error ? (
        <div className="notice-state" role="alert">
          <p>{error}</p>
          <button type="button" className="notice-secondary-button" onClick={() => void load()}>{en ? "Try again" : "다시 시도"}</button>
        </div>
      ) : (
        <>
          <div className="admin-stats">
            <span><strong>{members.length}</strong><small>{en ? "Members" : "회원"}</small></span>
            <span><strong>{inquiries.length}</strong><small>{en ? "Inquiries" : "받은 문의"}</small></span>
          </div>
          {listError && <p className="auth-message error" role="alert">{listError}</p>}
          <h3 className="admin-subtitle">{en ? "Inquiry inbox" : "받은 문의"}</h3>
          {inquiries.length === 0 ? (
            <p className="settings-hint">{en ? "No inquiries yet." : "받은 문의가 아직 없어요."}</p>
          ) : (
            <div className="inquiry-list">
              {inquiries.map((item) => {
                const replyTo = item.contactEmail || item.accountEmail || "";
                return (
                  <article key={item.id} className="inquiry-card">
                    <div className="inquiry-card-head">
                      <span className={item.kind === "bug" ? "inquiry-kind bug" : "inquiry-kind"}>{item.kind === "bug" ? (en ? "Bug report" : "버그 제보") : (en ? "Other inquiry" : "기타 문의")}</span>
                      <time dateTime={item.createdAt}>{noticeDate(item.createdAt, language)}</time>
                    </div>
                    <h3>{item.title}</h3>
                    <p>{item.body}</p>
                    <p className="admin-inquiry-meta">{en ? "From: " : "보낸 사람: "}{replyTo || (en ? "Guest" : "비로그인")}{item.contactEmail && item.accountEmail && item.contactEmail !== item.accountEmail ? ` · ${en ? "Account: " : "계정: "}${item.accountEmail}` : ""}</p>
                    <div className="notice-card-actions">
                      {replyTo && <button type="button" onClick={() => { setReplyId(replyId === item.id ? null : item.id); setReplyText(""); }}>{replyId === item.id ? (en ? "Close reply" : "답장 닫기") : (en ? "Reply" : "답장")}</button>}
                      {confirmId === item.id ? (
                        <>
                          <button type="button" onClick={() => setConfirmId(null)} disabled={busyId === item.id}>{en ? "Cancel" : "취소"}</button>
                          <button type="button" className="danger" onClick={() => void removeInquiry(item.id)} disabled={busyId === item.id}>{busyId === item.id ? (en ? "Deleting…" : "삭제 중…") : (en ? "Delete" : "삭제")}</button>
                        </>
                      ) : (
                        <button type="button" className="danger" onClick={() => setConfirmId(item.id)}>{en ? "Delete" : "삭제"}</button>
                      )}
                    </div>
                    {replyTo && replyId === item.id && (() => {
                      const subject = `[MEMORIUM] ${item.title}`;
                      const mailto = `mailto:${replyTo}?subject=${encodeURIComponent(subject)}${replyText.trim() ? `&body=${encodeURIComponent(replyText.trim())}` : ""}`;
                      const gmail = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(replyTo)}&su=${encodeURIComponent(subject)}${replyText.trim() ? `&body=${encodeURIComponent(replyText.trim())}` : ""}`;
                      return (
                        <div className="admin-reply-box">
                          <p className="admin-inquiry-meta">{en ? "To: " : "받는 사람: "}{replyTo}</p>
                          <textarea rows={3} value={replyText} onChange={(event) => setReplyText(event.target.value)} placeholder={en ? "Write your reply. It opens in Gmail or your mail app with this text." : "답장 내용을 적으면 Gmail이나 메일 앱에서 이 내용으로 열려요."} aria-label={en ? "Reply text" : "답장 내용"} />
                          <div className="notice-card-actions">
                            <a href={gmail} target="_blank" rel="noopener noreferrer">{en ? "Open in Gmail" : "Gmail로 답장"}</a>
                            <a href={mailto}>{en ? "Open in mail app" : "메일 앱으로 답장"}</a>
                            <button type="button" onClick={() => void copyReplyAddress(item.id, replyTo)}>{copiedId === item.id ? (en ? "Address copied" : "주소 복사됨") : (en ? "Copy address" : "주소 복사")}</button>
                          </div>
                        </div>
                      );
                    })()}
                  </article>
                );
              })}
            </div>
          )}
          <h3 className="admin-subtitle">{en ? "Members" : "회원 관리"}</h3>
          {members.length === 0 ? (
            <p className="settings-hint">{en ? "No members yet." : "회원이 아직 없어요."}</p>
          ) : (
            <div className="admin-members">
              {members.map((member) => (
                <div key={member.id} className="admin-member">
                  <ProfileAvatar src={member.avatarUrl} className="profile-avatar--sm" />
                  <span className="admin-member-copy"><strong>{member.nickname}</strong><small>{en ? `${member.learned} learned · ${member.xp.toLocaleString()} XP` : `${member.learned}개 암기 · ${member.xp.toLocaleString()} XP`}</small></span>
                  <button type="button" className={`admin-visibility ${member.publicLeaderboard ? "public" : ""}`} onClick={() => void togglePublic(member)} disabled={busyId === member.id} aria-pressed={member.publicLeaderboard}>{member.publicLeaderboard ? (en ? "Ranking on" : "랭킹 공개") : (en ? "Ranking off" : "랭킹 숨김")}</button>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}

function Settings({ syncError, settings, state, onSettings, onReset, session, profile, authLoading, onProfile, onBack, onSignOut, onDeleteAccount, onLogin, onStartTour, onImport, page, notifyPermission, onRequestNotify }: { syncError?: string; settings: SettingsState; state: StudyState; onSettings: (next: Partial<SettingsState>) => void; onReset: () => void; session: Session | null; profile: Profile | null; authLoading: boolean; onProfile: (profile: Profile | null) => void; onBack: () => void; onSignOut: () => void; onDeleteAccount: () => void; onLogin: () => void; onStartTour: () => void; onImport: (data: Record<string, unknown>) => boolean; page?: SettingsSection | null; notifyPermission?: NotificationPermission | "unsupported"; onRequestNotify?: () => Promise<boolean> }) {
  const en = settings.language === "en";
  const admin = isAdminEmail(session?.user?.email);
  const [editingProfile, setEditingProfile] = useState(false);
  const [nicknameDraft, setNicknameDraft] = useState(profile?.nickname ?? "");
  const [avatarDraft, setAvatarDraft] = useState<string | null>(profile?.avatar_url ?? null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState("");
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileNotice, setProfileNotice] = useState("");
  const profileEditRef = useRef<HTMLFormElement | null>(null);
  useEffect(() => { if (editingProfile) profileEditRef.current?.scrollIntoView({ block: "nearest" }); }, [editingProfile]);
  const openProfileEditor = () => { setNicknameDraft(profile?.nickname ?? ""); setAvatarDraft(profile?.avatar_url ?? null); setAvatarError(""); setProfileError(""); setProfileNotice(""); setEditingProfile(true); };
  const closeProfileEditor = () => { setEditingProfile(false); setProfileError(""); setAvatarError(""); };
  const pickAvatar = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setAvatarBusy(true); setAvatarError("");
    try { setAvatarDraft(await fileToAvatarDataUrl(file)); }
    catch (error) {
      const code = error instanceof Error ? error.message : "";
      setAvatarError(code === "avatar-too-large" ? (en ? "Choose a photo under 5 MB." : "5MB 이하의 사진을 골라 주세요.") : code === "avatar-not-image" ? (en ? "Choose an image file." : "이미지 파일을 골라 주세요.") : (en ? "Could not read this photo. Try another image." : "사진을 읽지 못했어요. 다른 사진을 골라 주세요."));
    }
    finally { setAvatarBusy(false); }
  };
  const saveProfile = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!session) return;
    const clean = nicknameDraft.trim();
    if (!clean || clean.length > 50) { setProfileError(en ? "Choose a nickname between 1 and 50 characters." : "닉네임은 1~50자로 입력해 주세요."); return; }
    setProfileBusy(true); setProfileError(""); setProfileNotice("");
    try { const saved = await updateProfile(session.user.id, clean, avatarDraft); onProfile(saved); setEditingProfile(false); setProfileNotice(en ? "Your profile was updated." : "프로필이 저장됐어요."); }
    catch (error) { setProfileError(getAuthErrorMessage(error, settings.language)); }
    finally { setProfileBusy(false); }
  };
  const [dataMessage, setDataMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [licensesOpen, setLicensesOpen] = useState(false);
  const [exportSheet, setExportSheet] = useState<{ json: string; fileName: string } | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const dataSummary = readStudyBackup(state)?.summary ?? { learned: state.learned.length, sessions: state.sessions.length, quizAttempts: state.quizAttempts, xp: state.xp };
  const startExport = () => {
    setExportSheet({ json: JSON.stringify(state, null, 2), fileName: `periodic-table-study-${dateKey()}.json` });
    setDataMessage({ tone: "success", text: en ? "Study data exported." : "학습 데이터를 내보냈어요." });
  };
  const finishImport = () => {
    setImportOpen(false);
    setDataMessage({ tone: "success", text: en ? "Study data imported." : "학습 데이터를 불러왔어요." });
  };
  const active: SettingsSection = page ?? "profile";
  const titles: Record<SettingsSection, string> = {
    profile: en ? "Account & profile" : "계정 및 프로필",
    appearance: en ? "Display" : "화면 설정",
    learning: en ? "Learning" : "학습 설정",
    notifications: en ? "Notifications" : "알림 설정",
    effects: en ? "Effects & accessibility" : "효과 및 접근성",
    help: en ? "Help" : "도움말",
    data: en ? "Data management" : "데이터 관리",
    admin: en ? "Admin tools" : "관리자 도구",
  };
  const enableReminder = async (key: "dailyReminder" | "reviewReminder", value: boolean) => {
    if (value && onRequestNotify) { const ok = await onRequestNotify(); if (!ok) return; }
    onSettings({ [key]: value });
  };
  const permissionText = notifyPermission === "unsupported"
    ? (en ? "This browser does not support notifications." : "이 브라우저는 알림을 지원하지 않아요.")
    : notifyPermission === "denied"
      ? (en ? "Notifications are blocked in your browser settings." : "브라우저 설정에서 알림이 차단되어 있어요.")
      : notifyPermission === "granted"
        ? (en ? "Browser notifications are allowed. Reminders work while the app is open." : "브라우저 알림이 허용되어 있어요. 앱이 열려 있을 때 설정한 시간에 알려 드려요.")
        : (en ? "Turning on a reminder asks for browser notification permission. Reminders work while the app is open." : "알림을 켜면 브라우저 알림 권한을 요청해요. 앱이 열려 있을 때 설정한 시간에 알려 드려요.");
  return <><Header eyebrow={titles[active]} language={settings.language} onBack={onBack} /><main className="settings-main" data-settings-page={active}>
    {active === "profile" && <>
      <section className="profile-panel">
        <ProfileAvatar src={profile?.avatar_url} />
        <div><small>{session ? (en ? "Synced study record" : "계정 학습 기록") : (en ? "Guest study record" : "비회원 학습 기록")}</small><h2>{profile?.nickname || (en ? "Element Explorer" : "원소 탐험가")}{isAdminEmail(session?.user.email) && <span className="admin-badge"><i aria-hidden="true">✓</i>{en ? "Admin" : "관리자"}</span>}</h2><p>{session?.user.email ?? (en ? "Saved locally in this browser" : "이 브라우저에 안전하게 저장돼요")}</p></div>
        <b>{syncError ? "SYNC ERROR" : session ? "SYNCED" : "LOCAL"}</b>
      </section>
      {editingProfile && session && <form ref={profileEditRef} className="profile-edit" onSubmit={saveProfile}>
        <div className="profile-photo-row">
          <ProfileAvatar src={avatarDraft} />
          <div className="profile-photo-actions">
            <label className="profile-photo-pick">{avatarBusy ? (en ? "Preparing…" : "준비 중…") : (en ? "Change photo" : "사진 변경")}<input type="file" accept="image/*" disabled={profileBusy || avatarBusy} onChange={(event) => void pickAvatar(event)} /></label>
            {avatarDraft && <button type="button" className="profile-photo-reset" onClick={() => { setAvatarDraft(null); setAvatarError(""); }} disabled={profileBusy || avatarBusy}>{en ? "Remove photo" : "사진 삭제"}</button>}
          </div>
          {avatarError && <p className="profile-photo-error" role="alert">{avatarError}</p>}
        </div>
        <label><span>{en ? "Nickname" : "닉네임"}</span><input value={nicknameDraft} onChange={(event) => setNicknameDraft(event.target.value)} maxLength={50} autoComplete="nickname" autoFocus placeholder={en ? "Your study nickname" : "학습에 사용할 닉네임"} /></label>
        <div className="profile-edit-actions"><button type="button" className="secondary-button" onClick={closeProfileEditor} disabled={profileBusy}>{en ? "Cancel" : "취소"}</button><button type="submit" className="primary-button" disabled={profileBusy || authLoading}>{profileBusy ? (en ? "Saving…" : "저장 중…") : (en ? "Save" : "저장")}</button></div>
        {profileError && <p className="auth-message error" role="alert">{profileError}</p>}
      </form>}
      {profileNotice && !editingProfile && <p className="auth-message success" role="status">{profileNotice}</p>}
      {!editingProfile && (session
        ? <section className="account-panel"><button type="button" className="secondary-button" onClick={openProfileEditor}>{en ? "Edit profile" : "프로필 수정"}</button><button type="button" className="secondary-button" onClick={onSignOut}>{en ? "Sign out" : "로그아웃"}</button><button type="button" className="danger-button" onClick={() => setDeleteOpen(true)}>{en ? "Delete account" : "회원탈퇴"}</button></section>
        : <section className="account-panel"><button type="button" className="primary-button" onClick={onLogin}>{en ? "Sign in" : "로그인하기"}</button></section>)}
      {syncError && <p className="auth-message error">{syncError}</p>}
    </>}
    {active === "admin" && admin && <AdminPanel language={settings.language} />}
    {active === "appearance" && <section className="settings-group"><h2>{titles.appearance}</h2><div className="settings-panel">
      <div className="setting-row stack"><span><strong>{en ? "Theme" : "테마"}</strong><small>{settings.theme === "light" ? (en ? "Light mode" : "라이트 모드") : settings.theme === "dark" ? (en ? "Dark mode" : "다크 모드") : `${en ? "System default" : "시스템 기본 설정"} · ${resolveTheme("system") === "light" ? (en ? "Light" : "라이트") : (en ? "Dark" : "다크")}`}</small></span><div className="choice-row theme-choice">{(["light", "dark", "system"] as ThemeMode[]).map((theme) => <button key={theme} className={settings.theme === theme ? "choice active" : "choice"} onClick={() => onSettings({ theme })}>{theme === "light" ? "☼" : theme === "dark" ? "●" : "◐"} {theme === "light" ? (en ? "Light" : "라이트") : theme === "dark" ? (en ? "Dark" : "다크") : (en ? "System" : "시스템")}</button>)}</div></div>
      <div className="setting-row"><span><strong>{en ? "Language" : "언어"}</strong><small>{en ? "English" : "한국어"}</small></span><div className="choice-row"><button className={`choice ${!en ? "active" : ""}`} onClick={() => onSettings({ language: "ko" })}>한국어</button><button className={`choice ${en ? "active" : ""}`} onClick={() => onSettings({ language: "en" })}>English</button></div></div>
      <div className="setting-row"><span><strong>{en ? "Text size" : "글자 크기"}</strong><small>{en ? "Current: " : "현재: "}{settings.fontSize === "small" ? (en ? "Small" : "작게") : settings.fontSize === "large" ? (en ? "Large" : "크게") : (en ? "Medium" : "기본")}</small></span><div className="choice-row">{(["small", "medium", "large"] as const).map((size) => <button key={size} className={`choice ${settings.fontSize === size ? "active" : ""}`} onClick={() => onSettings({ fontSize: size })}>{size === "small" ? "가" : size === "large" ? "가+" : "가"}</button>)}</div></div>
      <div className="setting-row"><span><strong>{en ? "Hide bottom tab names" : "하단 탭 이름 숨기기"}</strong><small>{settings.navIconsOnly ? (en ? "Only icons are shown on the bottom bar" : "하단 탭에 아이콘만 보여요") : (en ? "Icons and names are shown on the bottom bar" : "하단 탭에 아이콘과 이름을 함께 보여요")}</small></span><Toggle checked={settings.navIconsOnly} onChange={() => onSettings({ navIconsOnly: !settings.navIconsOnly })} /></div>
    </div></section>}
    {active === "learning" && <section className="settings-group"><h2>{titles.learning}</h2><div className="settings-panel">
      <div className="setting-row"><span><strong>{en ? "Default study mode" : "기본 학습 모드"}</strong><small>{settings.defaultQuizMode === "test" ? (en ? "Mastery test" : "실력 테스트") : (en ? "Memorize elements" : "원소 외우기")}</small></span><div className="choice-row"><button className={`choice ${settings.defaultQuizMode === "learn" ? "active" : ""}`} onClick={() => onSettings({ defaultQuizMode: "learn" })}>{en ? "Memorize" : "외우기"}</button><button className={`choice ${settings.defaultQuizMode === "test" ? "active" : ""}`} onClick={() => onSettings({ defaultQuizMode: "test" })}>{en ? "Test" : "테스트"}</button></div></div>
      <div className="setting-row"><span><strong>{en ? "Default quiz questions" : "기본 퀴즈 문제 수"}</strong><small>{settings.quizCount}{en ? " questions" : "문제"}</small></span><div className="choice-row">{[5, 10, 20, 30].map((n) => <button key={n} className={`choice ${settings.quizCount === n ? "active" : ""}`} onClick={() => onSettings({ quizCount: n })}>{n}</button>)}</div></div>
      <div className="setting-row"><span><strong>{en ? "Default answer type" : "기본 답변 방식"}</strong><small>{settings.defaultAnswerMode === "input" ? (en ? "Type the answer" : "직접 입력") : (en ? "Multiple choice" : "객관식")}</small></span><div className="choice-row"><button className={`choice ${settings.defaultAnswerMode === "choice" ? "active" : ""}`} onClick={() => onSettings({ defaultAnswerMode: "choice" })}>{en ? "Choice" : "객관식"}</button><button className={`choice ${settings.defaultAnswerMode === "input" ? "active" : ""}`} onClick={() => onSettings({ defaultAnswerMode: "input" })}>{en ? "Type" : "입력"}</button></div></div>
      <div className="setting-row"><span><strong>{en ? "Default difficulty" : "기본 난이도"}</strong><small>{settings.defaultDifficulty === "easy" ? (en ? "Easy" : "쉬움") : settings.defaultDifficulty === "hard" ? (en ? "Hard" : "어려움") : (en ? "Normal" : "보통")}</small></span><div className="choice-row">{[["easy", en ? "Easy" : "쉬움"], ["normal", en ? "Normal" : "보통"], ["hard", en ? "Hard" : "어려움"]] .map(([level, label]) => <button key={level} className={`choice ${settings.defaultDifficulty === level ? "active" : ""}`} onClick={() => onSettings({ defaultDifficulty: level as Difficulty })}>{label}</button>)}</div></div>
      <div className="setting-row"><span><strong>{en ? "Question type" : "문제 유형"}</strong><small>{settings.questionKind === "mixed" ? (en ? "Mixed questions" : "혼합 출제") : en ? kindLabelsEn[settings.questionKind] : kindLabels[settings.questionKind]}</small></span><select value={settings.questionKind} onChange={(e) => onSettings({ questionKind: e.target.value as QuestionPreference })}><option value="mixed">{en ? "Mixed questions" : "혼합"}</option><option value="symbolToName">{en ? "Symbol → name" : "기호 → 이름"}</option><option value="nameToSymbol">{en ? "Name → symbol" : "이름 → 기호"}</option><option value="numberToName">{en ? "Number → element" : "번호 → 원소"}</option></select></div>
      <div className="setting-row"><span><strong>{en ? "Show hints" : "힌트 사용"}</strong><small>{settings.hints ? (en ? "Hints are available during quizzes" : "문제에서 힌트를 사용할 수 있어요") : (en ? "Hints are hidden" : "힌트를 숨겨요")}</small></span><Toggle checked={settings.hints} onChange={() => onSettings({ hints: !settings.hints })} /></div>
      <div className="setting-row"><span><strong>{en ? "Daily goal" : "하루 학습 목표"}</strong><small>{settings.dailyGoal}{en ? " elements" : "개"}</small></span><div className="choice-row">{[10, 20, 30, 50].map((n) => <button key={n} className={`choice ${settings.dailyGoal === n ? "active" : ""}`} onClick={() => onSettings({ dailyGoal: n })}>{n}</button>)}</div></div>
      <div className="setting-row"><span><strong>{en ? "Smart review daily target" : "스마트 복습 목표 수"}</strong><small>{settings.reviewLimit}{en ? " elements per day" : "개까지 복습"}</small></span><div className="choice-row">{[10, 20].map((n) => <button key={n} className={`choice ${settings.reviewLimit === n ? "active" : ""}`} onClick={() => onSettings({ reviewLimit: n })}>{n}</button>)}</div></div>
    </div></section>}
    {active === "notifications" && <>
      <section className="settings-group"><h2>{titles.notifications}</h2><div className="settings-panel">
        <div className="setting-row"><span><strong>{en ? "Study reminder" : "학습 리마인더"}</strong><small>{en ? "Remind me if today’s goal is not met" : "오늘 목표를 못 채우면 알려 줘요"}</small></span><Toggle checked={settings.dailyReminder} onChange={() => void enableReminder("dailyReminder", !settings.dailyReminder)} /></div>
        <div className="setting-row"><span><strong>{en ? "Reminder time" : "리마인더 시간"}</strong><small>{settings.reminderTime}</small></span><input type="time" value={settings.reminderTime} onChange={(event) => onSettings({ reminderTime: event.target.value || "20:00" })} aria-label={en ? "Reminder time" : "리마인더 시간"} /></div>
        <div className="setting-row"><span><strong>{en ? "Wrong-answer review reminder" : "오답 복습 알림"}</strong><small>{en ? "Remind me when wrong answers are waiting" : "복습할 오답이 남아 있으면 알려 줘요"}</small></span><Toggle checked={settings.reviewReminder} onChange={() => void enableReminder("reviewReminder", !settings.reviewReminder)} /></div>
        <div className="setting-row"><span><strong>{en ? "Guest sign-in prompt" : "게스트 로그인 안내"}</strong><small>{en ? "Suggest sign-in after a few quizzes in guest mode" : "게스트 모드에서 퀴즈를 몇 번 풀면 로그인을 안내해요"}</small></span><Toggle checked={settings.loginNudge} onChange={() => onSettings({ loginNudge: !settings.loginNudge })} /></div>
      </div></section>
      <p className="settings-hint">{permissionText}</p>
    </>}
    {active === "effects" && <section className="settings-group"><h2>{titles.effects}</h2><div className="settings-panel">
      <div className="setting-row"><span><strong>{en ? "Sound effects" : "효과음"}</strong><small>{en ? "Play feedback sounds" : "정답과 완료 효과음을 재생해요"}</small></span><Toggle checked={settings.sound} onChange={() => onSettings({ sound: !settings.sound })} /></div>
      <div className="setting-row"><span><strong>{en ? "Animations" : "애니메이션"}</strong><small>{en ? "Card and answer animations" : "카드 등장과 정답 애니메이션"}</small></span><Toggle checked={settings.motion} onChange={() => onSettings({ motion: !settings.motion })} /></div>
      <div className="setting-row"><span><strong>{en ? "Reduce motion" : "애니메이션 감소"}</strong><small>{en ? "Use less movement" : "움직임을 더 줄여요"}</small></span><Toggle checked={settings.reducedMotion} onChange={() => onSettings({ reducedMotion: !settings.reducedMotion })} /></div>
      <div className="setting-row"><span><strong>{en ? "High contrast" : "고대비 테두리"}</strong><small>{en ? "Stronger borders and brighter secondary text" : "테두리와 보조 글자를 더 선명하게 보여 줘요"}</small></span><Toggle checked={settings.highContrast} onChange={() => onSettings({ highContrast: !settings.highContrast })} /></div>
    </div></section>}
    {active === "help" && <section className="settings-group"><h2>{titles.help}</h2><div className="settings-panel compact"><button className="setting-link" onClick={onStartTour}><span><strong>{en ? "Replay onboarding tour" : "온보딩 투어 다시 보기"}</strong><small>{en ? "See the short guide for each screen again" : "화면별 짧은 안내를 다시 볼 수 있어요"}</small></span><b>›</b></button><button className="setting-link" onClick={() => setLicensesOpen(true)}><span><strong>{en ? "Open source licenses" : "오픈소스 라이선스"}</strong><small>{en ? "Libraries used to build MEMORIUM" : "MEMORIUM에 사용한 오픈소스 소프트웨어"}</small></span><b>›</b></button></div></section>}
    {licensesOpen && <LicenseSheet en={en} onClose={() => setLicensesOpen(false)} />}
    {active === "data" && <>
      <section className="settings-group"><h2>{titles.data}</h2><div className="settings-panel compact">
        <button className="setting-link" onClick={startExport}><span><strong>{en ? "Export study data" : "학습 데이터 내보내기"}</strong><small>{state.sessions.length}{en ? ` ${state.sessions.length === 1 ? "study session" : "study sessions"} · JSON file` : "개의 학습 세션 · JSON 파일"}</small></span><b>↓</b></button>
        <button className="setting-link" onClick={() => { setDataMessage(null); setImportOpen(true); }}><span><strong>{en ? "Import study data" : "학습 데이터 불러오기"}</strong><small>{en ? "Restore a JSON file exported from MEMORIUM" : "내보낸 JSON 파일로 학습 기록 되돌리기"}</small></span><b>↑</b></button>
        <button className="setting-link danger" onClick={() => setResetOpen(true)}><span><strong>{en ? "Reset study record" : "학습 기록 초기화"}</strong><small>{en ? "Delete progress, review, stats and XP" : "학습·오답·통계·XP 기록을 모두 지워요"}</small></span><b>›</b></button>
      </div></section>
      <p className="settings-hint">{en ? `Current record: ${dataSummary.learned} learned ${dataSummary.learned === 1 ? "element" : "elements"} · ${dataSummary.sessions} study ${dataSummary.sessions === 1 ? "session" : "sessions"} · ${dataSummary.xp} XP` : `현재 기록: 학습 완료 ${dataSummary.learned}개 · 학습 세션 ${dataSummary.sessions}개 · ${dataSummary.xp} XP`}</p>
      {dataMessage && <p className={`settings-message ${dataMessage.tone}`} role={dataMessage.tone === "error" ? "alert" : "status"} aria-live="polite">{dataMessage.text}</p>}
      <p className="source-note">{session ? (en ? "Your progress is synced to this account." : "학습 기록이 이 계정에 동기화돼요.") : (en ? "Your progress stays on this device without an account." : "로그인 없이도 학습 기록은 이 기기에 저장돼요.")}<br />{en ? "Element source: PubChem Periodic Table / IUPAC" : "원소 기준: PubChem Periodic Table / IUPAC 표준 주기율표"}</p>
      {importOpen && <ImportSheet en={en} onImport={onImport} onClose={() => setImportOpen(false)} onDone={finishImport} />}
      {exportSheet && <ExportSheet en={en} fileName={exportSheet.fileName} json={exportSheet.json} summary={dataSummary} onClose={() => setExportSheet(null)} />}
    </>}
    {resetOpen && <ConfirmSheet en={en} title={en ? "Reset study record" : "학습 기록 초기화"} lead={en ? "Study records, wrong answers, stats and XP on this device will be deleted. This cannot be undone." : "이 기기의 학습 기록, 오답, 통계, XP가 모두 삭제돼요. 되돌릴 수 없어요."} confirmLabel={en ? "Reset record" : "초기화하기"} cancelLabel={en ? "Cancel" : "취소"} onClose={() => setResetOpen(false)} onConfirm={() => { setResetOpen(false); onReset(); }} />}
    {deleteOpen && <ConfirmSheet en={en} title={en ? "Delete account" : "회원탈퇴"} lead={en ? "Your account and study records will be deleted and cannot be restored. Continue?" : "계정과 학습 기록이 모두 삭제되고 되돌릴 수 없어요. 계속할까요?"} confirmLabel={en ? "Delete account" : "회원탈퇴"} cancelLabel={en ? "Cancel" : "취소"} onClose={() => setDeleteOpen(false)} onConfirm={() => { setDeleteOpen(false); onDeleteAccount(); }} />}
  </main></>;
}
function DetailSheet({ element, learned, language, onClose, onLearn, onUnlearn }: { element: ElementData; learned: boolean; language: Language; onClose: () => void; onLearn: () => void; onUnlearn: () => void }) {
  const en = language === "en";
  const detail = elementDetailsByNumber[element.number];
  const unavailable = en ? "Not available" : "정보 없음";
  const value = (item: string | number | null, unit = "") => item === null ? unavailable : `${item}${unit}`;
  const local = (item: LocalizedText | null) => (item ? item[en ? "en" : "ko"] : null);
  const uses = detail.uses[en ? "en" : "ko"];
  const sourceIds = [...new Set(Object.values(detail.sources).filter(Boolean))];
  const discovery = detail.discoveryYear === "ancient" ? (en ? "Ancient" : "고대") : value(detail.discoveryYear, en ? "" : "년");
  const category = en ? categoryLabelEn[element.category] : categoryLabel[element.category];
  const sheetRef = useRef<HTMLElement>(null);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  useEffect(() => {
    const el = sheetRef.current;
    if (!el) return;
    let startY = 0;
    let pulled = 0;
    let pulling = false;
    const begin = (y: number) => { startY = y; pulled = 0; pulling = false; };
    // Returns true when the sheet is being pulled down, so scrolling must be blocked.
    const update = (y: number) => {
      const delta = y - startY;
      if (!pulling) {
        if (delta > 8 && el.scrollTop <= 0) pulling = true;
        else return false;
      }
      pulled = Math.max(0, delta);
      setDragging(true);
      setDragY(pulled);
      return true;
    };
    const finish = () => {
      if (!pulling) return;
      pulling = false;
      setDragging(false);
      if (pulled > 96) onClose();
      else setDragY(0);
    };
    const onTouchStart = (e: TouchEvent) => { if (e.touches.length === 1) begin(e.touches[0].clientY); };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      if (update(e.touches[0].clientY) && e.cancelable) e.preventDefault();
    };
    const onPointerDown = (e: PointerEvent) => { if (e.pointerType === "mouse") begin(e.clientY); };
    const onPointerMove = (e: PointerEvent) => { if (e.pointerType === "mouse" && e.buttons === 1) update(e.clientY); };
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", finish);
    el.addEventListener("touchcancel", finish);
    el.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", finish);
    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", finish);
      el.removeEventListener("touchcancel", finish);
      el.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", finish);
    };
  }, [onClose]);
  return <div className="sheet-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
    <section ref={sheetRef} style={dragY ? { transform: `translateY(${dragY}px)`, transition: dragging ? "none" : "transform 0.18s ease-out" } : { transition: "transform 0.18s ease-out" }}
      className={dragging ? "detail-sheet dragging" : "detail-sheet"}>
      <div className="sheet-handle" />
      <button className="close-button" onClick={onClose} aria-label={en ? "Close" : "닫기"}><Icon name="close" /></button>
      <div className="element-hero">
        <span className={`hero-symbol ${element.category}`}><small>{element.number}</small>{element.symbol}</span>
        <div><p>{category}</p><h2>{en ? element.english : element.name}</h2><span>{element.english}</span></div>
      </div>
      <div className="fact-grid">
        <div><span>{en ? "Atomic weight" : "원자량"}</span><strong>{element.atomicWeight} u</strong></div>
        <div><span>{en ? "Category" : "분류"}</span><strong>{category}</strong></div>
        <div><span>{en ? "Period" : "주기"}</span><strong>{element.period}{en ? " Period" : "주기"}</strong></div>
        <div><span>{en ? "Group" : "족"}</span><strong>{element.group ? `${element.group}${en ? " Group" : "족"}` : "f-block"}</strong></div>
        <div><span>{en ? "State" : "상온 상태"}</span><strong>{en ? (element.state === "고체" ? "Solid" : element.state === "액체" ? "Liquid" : "Gas") : element.state}</strong></div>
        <div><span>{en ? "Atomic number" : "원자번호"}</span><strong>{element.number}</strong></div>
      </div>
      <div className="detail-section">
        <h3>{en ? "Atomic structure" : "원자 구조"}</h3>
        <div className="fact-grid detail-fact-grid">
          <div><span>{en ? "Electron configuration" : "전자 배치"}</span><strong>{value(detail.electronConfiguration)}</strong></div>
          <div><span>{en ? "Oxidation states" : "산화 상태"}</span><strong>{value(detail.oxidationStates)}</strong></div>
          <div><span>{en ? "Electronegativity" : "전기음성도"}</span><strong>{value(detail.electronegativityPauling)}</strong></div>
        </div>
      </div>
      <div className="detail-section">
        <h3>{en ? "Physical properties" : "물리적 성질"}</h3>
        <div className="fact-grid detail-fact-grid">
          <div><span>{en ? "Melting point" : "녹는점"}</span><strong>{value(detail.meltingPointC, " °C")}</strong></div>
          <div><span>{en ? "Boiling point" : "끓는점"}</span><strong>{value(detail.boilingPointC, " °C")}</strong></div>
          <div><span>{en ? "Density" : "밀도"}</span><strong>{value(detail.densityGPerCm3, " g/cm³")}</strong></div>
        </div>
      </div>
      <div className="detail-section">
        <h3>{en ? "Discovery and name" : "발견과 이름"}</h3>
        <div className="fact-grid detail-fact-grid">
          <div><span>{en ? "Discovery year" : "발견 연도"}</span><strong>{discovery}</strong></div>
          <div><span>{en ? "Discoverer" : "발견자"}</span><strong>{value(local(detail.discoveredBy))}</strong></div>
          <div><span>{en ? "Name origin" : "이름 유래"}</span><strong>{value(local(detail.nameOrigin))}</strong></div>
        </div>
      </div>
      <div className="easy-note">
        <b>{en ? "Uses" : "주요 활용"}</b>
        <p>{uses.length ? uses.join(" · ") : unavailable}</p>
      </div>
      <div className="easy-note detail-source-note">
        <b>{en ? "Sources" : "출처"}</b>
        {sourceIds.length ? sourceIds.map((sourceId) => { const source = detailSources[sourceId]; return <a key={sourceId} href={source.url} target="_blank" rel="noreferrer">{source.label}</a>; }) : <p>{unavailable}</p>}
      </div>
      <button className="primary-button learned" onClick={learned ? onUnlearn : onLearn}>{learned ? (en ? "Unmark learned" : "학습 완료 취소") : (en ? "I learned this" : "암기했어요")}</button>
    </section>
  </div>;
}

function ReviewHome({ state, language, onStart, onGoQuiz, onBack }: { state: StudyState; language: Language; onStart: (numbers: number[]) => void; onGoQuiz: () => void; onBack: () => void }) {
  const en = language === "en";
  const reviewLimit = state.settings.reviewLimit || DEFAULT_REVIEW_LIMIT;
  const [day, setDay] = useState(() => dateKey());

  // 복습 화면을 보는 동안에도 날짜가 바뀌면 다시 계산한다(자정 넘김 대비).
  useEffect(() => {
    const sync = () => setDay((current) => { const next = dateKey(); return next === current ? current : next; });
    const onVisible = () => { if (document.visibilityState === "visible") sync(); };
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", onVisible);
    const timer = window.setInterval(sync, 60_000);
    return () => {
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(timer);
    };
  }, []);

  const { selected, available, nextDue, log } = useMemo(() => {
    const input = { review: state.review, wrong: state.wrong, todayKey: day, reviewSchema: state.reviewSchema };
    const cards = Object.values(state.review);
    return {
      selected: selectReviewTargets({ ...input, limit: reviewLimit }),
      available: selectReviewTargets({ ...input, limit: Number.MAX_SAFE_INTEGER }),
      nextDue: cards.map((card) => card.dueDate).filter((due) => due > day).sort()[0] ?? "",
      log: state.reviewDay?.date === day && Array.isArray(state.reviewDay.targets) && Array.isArray(state.reviewDay.answered) ? state.reviewDay : undefined,
    };
  }, [state.review, state.reviewDay, state.wrong, state.reviewSchema, day, reviewLimit]);

  const pending = available.total;
  // 오늘 목표는 하루 동안 고정된 분모다. 진행률은 복습 퀴즈 기록(reviewDay)만 센다.
  const targetCount = log?.targets.length ?? 0;
  const answeredToday = new Set(log?.answered ?? []);
  const doneCount = log ? log.targets.filter((number) => answeredToday.has(number)).length : 0;
  const remainingTargets = log ? log.targets.filter((number) => !answeredToday.has(number)) : [];
  const remaining = remainingTargets.length;
  const percent = targetCount > 0 ? Math.round((Math.min(doneCount, targetCount) / targetCount) * 1000) / 10 : 0;
  const doneToday = targetCount > 0 && doneCount >= targetCount;

  return <><Header eyebrow={en ? "Smart review" : "스마트 복습"} language={language} onBack={onBack} /><main className="review-main">
    <div className="screen-intro"><p>{en ? "Review the elements you are about to forget." : "잊어버리기 전에 다시 볼 원소만 골라 드려요."}</p><span>{day.slice(5)}</span></div>
    {selected.protected ? <div className="empty-state">
      <h2>{en ? "Review data is newer" : "복습 데이터가 더 새로운 버전이에요"}</h2>
      <p>{en ? "This device cannot read the review data, so it left it unchanged. Update the app to continue." : "이 기기의 앱이 복습 데이터를 읽지 못해 데이터를 건드리지 않았어요. 앱을 업데이트해 주세요."}</p>
    </div> : <>
      <section className="stats-summary">
        <p>{en ? "Today’s review" : "오늘의 복습"}</p>
        <div><strong>{doneCount}<small> / {targetCount}</small></strong><span>{doneToday ? (en ? "Complete" : "완료") : `${percent}%`}</span></div>
        <div className="progress-track"><span style={{ width: `${percent}%` }} /></div>
        <p className="muted-copy">{en ? `Goal ${targetCount} · done ${doneCount} · waiting ${pending}` : `오늘 목표 ${targetCount}개 · 완료 ${doneCount}개 · 전체 대기 ${pending}개`}</p>
      </section>
      {targetCount > 0 && !doneToday ? <>
        <div className="stat-lines">
          <div><span>{en ? "Overdue cards" : "기한이 지난 카드"}</span><strong>{selected.overdue.length}<small>{en ? "" : "개"}</small></strong></div>
          <div><span>{en ? "Due today" : "오늘 만기 카드"}</span><strong>{selected.dueToday.length}<small>{en ? "" : "개"}</small></strong></div>
          <div><span>{en ? "Wrong, no card" : "카드 없는 오답"}</span><strong>{selected.unlearnedWrong.length}<small>{en ? "" : "개"}</small></strong></div>
        </div>
        {pending > targetCount && <p className="muted-copy">{en ? `${pending - targetCount} more wait for tomorrow.` : `나머지 ${pending - targetCount}개는 다음 날로 넘어가요.`}</p>}
        <button className="primary-button" style={{ marginTop: 18 }} onClick={() => onStart(remainingTargets)}>{en ? `Start review · ${remaining}` : `복습 시작 · ${remaining}개`} <span>→</span></button>
      </> : <EmptyStateGuide language={language} icon={doneToday ? "circleCheck" : "target"} title={doneToday ? (en ? "Review complete today" : "오늘 복습 완료") : (en ? "Nothing to review today" : "오늘 복습할 원소가 없어요")} text={doneToday ? (en ? `You checked all ${targetCount} elements today.` : `오늘 목표 ${targetCount}개를 모두 확인했어요.`) : nextDue ? (en ? `Next review is ${nextDue}.` : `다음 복습일은 ${nextDue}이에요.`) : (en ? "Review cards are made when you take a quiz." : "퀴즈를 풀면 복습 카드가 자동으로 만들어져요.")} steps={doneToday ? undefined : (en ? ["Take a quiz to create review cards.", "Wrong answers come back tomorrow.", "Right answers wait longer each time."] : ["퀴즈를 풀면 복습 카드가 자동으로 만들어져요.", "틀린 원소는 내일 다시 나와요.", "맞힌 원소는 다음 복습일이 점점 길어져요."])} actionLabel={doneToday ? undefined : (en ? "Go to quiz" : "퀴즈 풀러 가기")} onAction={doneToday ? undefined : onGoQuiz} />}
      <div className="tip" data-tour="review-tip"><b>{en ? "How it works" : "복습 방식"}</b><p>{en ? "Correct answers push the date back. Wrong answers bring it to tomorrow." : "정답이면 다음 복습일이 뒤로 밀리고, 틀리면 내일 다시 나와요."}</p></div>
    </>}
  </main></>;
}

type RankingView = { status: "guest" | "loading" | "ready" | "unavailable" | "error"; entries: LeaderboardEntry[]; me: LeaderboardEntry | null };

function RankingScreen({ language, session, xp, onBack, onLogin }: { language: Language; session: Session | null; xp: number; onBack: () => void; onLogin: () => void }) {
  const en = language === "en";
  const [period, setPeriod] = useState<RankingPeriod>("all");
  const [view, setView] = useState<RankingView>(() => (session ? { status: "loading", entries: [], me: null } : { status: "guest", entries: [], me: null }));
  const [reloadTick, setReloadTick] = useState(0);
  useEffect(() => {
    if (!session) { setView({ status: "guest", entries: [], me: null }); return; }
    let active = true;
    setView((current) => ({ ...current, status: "loading" }));
    loadLeaderboard(period)
      .then((board) => { if (active) setView({ status: "ready", entries: board.entries, me: board.me }); })
      .catch((error) => { if (active) setView({ status: error instanceof RankingUnavailableError ? "unavailable" : "error", entries: [], me: null }); });
    return () => { active = false; };
  }, [session, period, reloadTick]);
  const meLevel = levelForXp(view.me?.xp ?? xp);
  const scoreUnit = period === "week" ? (en ? "XP this week" : "XP · 이번 주") : "XP";
  return (
    <>
      <Header eyebrow={en ? "Ranking" : "랭킹"} language={language} xp={session ? xp : undefined} onBack={onBack} />
      <main className="ranking-main">
        <div className="ranking-tabs" role="tablist" aria-label={en ? "Ranking period" : "랭킹 기간"}>
          <button type="button" role="tab" aria-selected={period === "all"} className={period === "all" ? "active" : ""} onClick={() => setPeriod("all")}>{en ? "All time" : "전체"}</button>
          <button type="button" role="tab" aria-selected={period === "week"} className={period === "week" ? "active" : ""} onClick={() => setPeriod("week")}>{en ? "This week" : "이번 주"}</button>
        </div>
        {!session ? (
          <EmptyStateGuide language={language} icon="compass" title={en ? "Join the ranking" : "랭킹에 참여해 보세요"} text={en ? "Sign in to save your XP to your account and compare your rank with other learners." : "로그인하면 학습 XP가 계정에 쌓이고 다른 학습자와 순위를 겨룰 수 있어요."} steps={en ? ["Sign in with your email.", "Solve quizzes to earn XP.", "Your rank updates on this screen."] : ["이메일로 로그인해요.", "퀴즈를 풀면 XP가 쌓여요.", "이 화면에서 내 순위를 확인해요."]} actionLabel={en ? "Sign in" : "로그인하기"} onAction={onLogin} />
        ) : view.status === "loading" ? (
          <>
            <div className="ranking-me ranking-me-skeleton" aria-hidden="true" />
            <div className="ranking-list" aria-hidden="true">{[0, 1, 2, 3, 4].map((index) => <span key={index} className="ranking-skeleton" />)}</div>
            <p className="ranking-note" role="status">{en ? "Loading the leaderboard…" : "랭킹을 불러오는 중이에요…"}</p>
          </>
        ) : view.status === "error" || view.status === "unavailable" ? (
          <EmptyStateGuide language={language} icon="compass" title={en ? "Could not load the ranking" : "랭킹을 불러오지 못했어요"} text={view.status === "unavailable" ? (en ? "The ranking service is not ready yet. Try again a little later." : "랭킹 기능이 아직 준비되지 않았어요. 잠시 후 다시 시도해 주세요.") : (en ? "Check your connection and try again." : "인터넷 연결을 확인한 뒤 다시 시도해 주세요.")} actionLabel={en ? "Try again" : "다시 시도"} onAction={() => setReloadTick((tick) => tick + 1)} />
        ) : (
          <>
            {view.me ? (
              <section className="ranking-me" aria-label={en ? "My rank" : "내 순위"}>
                <div className="ranking-me-top">
                  <div><span className="ranking-me-label">{en ? "My rank" : "내 순위"}</span><strong className="ranking-me-rank">{en ? `#${view.me.rank}` : `${view.me.rank}위`}</strong></div>
                  <div className="ranking-me-xp"><b>Lv.{meLevel.level}</b><small>{view.me.score.toLocaleString()} {scoreUnit}</small></div>
                </div>
                <div className="ranking-me-note"><span>{en ? `${view.me.learned} elements learned` : `${view.me.learned}개 원소 암기`}</span><span>{en ? `${meLevel.remaining} XP to Lv.${meLevel.level + 1}` : `다음 레벨까지 ${meLevel.remaining} XP`}</span></div>
                <div className="ranking-me-bar"><i style={{ width: `${Math.round(meLevel.progress * 100)}%` }} /></div>
              </section>
            ) : (
              <p className="ranking-note ranking-me-empty">{en ? "Your rank will appear after your first quiz." : "첫 퀴즈를 풀면 내 순위가 여기에 나타나요."}</p>
            )}
            {view.entries.length === 0 ? (
              <EmptyStateGuide language={language} icon="compass" title={en ? "No one on the board yet" : "아직 랭킹이 비어 있어요"} text={en ? "Finish a quiz to claim first place." : "첫 퀴즈를 풀고 1위를 차지해 보세요."} />
            ) : (
              <ol className="ranking-list">
                {view.entries.map((entry) => {
                  const level = levelForXp(entry.xp);
                  return (
                    <li key={`${entry.rank}-${entry.nickname}`} className={`ranking-row ${entry.isMe ? "is-me" : ""} ${entry.rank <= 3 ? `top-${entry.rank}` : ""}`}>
                      <span className="ranking-rank">{entry.rank}</span>
                      <ProfileAvatar className="profile-avatar--sm" />
                      <span className="ranking-who"><strong><span>{entry.nickname}</span>{entry.isMe && <em>{en ? "Me" : "나"}</em>}</strong><small>Lv.{level.level} · {en ? `${entry.learned} learned` : `${entry.learned}개 암기`}</small></span>
                      <b className="ranking-xp">{entry.score.toLocaleString()}<small> XP</small></b>
                    </li>
                  );
                })}
              </ol>
            )}
            <p className="ranking-note">{en ? "Only learners who allow the public leaderboard are listed." : "공개 랭킹에 참여한 학습자만 표시돼요."}</p>
          </>
        )}
      </main>
    </>
  );
}

function MenuScreen({ language, state, session, profile, onNavigate, onOpenSettings, onLogin }: { language: Language; state: StudyState; session: Session | null; profile: Profile | null; onNavigate: (tab: Tab) => void; onOpenSettings: (section: SettingsSection) => void; onLogin: () => void }) {
  const en = language === "en";
  const groups: { id: string; title: string; items: { id: Tab; label: string; note?: string; icon: string }[] }[] = [
    { id: "learn", title: en ? "Study" : "학습", items: [
      { id: "ranking", label: en ? "Ranking" : "랭킹", note: en ? "XP leaderboard" : "XP 랭킹에서 다른 학습자와 겨루기", icon: "trophy" },
      { id: "review", label: en ? "Smart review" : "스마트 복습", note: en ? "Today’s review targets" : "오늘의 복습 목표", icon: "review" },
      { id: "wrong", label: en ? "Review wrong answers" : "오답 복습", note: state.wrong.length ? (en ? `${state.wrong.length} waiting` : `${state.wrong.length}개 대기`) : (en ? "No wrong answers yet" : "아직 없어요"), icon: "wrong" },
      { id: "stats", label: en ? "Study stats" : "학습 통계", note: en ? "Mastery and accuracy" : "암기 완성도와 정답률", icon: "stats" },
    ] },
    { id: "support", title: en ? "News & support" : "소식·지원", items: [
      { id: "notices", label: en ? "Notices" : "공지사항", note: en ? "Updates and announcements" : "새 소식과 안내", icon: "notice" },
      { id: "contact", label: en ? "Contact" : "문의하기", note: en ? "Bug reports and other questions" : "버그 제보·기타 문의", icon: "contact" },
    ] },
  ];
  const settingsItems: { id: SettingsSection; label: string; note: string; icon: string }[] = [
    ...(isAdminEmail(session?.user?.email) ? [{ id: "admin" as SettingsSection, label: en ? "Admin tools" : "관리자 도구", note: en ? "Inquiries and members" : "받은 문의, 회원 관리", icon: "shield" }] : []),
    { id: "profile", label: en ? "Account & profile" : "계정 및 프로필", note: en ? "Nickname, sign-in, account" : "닉네임, 로그인, 계정", icon: "user" },
    { id: "appearance", label: en ? "Display" : "화면 설정", note: en ? "Theme, language, text size" : "테마, 언어, 글자 크기", icon: "theme" },
    { id: "learning", label: en ? "Learning" : "학습 설정", note: en ? "Mode, count, hints, goal, review" : "학습 모드, 문제 수, 힌트, 목표, 복습", icon: "learn" },
    { id: "notifications", label: en ? "Notifications" : "알림 설정", note: en ? "Study reminder, review alarm, guest prompt" : "학습 리마인더, 복습 알림, 로그인 안내", icon: "notice" },
    { id: "effects", label: en ? "Effects & accessibility" : "효과 및 접근성", note: en ? "Sound, animation, contrast" : "효과음, 애니메이션, 고대비", icon: "effects" },
    { id: "help", label: en ? "Help" : "도움말", note: en ? "Onboarding tour, open source licenses" : "온보딩 투어, 오픈소스 라이선스", icon: "help" },
    { id: "data", label: en ? "Data management" : "데이터 관리", note: en ? "Export, import, reset record" : "내보내기, 불러오기, 기록 초기화", icon: "data" },
  ];
  const renderRow = (key: string, label: string, note: string | undefined, icon: string, onClick: () => void) => <button type="button" key={key} className="menu-row" onClick={onClick}><span className="menu-row-icon"><Icon name={icon} /></span><span className="menu-row-text"><strong>{label}</strong>{note && <small>{note}</small>}</span><b aria-hidden="true">›</b></button>;
  return <><Header eyebrow={en ? "Menu" : "메뉴"} /><main className="menu-main"><AccountCard language={language} session={session} profile={profile} onLogin={onLogin} onOpenAccount={() => onOpenSettings("profile")} />{groups.map((group) => <section className="menu-section" key={group.id}><h2>{group.title}</h2><div className="menu-card">{group.items.map((item) => renderRow(item.id, item.label, item.note, item.icon, () => onNavigate(item.id)))}</div></section>)}<section className="menu-section" key="settings"><h2>{en ? "Settings" : "설정"}</h2><div className="menu-card">{settingsItems.map((item) => renderRow(item.id, item.label, item.note, item.icon, () => onOpenSettings(item.id)))}</div></section></main></>;
}
const navItems: { id: Tab; label: string; english: string; icon: string }[] = [{ id: "home", label: "홈", english: "Home", icon: "home" }, { id: "table", label: "주기율표", english: "Table", icon: "table" }, { id: "search", label: "검색", english: "Search", icon: "search" }, { id: "quiz", label: "퀴즈", english: "Quiz", icon: "quiz" }, { id: "menu", label: "메뉴", english: "Menu", icon: "menu" }];
const GUEST_MODE_KEY = "periodic-guest-mode";
function GuestNudge({ language, onLogin, onClose }: { language: Language; onLogin: () => void; onClose: () => void }) {
  const en = language === "en";
  return <div className="sheet-backdrop nudge-backdrop" role="dialog" aria-modal="true" aria-labelledby="guest-nudge-title"><div className="nudge-card"><span className="nudge-eyebrow">{en ? "SAVED ON THIS DEVICE" : "기록 안내"}</span><h2 id="guest-nudge-title">{en ? "Your progress stays on this device." : "지금은 이 기기에만 저장되고 있어요."}</h2><p>{en ? "Sign in to keep your streak and weak elements on every device." : "로그인하면 연속 학습과 오답 기록을 다른 기기에서도 이어서 볼 수 있어요."}</p><div className="nudge-actions"><button className="primary-button" onClick={onLogin}>{en ? "Sign in" : "로그인하기"}</button><button className="secondary-button" onClick={onClose}>{en ? "Later" : "나중에 할게요"}</button></div></div></div>;
}
function noticeDate(iso: string, language: Language) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(language === "en" ? "en-US" : "ko-KR", { year: "numeric", month: "short", day: "numeric" });
}

function NoticesScreen({ language, session, onBack }: { language: Language; session: Session | null; onBack: () => void }) {
  const en = language === "en";
  const admin = isAdminEmail(session?.user?.email);
  const localMode = !isServerNotices();
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<"new" | string | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [pinned, setPinned] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      setNotices(await loadNotices());
    } catch {
      setError(en ? "Could not load notices. Please try again." : "공지사항을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const scrollToTop = () => { try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch { /* 스크롤이 막혀도 입력은 계속된다. */ } };
  const startNew = () => { setEditing("new"); setTitle(""); setBody(""); setPinned(false); setFormError(""); setConfirmDelete(null); scrollToTop(); };
  const startEdit = (notice: Notice) => { setEditing(notice.id); setTitle(notice.title); setBody(notice.body); setPinned(notice.pinned); setFormError(""); setConfirmDelete(null); scrollToTop(); };
  const cancelEdit = () => { setEditing(null); setFormError(""); };

  const save = async () => {
    const cleanTitle = title.trim();
    const cleanBody = body.trim();
    if (!cleanTitle) { setFormError(en ? "Enter a title." : "제목을 입력해 주세요."); return; }
    if (cleanTitle.length > NOTICE_TITLE_MAX) { setFormError(en ? `Keep the title under ${NOTICE_TITLE_MAX} characters.` : `제목은 ${NOTICE_TITLE_MAX}자 이내로 적어 주세요.`); return; }
    if (!cleanBody) { setFormError(en ? "Enter the notice message." : "공지 내용을 입력해 주세요."); return; }
    if (cleanBody.length > NOTICE_BODY_MAX) { setFormError(en ? `Keep the message under ${NOTICE_BODY_MAX} characters.` : `내용은 ${NOTICE_BODY_MAX}자 이내로 적어 주세요.`); return; }
    setSaving(true);
    setFormError("");
    try {
      if (editing === "new") await createNotice({ title: cleanTitle, body: cleanBody, pinned });
      else if (editing) await updateNotice(editing, { title: cleanTitle, body: cleanBody, pinned });
      setEditing(null);
      setNotices(await loadNotices());
    } catch {
      setFormError(en ? "Could not save the notice. Please try again." : "공지를 저장하지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    setBusyId(id);
    try {
      await deleteNotice(id);
      setConfirmDelete(null);
      setNotices(await loadNotices());
    } catch {
      setError(en ? "Could not delete the notice. Please try again." : "공지를 삭제하지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <Header eyebrow={en ? "Notices" : "공지사항"} language={language} onBack={onBack} />
      <main className="notices-main">
        <div className="notice-head">
          <p>{admin ? (en ? "Post news for everyone. Pinned notices stay at the top." : "모든 사용자에게 보여 줄 소식을 올려 보세요. 고정한 공지는 맨 위에 표시돼요.") : (en ? "App updates and important news from MEMORIUM." : "MEMORIUM의 새로운 소식과 중요한 안내를 확인해 보세요.")}</p>
          {admin && editing === null && <button type="button" className="notice-new-button" onClick={startNew}>{en ? "New notice" : "공지 작성"}</button>}
        </div>
        {admin && localMode && <p className="notice-mode-note">{en ? "The server is not connected. Notices you write are saved only on this device." : "서버에 연결되지 않아 작성한 공지는 이 기기에만 저장돼요."}</p>}
        {admin && editing !== null && (
          <section className="notice-editor" aria-label={en ? "Notice editor" : "공지 작성"}>
            <h2>{editing === "new" ? (en ? "New notice" : "새 공지") : (en ? "Edit notice" : "공지 수정")}</h2>
            <label className="notice-field">
              <span>{en ? "Title" : "제목"}</span>
              <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={NOTICE_TITLE_MAX} placeholder={en ? "Notice title" : "공지 제목"} disabled={saving} />
            </label>
            <label className="notice-field">
              <span>{en ? "Message" : "내용"}</span>
              <textarea value={body} onChange={(event) => setBody(event.target.value)} maxLength={NOTICE_BODY_MAX} rows={6} placeholder={en ? "Write the notice for everyone." : "공지 내용을 적어 주세요."} disabled={saving} />
            </label>
            <label className="notice-pin">
              <input type="checkbox" checked={pinned} onChange={(event) => setPinned(event.target.checked)} disabled={saving} />
              <span>
                <strong>{en ? "Pin to top" : "상단에 고정"}</strong>
                <small>{en ? "Pinned notices appear first in the list." : "고정한 공지는 목록 맨 위에 표시돼요."}</small>
              </span>
            </label>
            {formError && <p className="notice-form-error" role="alert">{formError}</p>}
            <div className="notice-editor-actions">
              <button type="button" className="notice-secondary-button" onClick={cancelEdit} disabled={saving}>{en ? "Cancel" : "취소"}</button>
              <button type="button" className="primary-button" onClick={() => void save()} disabled={saving}>{saving ? (en ? "Saving…" : "저장 중…") : (en ? "Save" : "저장")}</button>
            </div>
          </section>
        )}
        {loading ? (
          <p className="notice-state">{en ? "Loading notices…" : "공지사항을 불러오는 중…"}</p>
        ) : notices.length === 0 && !error ? (
          <div className="notice-empty">
            <b>{en ? "No notices yet" : "아직 공지사항이 없어요"}</b>
            <p>{admin ? (en ? "Use the button above to write the first notice." : "위의 ‘공지 작성’ 버튼으로 첫 공지를 올려 보세요.") : (en ? "New notices will appear here." : "새 공지가 올라오면 여기에 표시돼요.")}</p>
          </div>
        ) : (
          <>
            {error && (
              <div className="notice-state" role="alert">
                <p>{error}</p>
                <button type="button" className="notice-secondary-button" onClick={() => void load()}>{en ? "Try again" : "다시 시도"}</button>
              </div>
            )}
            {notices.length > 0 && (
              <div className="notice-list">
                {notices.map((notice) => (
                  <article key={notice.id} className={notice.pinned ? "notice-card pinned" : "notice-card"}>
                    <div className="notice-card-head">
                      {notice.pinned && <span className="notice-pin-badge">{en ? "Pinned" : "고정"}</span>}
                      <time dateTime={notice.createdAt}>{noticeDate(notice.createdAt, language)}</time>
                    </div>
                    <h3>{notice.title}</h3>
                    <p>{notice.body}</p>
                    {admin && (confirmDelete === notice.id ? (
                      <div className="notice-delete-confirm">
                        <span>{en ? "Delete this notice?" : "이 공지를 삭제할까요?"}</span>
                        <div>
                          <button type="button" className="notice-secondary-button" onClick={() => setConfirmDelete(null)} disabled={busyId === notice.id}>{en ? "Cancel" : "취소"}</button>
                          <button type="button" className="notice-danger-button" onClick={() => void remove(notice.id)} disabled={busyId === notice.id}>{busyId === notice.id ? (en ? "Deleting…" : "삭제 중…") : (en ? "Delete" : "삭제")}</button>
                        </div>
                      </div>
                    ) : (
                      <div className="notice-card-actions">
                        <button type="button" onClick={() => startEdit(notice)}>{en ? "Edit" : "수정"}</button>
                        <button type="button" className="danger" onClick={() => setConfirmDelete(notice.id)}>{en ? "Delete" : "삭제"}</button>
                      </div>
                    ))}
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </main>
    </>
  );
}

function ContactScreen({ language, session, onBack }: { language: Language; session: Session | null; onBack: () => void }) {
  const en = language === "en";
  const accountEmail = session?.user?.email ?? "";
  const [kind, setKind] = useState<InquiryKind>("bug");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [replyEmail, setReplyEmail] = useState(accountEmail);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState<"idle" | "sent" | "saved-only">("idle");
  const errorRef = useRef<HTMLParagraphElement>(null);
  const accountId = session?.user?.id ?? "";
  const [mine, setMine] = useState<SentInquiry[]>([]);
  const [mineLoading, setMineLoading] = useState(false);
  const [mineError, setMineError] = useState("");

  // 오류 문구는 화면 아래쪽에 있어서, 보내기에 실패하면 바로 보이도록 스크롤한다.
  useEffect(() => { if (error) errorRef.current?.scrollIntoView({ block: "center", behavior: "smooth" }); }, [error]);

  const reloadMine = async () => {
    if (!accountId) { setMine([]); return; }
    setMineLoading(true);
    setMineError("");
    try {
      setMine(await loadMyInquiries(accountId));
    } catch {
      // 보낸 문의 목록은 서버 설정이 끝나지 않았을 때만 실패한다. 문의 보내기는 계속 쓸 수 있다.
      setMineError(en ? "Could not load the messages you sent. Please try again." : "보낸 문의를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setMineLoading(false);
    }
  };
  useEffect(() => { void reloadMine(); }, [accountId]);

  const send = async () => {
    const cleanTitle = title.trim();
    const cleanBody = body.trim();
    const cleanReply = replyEmail.trim();
    if (!cleanTitle) { setError(en ? "Enter a title." : "제목을 입력해 주세요."); return; }
    if (cleanTitle.length > INQUIRY_TITLE_MAX) { setError(en ? `Keep the title under ${INQUIRY_TITLE_MAX} characters.` : `제목은 ${INQUIRY_TITLE_MAX}자 이내로 적어 주세요.`); return; }
    if (cleanBody.length < INQUIRY_BODY_MIN) { setError(en ? `Write at least ${INQUIRY_BODY_MIN} characters.` : `내용을 ${INQUIRY_BODY_MIN}자 이상 적어 주세요.`); return; }
    if (cleanBody.length > INQUIRY_BODY_MAX) { setError(en ? `Keep the message under ${INQUIRY_BODY_MAX} characters.` : `내용은 ${INQUIRY_BODY_MAX}자 이내로 적어 주세요.`); return; }
    if (!cleanReply) { setError(en ? "Enter the email address for a reply." : "답장 받을 이메일을 입력해 주세요."); return; }
    if (!isValidEmail(cleanReply)) { setError(en ? "Check the email address for a reply." : "답장 받을 이메일 주소 형식을 확인해 주세요."); return; }
    setSending(true);
    setError("");
    try {
      const result = await submitInquiry({ kind, title: cleanTitle, body: cleanBody, replyEmail: cleanReply, accountEmail });
      if (result.saved && accountId) void reloadMine();
      if (result.emailed) setStatus("sent");
      else if (result.saved) setStatus("saved-only");
      else setError(en ? "Could not send the message. Check your connection and try again." : "문의를 보내지 못했어요. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.");
    } catch {
      setError(en ? "Could not send the message. Check your connection and try again." : "문의를 보내지 못했어요. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.");
    } finally {
      setSending(false);
    }
  };

  const reset = () => { setTitle(""); setBody(""); setKind("bug"); setError(""); setStatus("idle"); };

  if (status !== "idle") {
    return (
      <>
        <Header eyebrow={en ? "Contact" : "문의하기"} language={language} onBack={onBack} />
        <main className="contact-main">
          <section className="contact-result" role="status">
            <span className="contact-result-icon"><Icon name="check" /></span>
            <h2>{en ? "Message sent" : "문의를 보냈어요"}</h2>
            {status === "sent" ? (
              <p>{en ? "Thank you. We will read your message and reply to the email you left." : "보내 주셔서 감사해요. 남겨 주신 이메일로 확인 후 답장드릴게요."}</p>
            ) : (
              <p>{en ? "Your message was recorded, but the email could not be confirmed. For urgent questions, write to us directly at " : "문의는 접수됐지만 이메일 발송을 확인하지 못했어요. 급한 문의는 아래 주소로 직접 보내 주세요. "}<a href={`mailto:${INQUIRY_EMAIL}`}>{INQUIRY_EMAIL}</a></p>
            )}
            <button type="button" className="primary-button" onClick={reset}>{en ? "Send another message" : "새 문의 보내기"}</button>
          </section>
        </main>
      </>
    );
  }

  return (
    <>
      <Header eyebrow={en ? "Contact" : "문의하기"} language={language} onBack={onBack} />
      <main className="contact-main">
        <div className="notice-head">
          <p>{en ? "Tell us about a bug or send any other question. Your message goes to the MEMORIUM inbox by email." : "버그를 알려 주시거나 궁금한 점을 보내 주세요. 남긴 내용은 담당자 이메일로 전달돼요."}</p>
        </div>
        <div className="contact-kinds" role="radiogroup" aria-label={en ? "Inquiry type" : "문의 유형"}>
          <button type="button" role="radio" aria-checked={kind === "bug"} className={kind === "bug" ? "contact-kind active" : "contact-kind"} onClick={() => setKind("bug")} disabled={sending}>
            <span className="contact-kind-icon"><Icon name="bug" /></span>
            <span>
              <strong>{en ? "Bug report" : "버그 제보"}</strong>
              <small>{en ? "An error or something that does not work as expected" : "오류가 나거나 동작이 이상해요"}</small>
            </span>
            <span className="contact-kind-radio" aria-hidden="true"><Icon name="check" /></span>
          </button>
          <button type="button" role="radio" aria-checked={kind === "other"} className={kind === "other" ? "contact-kind active" : "contact-kind"} onClick={() => setKind("other")} disabled={sending}>
            <span className="contact-kind-icon"><Icon name="help" /></span>
            <span>
              <strong>{en ? "Other inquiry" : "기타 문의"}</strong>
              <small>{en ? "How to use the app, ideas, or any other question" : "사용법, 건의, 그 밖의 질문이 있어요"}</small>
            </span>
            <span className="contact-kind-radio" aria-hidden="true"><Icon name="check" /></span>
          </button>
        </div>
        <section className="contact-form">
          <label className="notice-field">
            <span>{en ? "Title" : "제목"}</span>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={INQUIRY_TITLE_MAX}
              placeholder={kind === "bug" ? (en ? "Example: The quiz does not move to the next question" : "예: 퀴즈 답을 골랐는데 다음 문제로 넘어가지 않아요") : (en ? "Example: I want to move my record to a new phone" : "예: 학습 기록을 다른 기기로 옮기고 싶어요")}
              disabled={sending}
            />
          </label>
          <label className="notice-field">
            <span>{en ? "Details" : "내용"}</span>
            <textarea
              value={body}
              onChange={(event) => setBody(event.target.value)}
              maxLength={INQUIRY_BODY_MAX}
              rows={6}
              placeholder={kind === "bug" ? (en ? "What did you try to do, and what happened instead?" : "하려던 일과 실제로 화면에 나타난 문제를 적어 주세요.") : (en ? "Write your question or suggestion in detail." : "궁금한 점이나 건의할 내용을 자세히 적어 주세요.")}
              disabled={sending}
            />
          </label>
          <label className="notice-field">
            <span>{en ? "Email for a reply (required)" : "답장 받을 이메일 (필수)"}</span>
            <input
              type="email"
              inputMode="email"
              autoComplete="email"
              required
              aria-required="true"
              value={replyEmail}
              onChange={(event) => setReplyEmail(event.target.value)}
              placeholder="you@example.com"
              disabled={sending}
            />
          </label>
          {error && <p ref={errorRef} className="notice-form-error" role="alert">{error}</p>}
          <button type="button" className="primary-button" onClick={() => void send()} disabled={sending}>{sending ? (en ? "Sending…" : "보내는 중…") : (en ? "Send message" : "문의 보내기")}</button>
          <p className="contact-note">{en ? "Your message is delivered to the MEMORIUM inbox by email." : "문의 내용은 담당자 이메일로 전달돼요."}</p>
        </section>
        {accountId ? (
          <section className="contact-history" aria-label={en ? "My inquiries" : "보낸 문의"}>
            <div className="contact-history-head">
              <h2>{en ? "My inquiries" : "보낸 문의"}</h2>
              <small>{en ? "Messages sent from this account" : "이 계정으로 보낸 문의"}</small>
            </div>
            {mineLoading ? (
              <p className="notice-state">{en ? "Loading your messages…" : "보낸 문의를 불러오는 중…"}</p>
            ) : mineError ? (
              <div className="notice-state" role="alert">
                <p>{mineError}</p>
                <button type="button" className="notice-secondary-button" onClick={() => void reloadMine()}>{en ? "Try again" : "다시 시도"}</button>
              </div>
            ) : mine.length === 0 ? (
              <div className="notice-empty">
                <b>{en ? "No inquiries sent yet" : "보낸 문의가 없어요"}</b>
                <p>{en ? "Messages you send while signed in will appear here." : "로그인한 상태로 보낸 문의는 여기에 모여요."}</p>
              </div>
            ) : (
              <div className="inquiry-list">
                {mine.map((item) => (
                  <article key={item.id} className="inquiry-card">
                    <div className="inquiry-card-head">
                      <span className={item.kind === "bug" ? "inquiry-kind bug" : "inquiry-kind"}>{item.kind === "bug" ? (en ? "Bug report" : "버그 제보") : (en ? "Other inquiry" : "기타 문의")}</span>
                      <time dateTime={item.createdAt}>{noticeDate(item.createdAt, language)}</time>
                    </div>
                    <h3>{item.title}</h3>
                    <p>{item.body}</p>
                  </article>
                ))}
              </div>
            )}
          </section>
        ) : (
          <p className="contact-history-hint">{en ? "Sign in to see the messages you sent here." : "로그인하면 여기서 보낸 문의를 다시 볼 수 있어요."}</p>
        )}
      </main>
    </>
  );
}
function ErrorToast({ message, language, onClose }: { message: string; language: Language; onClose: () => void }) {
  const en = language === "en";
  return <div className="error-toast" role="alert"><span className="error-toast-icon" aria-hidden="true">!</span><div className="error-toast-copy"><strong>{en ? "Something went wrong" : "문제가 생겼어요"}</strong><p>{message}</p></div><div className="error-toast-actions"><button type="button" className="error-toast-retry" onClick={() => window.location.reload()}>{en ? "Reload" : "새로고침"}</button><button type="button" className="error-toast-close" onClick={onClose} aria-label={en ? "Dismiss" : "닫기"}><Icon name="close" /></button></div></div>;
}
export default function App() { const [session, setSession] = useState<Session | null>(null); const [profile, setProfile] = useState<Profile | null>(null); const [recovery, setRecovery] = useState(() => authRecoveryInUrl || (typeof window !== "undefined" && window.location.hash.includes("type=recovery"))); const [authLinkError, setAuthLinkError] = useState<AuthLinkError | null>(() => readAuthLinkError()); const [authLoading, setAuthLoading] = useState(true); const [tab, setTab] = useState<Tab>("home"); const [settingsFocus, setSettingsFocus] = useState<SettingsSection | null>(null); const [selected, setSelected] = useState<ElementData | null>(null); const [reviewOnly, setReviewOnly] = useState(false); const [flashcards, setFlashcards] = useState(false); const [quizConfig, setQuizConfig] = useState<QuizConfig | null>(null); const [state, setState] = useState<StudyState>(() => emptyState("guest")); const [storageReady, setStorageReady] = useState(false); const currentOwnerRef = useRef<string>("guest"); const ownerGateRef = useRef(createOwnerGate()); const [onboarding, setOnboarding] = useState<OnboardingState>(() => ({ ...defaultOnboarding })); const [tourOpen, setTourOpen] = useState(false); const [askOpen, setAskOpen] = useState(false); const [celebrate, setCelebrate] = useState<"learned" | "correct" | null>(null); const firstSuccessArmedRef = useRef(false); const prevAllDoneRef = useRef(false); const [legacyPrompt, setLegacyPrompt] = useState<{ canAdopt: boolean; notice: "corrupt" | "future-schema" | "guest-exists" | "write-failed" | "" } | null>(null); const [syncError, setSyncError] = useState(""); const [authOpen, setAuthOpen] = useState(false); const [nudge, setNudge] = useState(false); const [guestMode, setGuestMode] = useState(() => { try { return localStorage.getItem(GUEST_MODE_KEY) === "1"; } catch { return false; } }); useEffect(() => { try { localStorage.setItem(GUEST_MODE_KEY, guestMode ? "1" : "0"); } catch {} }, [guestMode]); useEffect(() => { if (authLinkError) clearAuthLinkErrorFromUrl(); }, [authLinkError]); const [notifyPermission, setNotifyPermission] = useState<NotificationPermission | "unsupported">(() => (typeof Notification === "undefined" ? "unsupported" : Notification.permission)); const requestNotifyPermission = async (): Promise<boolean> => { if (typeof Notification === "undefined") return false; try { const result = await Notification.requestPermission(); setNotifyPermission(result); return result === "granted"; } catch { return false; } }; useEffect(() => { const s = state.settings; if (!s.dailyReminder && !s.reviewReminder) return; if (typeof Notification === "undefined" || Notification.permission !== "granted") return; const en = s.language === "en"; const tick = () => { const now = new Date(); const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`; if (hhmm < s.reminderTime) return; const today = dateKey(); const storageKey = `periodic-table-memorizer:reminder:${state.ownerId}`; try { if (localStorage.getItem(storageKey) === today) return; localStorage.setItem(storageKey, today); } catch { /* 저장이 막혀도 알림은 계속 시도한다. */ } const learnedToday = state.sessions.filter((item) => item.date === today).reduce((sum, item) => sum + item.learned, 0) + state.studyDays.filter((item) => item.date === today).reduce((sum, item) => sum + item.learned, 0); const messages: string[] = []; if (s.dailyReminder && learnedToday < s.dailyGoal) messages.push(en ? `Today’s goal: ${Math.min(learnedToday, s.dailyGoal)} / ${s.dailyGoal} elements. Keep going!` : `오늘 목표 ${Math.min(learnedToday, s.dailyGoal)}/${s.dailyGoal}개를 아직 채우지 않았어요.`); if (s.reviewReminder && state.wrong.length > 0) messages.push(en ? `${state.wrong.length} wrong answers are waiting for review.` : `오답 ${state.wrong.length}개가 복습을 기다리고 있어요.`); if (messages.length === 0) return; try { new Notification(en ? "MEMORIUM study reminder" : "MEMORIUM 학습 알림", { body: messages.join(" "), tag: "memorium-reminder" }); } catch { /* 알림 표시가 막혀도 학습은 계속된다. */ } }; tick(); const timer = window.setInterval(tick, 30_000); return () => window.clearInterval(timer); }, [state.settings.dailyReminder, state.settings.reviewReminder, state.settings.reminderTime, state.settings.dailyGoal, state.settings.language, state.ownerId, state.sessions, state.studyDays, state.wrong.length]); const applyOwner = (ownerId: string): OwnerToken => { const token = ownerGateRef.current.begin(ownerId); currentOwnerRef.current = ownerId; setStorageReady(false); setState(emptyState(ownerId)); const loaded = loadOwnerState(ownerId); const nextOnboarding = loadOnboarding(ownerId); if (!nextOnboarding.firstSuccessSeen && (loaded.state.learned.length > 0 || loaded.state.quizAttempts > 0 || loaded.state.correctAnswers > 0)) { nextOnboarding.firstSuccessSeen = true; saveOnboarding(ownerId, nextOnboarding); } firstSuccessArmedRef.current = !nextOnboarding.firstSuccessSeen; if (ownerGateRef.current.isCurrent(token)) { setOnboarding(nextOnboarding); setTourOpen(false); setCelebrate(null); setState(loaded.state); setStorageReady(loaded.writable); } return token; };
  const markFirstSuccessSeen = () => setOnboarding((current) => { if (current.firstSuccessSeen) return current; const next = { ...current, firstSuccessSeen: true }; saveOnboarding(currentOwnerRef.current, next); return next; });
const updateLegacyPrompt = () => { const storage = browserStorage(); if (!storage) return; const record = readMigrationRecord(storage); if (!record || record.schema !== 1 || record.status !== "copied" || record.legacyDecision) { setLegacyPrompt(null); return; } const result = readLegacyAdoptable(storage); if (result.ok) { setLegacyPrompt({ canAdopt: true, notice: "" }); return; } if (result.reason === "corrupt") setLegacyPrompt({ canAdopt: false, notice: "corrupt" }); else if (result.reason === "future-schema") setLegacyPrompt({ canAdopt: false, notice: "future-schema" }); else if (result.reason === "guest-exists") setLegacyPrompt({ canAdopt: false, notice: "guest-exists" }); else setLegacyPrompt(null); };
const adoptLegacyData = () => { const storage = browserStorage(); if (!storage) { setLegacyPrompt((p) => p ? { ...p, canAdopt: false, notice: "write-failed" } : p); return; } const result = readLegacyAdoptable(storage); if (!result.ok) { updateLegacyPrompt(); return; } const adopted = normalizeStudyState(result.data as Partial<StudyState>, "guest"); if (!writeOwnedStore(storage, adopted)) { setLegacyPrompt((p) => p ? { ...p, canAdopt: false, notice: "write-failed" } : p); return; } recordLegacyDecision(storage, "adopt"); setLegacyPrompt(null); applyOwner("guest"); };
const keepLegacyData = () => { const storage = browserStorage(); if (storage) recordLegacyDecision(storage, "keep"); setLegacyPrompt(null); };
const deleteLegacyData = () => { const storage = browserStorage(); if (storage) { clearLegacySnapshot(storage); recordLegacyDecision(storage, "delete"); } setLegacyPrompt(null); };
useEffect(() => { const storage = browserStorage(); if (!storage) return; migrateLegacyStorage(storage); updateLegacyPrompt(); }, []);
useEffect(() => { if (storageReady && state.ownerId === currentOwnerRef.current && state.reviewSchema <= REVIEW_SCHEMA.version) { const storage = browserStorage(); if (storage) writeOwnedStore(storage, state); } document.documentElement.dataset.motion = String(state.settings.motion && !state.settings.reducedMotion); document.documentElement.dataset.theme = resolveTheme(state.settings.theme); document.querySelector('meta[name="theme-color"]')?.setAttribute("content", resolveTheme(state.settings.theme) === "light" ? "#f5f5f7" : "#000000"); document.documentElement.dataset.language = state.settings.language; document.documentElement.dataset.fontSize = state.settings.fontSize; document.documentElement.dataset.contrast = state.settings.highContrast ? "high" : "normal"; document.documentElement.dataset.navLabels = state.settings.navIconsOnly ? "off" : "on"; document.documentElement.lang = state.settings.language; }, [state, storageReady]);
  // 시스템 테마를 고른 경우 운영체제 색상이 바뀌면 즉시 따라간다.
  useEffect(() => { if (state.settings.theme !== "system") return; const media = window.matchMedia("(prefers-color-scheme: light)"); const apply = () => { document.documentElement.dataset.theme = media.matches ? "light" : "dark"; }; apply(); media.addEventListener("change", apply); return () => media.removeEventListener("change", apply); }, [state.settings.theme]);
  // 설정 화면을 열면 항상 맨 위부터 보여 준다. 메뉴에서 아래로 스크롤한 위치가 남지 않게 한다.
  useEffect(() => { if (tab !== "menu" || !settingsFocus) return; try { window.scrollTo(0, 0); } catch { /* 스크롤이 막혀도 화면은 열린다. */ } }, [tab, settingsFocus]); useEffect(() => { let mounted = true; const gate = ownerGateRef.current; const loadSession = async () => { if (!supabase) { if (mounted) { applyOwner("guest"); setAuthLoading(false); } return; } const { data } = await supabase.auth.getSession(); if (!mounted) return; setSession(data.session); if (data.session?.user) { const token = applyOwner(data.session.user.id); if (recovery) { setAuthLoading(false); return; } try { const nextProfile = await ensureProfile(data.session.user); if (!mounted || !gate.isCurrent(token)) return; setProfile(nextProfile); const remote = await loadRemoteLearningState(); if (!mounted || !gate.isCurrent(token)) return; if (remote?.hasData) { firstSuccessArmedRef.current = false; markFirstSuccessSeen(); setState((current) => ({ ...current, ownerId: current.ownerId, learned: remote.learned, wrong: remote.wrong, mastery: remote.mastery, sessions: remote.sessions, correctAnswers: remote.correctAnswers, totalAnswers: remote.totalAnswers, quizAttempts: remote.quizAttempts, xp: remote.xp, achievements: [...new Set([...current.achievements, ...(remote.learned.length >= 10 ? ["ten"] : []), ...(remote.learned.length >= 59 ? ["half"] : [])])] })); } } catch (error) { if (!mounted || !gate.isCurrent(token)) return; setProfile(null); setSyncError(error instanceof Error ? "학습 기록을 불러오지 못했어요. 이 기기에서 계속 학습할 수 있어요." : "학습 기록을 불러오지 못했어요."); } if (mounted && gate.isCurrent(token)) setAuthLoading(false); } else { setProfile(null); applyOwner("guest"); setAuthLoading(false); } }; void loadSession(); const subscription = supabase ? supabase.auth.onAuthStateChange((event, nextSession) => { setSession(nextSession); if (event === "PASSWORD_RECOVERY") { setRecovery(true); setAuthLoading(false); return; } if (event === "SIGNED_OUT" || !nextSession?.user) { setRecovery(false); setProfile(null); applyOwner("guest"); setAuthLoading(false); return; } if (!["SIGNED_IN", "USER_UPDATED"].includes(event) || recovery) return; const token = applyOwner(nextSession.user.id); setAuthLoading(true); window.setTimeout(() => { void ensureProfile(nextSession.user).then(async (nextProfile) => { if (!mounted || !gate.isCurrent(token)) return; setProfile(nextProfile); const remote = await loadRemoteLearningState(); if (!mounted || !gate.isCurrent(token)) return; if (remote?.hasData) { firstSuccessArmedRef.current = false; markFirstSuccessSeen(); setState((current) => ({ ...current, ownerId: current.ownerId, learned: remote.learned, wrong: remote.wrong, mastery: remote.mastery, sessions: remote.sessions, correctAnswers: remote.correctAnswers, totalAnswers: remote.totalAnswers, quizAttempts: remote.quizAttempts, xp: remote.xp })); } }).catch(() => { if (!mounted || !gate.isCurrent(token)) return; setProfile(null); setSyncError("학습 기록 동기화에 실패했어요. 잠시 후 다시 시도해 주세요."); }).finally(() => { if (mounted && gate.isCurrent(token)) setAuthLoading(false); }); }, 0); }) : null; return () => { mounted = false; subscription?.data.subscription.unsubscribe(); }; }, [recovery]); useEffect(() => { if (session && profile) { setAuthOpen(false); setNudge(false); } }, [session, profile]); const [offline, setOffline] = useState(() => typeof navigator !== "undefined" && !navigator.onLine); useEffect(() => { const update = () => setOffline(!navigator.onLine); window.addEventListener("online", update); window.addEventListener("offline", update); return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); }; }, []); const learned = useMemo(() => new Set(state.learned), [state.learned]); const wrong = useMemo(() => state.wrong.map((n) => elements[n - 1]).filter(Boolean), [state.wrong]); const streak = useMemo(() => { let count = 0; const cursor = new Date(); while (studiedOn(state, dateKey(cursor))) { count++; cursor.setDate(cursor.getDate() - 1); } return count; }, [state.sessions, state.studyDays]);   const setLearned = (element: ElementData, value: boolean) => { const todayKey = dateKey();
    setState((s) => {
      if (s.learned.includes(element.number) === value) return s;
      const learned = value ? [...new Set([...s.learned, element.number])] : s.learned.filter((n) => n !== element.number);
      const achievements = value ? awardLearnAchievements(s.achievements, learned.length) : s.achievements;
      const review = value ? ensureReviewCard(s.review, element.number, todayKey) : removeReviewCard(s.review, element.number);
      return { ...s, learned, review, studyDays: bumpStudyDay(s.studyDays, todayKey, value ? 1 : -1), achievements, xp: s.xp + (value ? 2 : 0) };
    });
    if (session && profile) void setElementLearned(element.number, value).catch(() => setSyncError(value ? "학습 완료 기록을 서버에 저장하지 못했어요." : "학습 해제 기록을 서버에 저장하지 못했어요."));
  };
  // 다른 화면으로 넘어갈 때 이전 화면의 스크롤 위치가 남지 않게 맨 위부터 보여 준다.
  const setTabSafe = (next: Tab) => { try { window.scrollTo(0, 0); } catch { /* 스크롤이 막혀도 화면은 바뀐다. */ } setTab(next); setSettingsFocus(null); if (next !== "quiz") { setReviewOnly(false); setFlashcards(false); setQuizConfig(null); } }; const recordAnswer = (element: ElementData, correct: boolean, mode: QuizMode, answer: string, kind: QuestionKind, sessionId: string, reviewMode = false) => { const todayKey = dateKey(); setState((s) => { const old = s.mastery[String(element.number)] || { correct: 0, attempts: 0 }; const mastery = { ...s.mastery, [String(element.number)]: { correct: old.correct + (correct ? 1 : 0), attempts: old.attempts + 1, lastAnswered: todayKey } }; const achievements = reviewMode ? s.achievements : awardLearnAchievements(s.achievements, learnedCountAfter(s.learned, element.number, correct)); const reviewCards = applyAnswer(s.review, element.number, correct ? "correct" : "wrong", todayKey); const reviewDay = reviewMode ? recordReviewAnswer(s.reviewDay, element.number, todayKey) : s.reviewDay; return { ...s, mastery, achievements, review: reviewCards, reviewDay, totalAnswers: s.totalAnswers + 1, correctAnswers: s.correctAnswers + (correct ? 1 : 0), wrong: correct ? s.wrong.filter((n) => n !== element.number) : s.wrong.includes(element.number) ? s.wrong : [element.number, ...s.wrong], learned: correct ? [...new Set([...s.learned, element.number])] : s.learned }; }); if (!reviewMode && session && profile) void recordQuizAnswer({ eventId: newEventId(), element, questionKind: kind, answer, mode, sessionId }).catch((err) => { setSyncError("학습 기록을 서버에 저장하지 못했어요. 오프라인 기록은 이 기기에 보관됩니다."); }); }; const finishQuiz = (result: QuizResultData, sessionId: string, reviewMode = false) => {
    // 복습 퀴즈는 XP·세션·퀴즈 횟수·업적을 남기지 않는다. 답변은 recordAnswer에서 이미 저장됐다.
    if (reviewMode) return;
    if (!session && state.settings.loginNudge && registerQuizCompletion()) window.setTimeout(() => setNudge(true), 700); if (session && profile) void completeStudySession(sessionId).catch(() => setSyncError("학습 세션 완료를 서버에 저장하지 못했어요.")); setState((s) => { const achievements = [...s.achievements]; if (!achievements.includes("first")) achievements.push("first"); if (result.mode === "test" && result.score === result.total && !achievements.includes("perfect")) achievements.push("perfect"); return { ...s, quizAttempts: s.quizAttempts + 1, xp: s.xp + result.xp, achievements, sessions: [...s.sessions, { id: sessionId, date: dateKey(), score: result.score, total: result.total, learned: result.score, mode: result.mode, xp: result.xp }].slice(-60) }; }); };  // 복습 화면에 있는 동안 날짜가 바뀌면(자정 넘김) 목표를 다시 잡을 수 있게 날짜를 갱신한다.
  const [reviewDayKey, setReviewDayKey] = useState(() => dateKey());
  useEffect(() => {
    if (tab !== "review") return;
    const sync = () => setReviewDayKey((current) => { const next = dateKey(); return next === current ? current : next; });
    const onVisible = () => { if (document.visibilityState === "visible") sync(); };
    sync();
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", onVisible);
    const timer = window.setInterval(sync, 60_000);
    return () => {
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(timer);
    };
  }, [tab]);

  // 오늘의 복습 목표를 하루 한 번 고정한다. 이미 있으면 다시 선정하지 않는다.
  useEffect(() => {
    if (tab !== "review" || reviewDayKey !== dateKey()) return;
    setState((s) => {
      // 미래 스키마 데이터는 해석하지 않고 그대로 둔다.
      if (s.reviewSchema > REVIEW_SCHEMA.version) return s;
      if (s.reviewDay?.date === reviewDayKey && Array.isArray(s.reviewDay.targets) && s.reviewDay.targets.length > 0) return s;
      const pick = selectReviewTargets({ review: s.review, wrong: s.wrong, todayKey: reviewDayKey, reviewSchema: s.reviewSchema, limit: s.settings.reviewLimit || DEFAULT_REVIEW_LIMIT });
      const targets = [...pick.overdue, ...pick.dueToday, ...pick.unlearnedWrong];
      // 목표가 없으면 기록을 만들지 않는다. 상태가 그대로라 업데이트 루프도 없다.
      if (targets.length === 0) return s;
      return { ...s, reviewDay: setReviewTargets(s.reviewDay, targets, reviewDayKey) };
    });
  }, [tab, reviewDayKey, state.reviewDay?.date]);

  const lang = state.settings.language;
  const enLang = lang === "en";
  const changeOnboarding = (updater: (current: OnboardingState) => OnboardingState) => setOnboarding((current) => { const next = updater(current); if (next === current) return current; saveOnboarding(currentOwnerRef.current, next); return next; });
  const dismissHotspot = (id: string) => changeOnboarding((c) => (c.hotspotsDismissed.includes(id) ? c : { ...c, hotspotsDismissed: [...c.hotspotsDismissed, id] }));
  const markFlipped = () => changeOnboarding((c) => (c.flippedCard ? c : { ...c, flippedCard: true }));
  // 온보딩 투어가 끝나면 로그인과 복습 알림을 한 번 묻는다.
  const closeTour = () => { setTourOpen(false); const shouldAsk = !onboarding.postAskDone && !recovery; changeOnboarding((c) => (c.tourDone ? c : { ...c, tourDone: true })); if (shouldAsk) setAskOpen(true); };
  const closeAsk = () => { setAskOpen(false); changeOnboarding((c) => (c.postAskDone ? c : { ...c, postAskDone: true })); };
  // 주기율표를 한 번이라도 열면 체크리스트 항목을 완료로 표시한다.
  useEffect(() => { if (tab === "table" && storageReady) changeOnboarding((c) => (c.visitedTable ? c : { ...c, visitedTable: true })); }, [tab, storageReady]);
  // 첫 성공 축하: 새 사용자에게만 한 번 보여 준다.
  useEffect(() => {
    if (!storageReady || !firstSuccessArmedRef.current || onboarding.firstSuccessSeen) return;
    if (state.learned.length > 0 || state.correctAnswers > 0) {
      firstSuccessArmedRef.current = false;
      setCelebrate(state.learned.length > 0 ? "learned" : "correct");
      changeOnboarding((c) => (c.firstSuccessSeen ? c : { ...c, firstSuccessSeen: true }));
    }
  }, [storageReady, onboarding.firstSuccessSeen, state.learned.length, state.correctAnswers]);
  // 첫 방문이면 홈에서 스포트라이트 투어를 자동으로 연다.
  useEffect(() => {
    if (!storageReady || onboarding.tourDone || tourOpen || tab !== "home" || authOpen || legacyPrompt) return;
    const timer = window.setTimeout(() => setTourOpen(true), 650);
    return () => window.clearTimeout(timer);
  }, [storageReady, onboarding.tourDone, tourOpen, tab, authOpen, legacyPrompt]);
  const checklistTasks: ChecklistTask[] = [
    { id: "table", title: enLang ? "Look around the periodic table" : "주기율표 둘러보기", hint: enLang ? "Open the table and tap an element." : "주기율표를 열고 원소를 눌러 보세요.", icon: "table", done: onboarding.visitedTable, onGo: () => setTabSafe("table") },
    { id: "card", title: enLang ? "Flip an element card" : "원소 카드 뒤집기", hint: enLang ? "Tap a card to see the back." : "카드를 눌러 뒷면을 확인해 보세요.", icon: "cards", done: onboarding.flippedCard, onGo: () => { setTabSafe("quiz"); setFlashcards(true); } },
    { id: "learn", title: enLang ? "Learn 1 element" : "원소 1개 암기하기", hint: enLang ? "Mark an element as learned." : "원소를 ‘암기했어요’로 표시해 보세요.", icon: "circleCheck", done: state.learned.length > 0, onGo: () => setTabSafe("table") },
    { id: "quiz", title: enLang ? "Finish your first quiz" : "첫 퀴즈 풀기", hint: enLang ? "Try a short set of questions." : "짧은 문제 세트로 실력을 확인해 보세요.", icon: "quiz", done: state.quizAttempts > 0, onGo: () => setTabSafe("quiz") },
  ];
  const allTasksDone = checklistTasks.every((task) => task.done);
  // 모든 항목을 마치면 체크리스트를 한 번 접어 준다.
  useEffect(() => {
    if (allTasksDone && !prevAllDoneRef.current && !onboarding.checklistCollapsed && storageReady) changeOnboarding((c) => ({ ...c, checklistCollapsed: true }));
    prevAllDoneRef.current = allTasksDone;
  }, [allTasksDone, storageReady]);
  const tourSteps: TourStep[] = enLang ? [
    { id: "progress", selector: '[data-tour="home-progress"]', icon: "flag", title: "See your progress", body: "Check learned elements, today’s goal, and your weekly streak here." },
    { id: "path", selector: '[data-tour="home-path"]', icon: "compass", title: "Today’s learning path", body: "Explore, memorize, then review. Follow these three steps each day." },
    { id: "table", selector: '[data-tour="nav-table"]', icon: "table", title: "Periodic table", body: "Browse all 118 elements by group colour. Tap one to learn more.", prefer: "top" },
    { id: "quiz", selector: '[data-tour="nav-quiz"]', icon: "quiz", title: "Cards and quiz", body: "Learn with element cards, then check yourself with a quiz. Missed elements go to review.", prefer: "top" },
    { id: "more", selector: '[data-tour="nav-more"]', icon: "more", title: "Menu", body: "Review, stats, notices, contact, and settings are all inside Menu.", prefer: "top" },
  ] : [
    { id: "progress", selector: '[data-tour="home-progress"]', icon: "flag", title: "진행률을 한눈에", body: "배운 원소 수, 오늘의 목표, 이번 주 연속 학습을 여기서 확인해요." },
    { id: "path", selector: '[data-tour="home-path"]', icon: "compass", title: "오늘의 학습 루트", body: "탐색 → 암기 → 복습 순서로 하루 학습을 이어가요." },
    { id: "table", selector: '[data-tour="nav-table"]', icon: "table", title: "주기율표", body: "118개 원소를 분류 색과 함께 둘러보고, 눌러서 자세히 배워요.", prefer: "top" },
    { id: "quiz", selector: '[data-tour="nav-quiz"]', icon: "quiz", title: "카드와 퀴즈", body: "원소 카드로 익히고 퀴즈로 확인해요. 틀린 원소는 자동으로 복습 목록에 들어가요.", prefer: "top" },
    { id: "more", selector: '[data-tour="nav-more"]', icon: "more", title: "메뉴", body: "복습, 오답, 통계, 공지사항, 문의하기, 설정은 메뉴 안에 모여 있어요.", prefer: "top" },
  ];
  const coachmark = (() => {
    if (!onboarding.tourDone || !storageReady || tourOpen || askOpen || celebrate || selected) return null;
    const seen = onboarding.coachSeen;
    if (tab === "home" && !seen.includes("home-goal")) return { id: "home-goal", target: '[data-tour="daily-goal"]', icon: "target", title: enLang ? "Today’s goal" : "오늘의 목표", body: enLang ? "Reach your daily goal to keep your learning streak. You can change it in Settings." : "매일 학습 목표를 채우면 연속 학습이 이어져요. 목표는 설정에서 바꿀 수 있어요." };
    if (tab === "table" && !seen.includes("table-cell")) return { id: "table-cell", target: '[data-tour="table-cell"]', icon: "table", title: enLang ? "Open an element" : "원소 자세히 보기", body: enLang ? "Tap an element to see its details. Mark it learned when you remember it." : "원소를 누르면 상세 정보가 열려요. 기억했으면 ‘암기했어요’로 표시해 보세요." };
    if (tab === "quiz" && !flashcards && !quizConfig && !seen.includes("quiz-flashcard")) return { id: "quiz-flashcard", target: '[data-tour="flashcard-launch"]', icon: "cards", title: enLang ? "Learn with cards first" : "카드로 먼저 익히기", body: enLang ? "Flip cards to learn each element, then check yourself with a quiz." : "카드를 뒤집어 원소를 익힌 뒤 퀴즈로 확인해 보세요." };
    if (tab === "review" && !seen.includes("review-tip")) return { id: "review-tip", target: '[data-tour="review-tip"]', icon: "bulb", title: enLang ? "How review works" : "복습 방식", body: enLang ? "Right answers wait longer. Wrong answers come back tomorrow." : "맞히면 다음 복습일이 뒤로 밀리고, 틀리면 내일 다시 나와요." };
    return null;
  })();
  const guide = <OnboardingChecklist language={lang} tasks={checklistTasks} collapsed={onboarding.checklistCollapsed} onToggle={() => changeOnboarding((c) => ({ ...c, checklistCollapsed: !c.checklistCollapsed }))} onStartTour={() => setTourOpen(true)} />;
  const reset = () => { setState({ ...emptyState(currentOwnerRef.current), settings: state.settings }); };
  // 내보낸 JSON 파일을 읽어 현재 기기의 기록을 바꾼다. 소유자(ownerId)는 항상 현재 사용자로 유지한다.
  const importStudyData = (data: Record<string, unknown>): boolean => {
    if (!readStudyBackup(data)) return false;
    try {
      // 학습 기록만 불러오고 화면·언어 설정은 지금 값을 유지한다.
      setState((current) => ({ ...normalizeStudyState(data as Partial<StudyState>, currentOwnerRef.current), settings: current.settings }));
      return true;
    } catch {
      return false;
    }
  };
  const leaveAccount = () => { setSession(null); setProfile(null); setGuestMode(true); setAuthOpen(false); setNudge(false); applyOwner("guest"); }; const signOutNow = () => { void signOut().then(leaveAccount).catch(() => { leaveAccount(); setSyncError("로그아웃하지 못했어요. 잠시 후 다시 시도해 주세요."); }); };
  const deleteAccountNow = () => { void deleteAccount().then(() => { const storage = browserStorage(); const ownerId = session?.user?.id; if (storage && ownerId && isValidOwnerId(ownerId)) clearOwnedStore(storage, ownerId); leaveAccount(); }).catch((error) => { setSyncError(isDeleteAccountUnavailable(error) ? "회원탈퇴 기능이 아직 서버에 준비되지 않았어요. 관리자가 DB 함수를 먼저 적용해야 해요." : "회원탈퇴를 처리하지 못했어요. 잠시 후 다시 시도해 주세요."); }); }; // 복습 퀴즈: 오늘 목표에서 아직 답하지 않은 원소만 낸다. 목표 목록은 다시 선정하지 않는다.
  const startReviewQuiz = (numbers: number[]) => {
    const numbersInRange = numbers.filter((number) => Number.isInteger(number) && number >= 1 && number <= 118);
    const pool = numbersInRange.map((number) => elements[number - 1]).filter(Boolean);
    if (pool.length === 0) return;
    setReviewOnly(false);
    setQuizConfig({ mode: "learn", count: pool.length, answerMode: "choice", difficulty: "normal", sessionId: newEventId(), review: true, numbers: pool.map((element) => element.number) });
    setTab("quiz");
  };
  // Quiz의 restart effect가 pool 참조를 의존하므로 목록이 있는 퀴즈는 quizConfig가 그대로인 동안 pool도 그대로 둔다.
  const quizNumbersPool = useMemo(
    () => (quizConfig?.numbers ? quizConfig.numbers.map((number) => elements[number - 1]).filter(Boolean) : null),
    [quizConfig],
  );
  const navIndex = (() => { const found = navItems.findIndex((item) => item.id === tab); return found >= 0 ? found : Math.max(0, navItems.findIndex((item) => item.id === "menu")); })();
  const quizPool = quizNumbersPool ?? (reviewOnly ? wrong : elements); const renderSettings = (page: SettingsSection | null) => <Settings syncError={syncError} settings={state.settings} state={state} onSettings={(next) => setState((s) => ({ ...s, settings: { ...s.settings, ...next } }))} onReset={reset} session={session} profile={profile} authLoading={authLoading} onProfile={setProfile} onSignOut={signOutNow} onDeleteAccount={deleteAccountNow} onLogin={() => setAuthOpen(true)} onStartTour={() => { setTabSafe("home"); window.scrollTo(0, 0); setTourOpen(true); }} onImport={importStudyData} onBack={() => setSettingsFocus(null)} page={page} notifyPermission={notifyPermission} onRequestNotify={requestNotifyPermission} />; const screens: Record<Tab, React.ReactNode> = { home: <Home state={state} onNavigate={setTabSafe} streak={streak} language={state.settings.language} guide={guide} session={session} profile={profile} onLogin={() => setAuthOpen(true)} />, menu: settingsFocus ? renderSettings(settingsFocus) : <MenuScreen language={state.settings.language} state={state} session={session} profile={profile} onNavigate={setTabSafe} onOpenSettings={(section) => setSettingsFocus(section)} onLogin={() => setAuthOpen(true)} />, table: <TableScreen onSelect={setSelected} learned={learned} language={state.settings.language} mnemonicsOpen={onboarding.mnemonicsOpen} onOpenMnemonics={() => changeOnboarding((c) => (c.mnemonicsOpen ? c : { ...c, mnemonicsOpen: true }))} />, quiz: flashcards ? <FlashcardScreen language={state.settings.language} learned={learned} settings={state.settings} onMarkLearned={setLearned} onBack={() => setFlashcards(false)} onFlip={markFlipped} /> : quizConfig ? <Quiz key={`${quizConfig.mode}-${quizConfig.count}-${quizConfig.sessionId}-${reviewOnly}-${quizConfig.review ? "review" : "quiz"}`} language={state.settings.language} pool={quizPool} mode={quizConfig.mode} count={quizConfig.count} answerMode={quizConfig.answerMode} difficulty={quizConfig.difficulty} settings={state.settings} sessionId={quizConfig.sessionId} review={quizConfig.review} onAnswer={recordAnswer} onComplete={finishQuiz} onBack={() => { const wasReview = quizConfig.review; setQuizConfig(null); if (wasReview) setTab("review"); }} /> : <QuizStart settings={state.settings} language={state.settings.language} onFlashcards={() => setFlashcards(true)} onStart={(mode, count, answerMode, _pool, difficulty) => { const sessionId = newEventId(); setQuizConfig({ mode, count, answerMode, difficulty: difficulty ?? "normal", sessionId }); }} />, wrong: <WrongAnswers language={state.settings.language} wrong={wrong} onSelect={setSelected} onStartQuiz={() => setTabSafe("quiz")} onQuiz={() => { setReviewOnly(true); const sessionId = newEventId(); setQuizConfig({ mode: "learn", count: Math.min(10, wrong.length), answerMode: "choice", difficulty: "normal", sessionId, numbers: wrong.map((element) => element.number) }); setTab("quiz"); }} onBack={() => setTabSafe("menu")} />, search: <SearchScreen language={state.settings.language} onSelect={setSelected} />, review: <ReviewHome state={state} language={state.settings.language} onStart={startReviewQuiz} onGoQuiz={() => setTabSafe("quiz")} onBack={() => setTabSafe("menu")} />, stats: <Stats language={state.settings.language} state={state} onBack={() => setTabSafe("menu")} />, ranking: <RankingScreen language={state.settings.language} session={session} xp={state.xp} onBack={() => setTabSafe("menu")} onLogin={() => setAuthOpen(true)} />, notices: <NoticesScreen language={state.settings.language} session={session} onBack={() => setTabSafe("menu")} />, contact: <ContactScreen language={state.settings.language} session={session} onBack={() => setTabSafe("menu")} />, settings: renderSettings(null) }; if (authLoading && isSupabaseConfigured) return <AppSkeleton language={state.settings.language} />; if (recovery && isSupabaseConfigured && !authLinkError) return <AuthScreen language={state.settings.language} session={session} recovery onProfile={setProfile} onRecoveryComplete={() => { setRecovery(false); if (session?.user) setAuthLoading(true); }} />; if (authOpen || authLinkError || (isSupabaseConfigured && ((!session && !guestMode) || (session && !profile)))) return <AuthScreen language={state.settings.language} session={session} linkError={authLinkError} onDismissLinkError={() => setAuthLinkError(null)} onProfile={setProfile} onClose={authOpen ? () => setAuthOpen(false) : undefined} onGuest={isSupabaseConfigured && !session ? () => { setGuestMode(true); setAuthOpen(false); } : undefined} />; return <div className="page-shell"><div className="mobile-app">{offline && <div className="offline-banner" role="status"><b>OFFLINE</b><span>{state.settings.language === "en" ? "No internet. Your record is saved on this device and will sync later." : "인터넷 연결이 끊겼어요. 학습 기록은 이 기기에 저장되고 나중에 동기화돼요."}</span></div>}<div className="screen-view" key={`${tab}-${quizConfig ? "active" : "menu"}`}>{screens[tab]}</div><nav className="bottom-nav" style={{ "--nav-index": navIndex } as React.CSSProperties} aria-label={state.settings.language === "en" ? "Main menu" : "주요 메뉴"}><span className="nav-indicator" aria-hidden="true" />{navItems.map((item) => { const active = tab === item.id || (item.id === "menu" && ["review", "wrong", "stats", "ranking", "notices", "contact", "settings"].includes(tab)); return <button key={item.id} data-tour={item.id === "menu" ? "nav-more" : `nav-${item.id}`} className={active ? "active" : ""} aria-current={active ? "page" : undefined} onClick={() => setTabSafe(item.id)}><Icon name={item.icon} /><span>{state.settings.language === "en" ? item.english : item.label}</span></button>; })}</nav>{tourOpen && <SpotlightTour open steps={tourSteps} language={lang} onClose={closeTour} />}{askOpen && <PostOnboardingAsk language={lang} startWith={session && profile ? "notify" : "login"} onLogin={() => { closeAsk(); setAuthOpen(true); }} onClose={closeAsk} />}{coachmark && <Coachmark key={coachmark.id} id={coachmark.id} target={coachmark.target} icon={coachmark.icon} title={coachmark.title} body={coachmark.body} language={lang} onDismiss={(id) => changeOnboarding((c) => (c.coachSeen.includes(id) ? c : { ...c, coachSeen: [...c.coachSeen, id] }))} />}{onboarding.tourDone && !tourOpen && !celebrate && <>{!onboarding.hotspotsDismissed.includes("nav-more") && <Hotspot id="nav-more" target='[data-tour="nav-more"]' icon="more" title={enLang ? "Menu" : "메뉴"} body={enLang ? "Ranking, review, stats, notices, contact, and settings are all in Menu." : "랭킹, 복습, 통계, 공지사항, 문의하기, 설정을 메뉴 한 번으로 볼 수 있어요."} language={lang} onDismiss={dismissHotspot} />}{tab === "search" && !onboarding.hotspotsDismissed.includes("search-box") && <Hotspot id="search-box" target='[data-tour="search-box"]' icon="search" align="start" title={enLang ? "Search tip" : "검색 팁"} body={enLang ? "Find any element by name, symbol, or atomic number." : "이름, 기호, 원자번호로 118개 원소를 바로 찾아보세요."} language={lang} onDismiss={dismissHotspot} />}{tab === "table" && !onboarding.mnemonicsOpen && !onboarding.hotspotsDismissed.includes("table-mnemonic") && <Hotspot id="table-mnemonic" target='[data-tour="mnemonic-reveal"]' icon="bulb" title={enLang ? "Memory phrases" : "두음 암기법"} body={enLang ? "Link the first sounds of each period and group to memorize faster." : "주기와 족의 첫 글자를 이어 붙여 한 번에 외워 보세요."} language={lang} onDismiss={dismissHotspot} />}</>}<FirstSuccessCelebration open={celebrate !== null} kind={celebrate ?? "learned"} language={lang} onClose={() => setCelebrate(null)} />{selected && <DetailSheet element={selected} learned={learned.has(selected.number)} language={state.settings.language} onClose={() => setSelected(null)} onLearn={() => { setLearned(selected, true); setSelected(null); }} onUnlearn={() => { setLearned(selected, false); setSelected(null); }} />}{nudge && <GuestNudge language={state.settings.language} onClose={() => { setNudge(false); dismissLoginNudge(); }} onLogin={() => { setNudge(false); dismissLoginNudge(); setAuthOpen(true); }} />}{legacyPrompt && <LegacyDataPrompt language={state.settings.language} canAdopt={legacyPrompt.canAdopt} notice={legacyPrompt.notice} onAdopt={adoptLegacyData} onKeep={keepLegacyData} onDelete={deleteLegacyData} />}{syncError && <ErrorToast message={syncError} language={state.settings.language} onClose={() => setSyncError("")} />}</div></div>; }
