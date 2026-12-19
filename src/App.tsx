import { useEffect, useMemo, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { categoryLabel, elementBySymbol, elements, periodicRows, type ElementData } from "./data";
import { detailSources, elementDetailsByNumber, type LocalizedText } from "./elementDetails";
import { AuthPanel } from "./components/AuthPanel";
import { AuthScreen } from "./components/AuthScreen";
import { AppSkeleton } from "./components/AppSkeleton";
import { LanguageSwitcher } from "./components/LanguageSwitcher";
import { LegacyDataPrompt } from "./components/LegacyDataPrompt";
import { deleteAccount, ensureProfile, isDeleteAccountUnavailable, signOut, type Profile } from "./lib/auth";
import { isSupabaseConfigured, supabase } from "./lib/supabase";
import { browserStorage, clearLegacySnapshot, clearOwnedStore, createOwnerGate, isValidOwnerId, migrateLegacyStorage, readLegacyAdoptable, readMigrationRecord, readOwnedStoreResult, recordLegacyDecision, writeOwnedStore, type OwnerToken } from "./lib/localStore";
import { completeStudySession, createStudySession, loadRemoteLearningState, setElementLearned, newEventId, recordQuizAnswer, seoulDateKey } from "./lib/learningSync";
import { dismissLoginNudge, registerQuizCompletion } from "./lib/loginNudge";
import { groupMnemonics, memoryTipFor, periodMnemonics } from "./lib/memoryTips";
import { REVIEW_SCHEMA, applyAnswer, ensureReviewCard, removeReviewCard, type ReviewMap } from "./lib/review";
import { migrateReview } from "./lib/reviewMigration";
import { DEFAULT_REVIEW_LIMIT, selectReviewTargets } from "./lib/reviewSelect";
import { normalizeReviewDay, recordReviewAnswer, setReviewTargets, type ReviewDayLog } from "./lib/reviewSession";
import { awardLearnAchievements, learnedCountAfter } from "./lib/achievements";

type Tab = "home" | "table" | "search" | "quiz" | "review" | "wrong" | "stats" | "settings";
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

const defaultSettings: SettingsState = { sound: true, motion: true, dailyGoal: 10, theme: "dark", language: "ko", quizCount: 10, hints: true, questionKind: "mixed", fontSize: "medium", reducedMotion: false };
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
function Icon({ name }: { name: string }) { const paths: Record<string, React.ReactNode> = { home: <><path d="M3 10.5 10 4l7 6.5" /><path d="M5.5 9.5V17h9V9.5" /></>, table: <><rect x="3" y="3" width="14" height="14" rx="1" /><path d="M3 8h14M8 3v14M13 3v14M3 13h14" /></>, quiz: <><circle cx="10" cy="10" r="7" /><path d="M8.2 8a2 2 0 1 1 2.4 1.9c-.6.2-.6.8-.6 1.1M10 14h.01" /></>, wrong: <><path d="M5 3h9l2 2v12H5zM13 3v3h3" /><path d="m8 10 4 4m0-4-4 4" /></>, stats: <><path d="M4 17V9m6 8V4m6 13v-6" /></>, search: <><circle cx="9" cy="9" r="5.5" /><path d="m13.4 13.4 3.1 3.1" /></>, more: <><circle cx="4" cy="10" r="1.3" /><circle cx="10" cy="10" r="1.3" /><circle cx="16" cy="10" r="1.3" /></>, settings: <><circle cx="10" cy="10" r="2.5" /><path d="M10 2.8v1.4m0 11.6v1.4M17.2 10h-1.4M4.2 10H2.8m12.3-5.1-1 1M5.9 14.1l-1 1m10.2 0-1-1M5.9 5.9l-1-1" /><circle cx="10" cy="10" r="6" /></>, bulb: <><path d="M10 3.4a4.6 4.6 0 0 0-2.7 8.3c.5.4.8 1 .8 1.6v.2h3.8v-.2c0-.6.3-1.2.8-1.6A4.6 4.6 0 0 0 10 3.4Z" /><path d="M8.4 16.3h3.2" /></>, close: <path d="m5 5 10 10m0-10L5 15" /> }; return <svg viewBox="0 0 20 20" aria-hidden="true">{paths[name]}</svg>; }
function Header({ eyebrow, streakDays, xp, language }: { eyebrow?: string; streakDays?: number; xp?: number; language?: Language }) { return <header className="app-header"><div><span>PERIODIC TABLE · ELEMENT STUDY</span><h1>{eyebrow || "원소 암기"}</h1></div><div className="header-rewards">{xp !== undefined && <b className="xp-pill">{xp} XP</b>}{streakDays !== undefined && <div className="streak"><i /> <strong>{streakDays}</strong>{language === "en" ? " day streak" : "일 연속"}</div>}<LanguageSwitcher /></div></header>; }
function ElementCell({ element, onClick, learned, language }: { element: ElementData; onClick: (e: ElementData) => void; learned: boolean; language: Language }) { const name = language === "en" ? element.english : element.name; return <button aria-label={`${element.number} ${name}`} className={`element-cell ${element.category} group-${element.group || "f"} ${learned ? "learned-cell" : ""}`} onClick={() => onClick(element)}><span className="atomic-no">{element.number}</span><strong>{element.symbol}</strong><span className="element-name">{name}</span></button>; }
function PeriodicTable({ onSelect, learned, language }: { onSelect: (e: ElementData) => void; learned: Set<number>; language: Language }) { const bySymbol = useMemo(() => new Map(elements.map((e) => [e.symbol, e])), []); return <div className="table-scroll"><div className="periodic-wrap"><div className="group-numbers">{Array.from({ length: 18 }, (_, i) => <span key={i}>{i + 1}</span>)}</div>{periodicRows.map((row, r) => <div className="period-row" key={r}>{row.map((symbol, i) => symbol ? <ElementCell key={symbol} element={bySymbol.get(symbol)!} learned={learned.has(bySymbol.get(symbol)!.number)} onClick={onSelect} language={language} /> : <span key={i} className="element-gap" />)}</div>)}<div className="series-row"><span className="series-label">{language === "en" ? "Lanthanides" : "란타넘족"}</span>{elements.slice(56, 71).map((e) => <ElementCell key={e.symbol} element={e} learned={learned.has(e.number)} onClick={onSelect} language={language} />)}</div><div className="series-row"><span className="series-label">{language === "en" ? "Actinides" : "악티늄족"}</span>{elements.slice(88, 103).map((e) => <ElementCell key={e.symbol} element={e} learned={learned.has(e.number)} onClick={onSelect} language={language} />)}</div></div></div>; }
function Home({ state, onNavigate, streak, language }: { state: StudyState; onNavigate: (tab: Tab) => void; streak: number; language: Language }) { const en = language === "en"; const learned = state.learned.length; const today = state.sessions.filter((s) => s.date === dateKey()).reduce((sum, s) => sum + s.learned, 0) + state.studyDays.filter((d) => d.date === dateKey()).reduce((sum, d) => sum + d.learned, 0); const goalDone = today >= state.settings.dailyGoal; const studiedToday = studiedOn(state, dateKey()); const exploreState = learned > 0 ? "completed" : "current"; const quizState = goalDone ? "completed" : studiedToday || learned > 0 ? "current" : "upcoming"; const reviewState = state.wrong.length && quizState === "completed" ? "current" : "upcoming"; const stepOne = en ? (exploreState === "completed" ? "Complete · Explore" : "Start here · Explore") : (exploreState === "completed" ? "완료 · 탐색" : "시작 · 탐색"); const stepTwo = en ? (quizState === "completed" ? "Complete · Learn" : quizState === "current" ? "In progress · Learn now" : "Next · Learn") : (quizState === "completed" ? "완료 · 학습" : quizState === "current" ? "진행 중 · 지금 학습" : "다음 · 학습"); const stepThree = en ? (reviewState === "current" ? "In progress · Review" : "Waiting · Review") : (reviewState === "current" ? "진행 중 · 복습" : "대기 · 복습"); return <><Header eyebrow={en ? "Element Study" : "원소 암기"} streakDays={streak} xp={state.xp} language={language} /><main><section className={`streak-panel ${goalDone ? "complete" : ""}`}><div className="streak-copy"><div><span>{en ? "Weekly learning streak" : "이번 주 연속 학습"}</span><strong>{en ? `${streak} day streak` : `${streak}일째 이어가는 중`}</strong></div><b>{goalDone ? (en ? "Completed today" : "오늘 완료") : (en ? "Learning today" : "오늘 학습 중")}</b></div><div className="week-row">{weekLabels.map((day, index) => { const d = new Date(); const offset = (d.getDay() + 6) % 7; const dayDate = new Date(d); dayDate.setDate(d.getDate() - offset + index); const done = studiedOn(state, dateKey(dayDate)); const days = en ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] : weekLabels; return <div key={day} className={done ? "done" : index === offset ? "today" : ""}><span>{done ? "✓" : ""}</span><small>{days[index]}</small></div>; })}</div></section><section className="progress-section"><div className="section-line"><div><h2>{en ? "Memory progress" : "암기 진행률"}</h2><p>{en ? `${learned} elements learned so far` : `${learned}개의 원소를 익혔어요`}</p></div><strong className="count-change">{learned} <small>/ 118</small></strong></div><div className="progress-track"><span style={{ width: `${(learned / 118) * 100}%` }} /></div><div className={`daily-goal ${goalDone ? "achieved" : ""}`}><span><b>{goalDone ? (en ? "Goal reached" : "목표 달성") : (en ? "Today’s goal" : "오늘의 목표")}</b><small>{en ? `Learn ${state.settings.dailyGoal} elements` : `원소 ${state.settings.dailyGoal}개 학습하기`}</small></span><strong>{Math.min(today, state.settings.dailyGoal)} / {state.settings.dailyGoal}</strong></div></section><section className="learning-path"><div className="section-heading"><div><h2>{en ? "Today’s learning path" : "오늘의 학습 루트"}</h2><p>{en ? "Short sessions, lasting memory" : "짧게 나누어 오래 기억하세요"}</p></div><span>{en ? "3 steps" : "3단계"}</span></div><button className={`path-step ${exploreState}`} onClick={() => onNavigate("table")}><span className="path-node">1</span><span><small>{stepOne}</small><strong>{en ? "Explore the periodic table" : "주기율표 살펴보기"}</strong><em>{en ? `${learned} elements learned` : `${learned}개 학습 완료`}</em></span><b>{en ? "Open →" : "열기 →"}</b></button><button className={`path-step ${quizState}`} onClick={() => onNavigate("quiz")}><span className="path-node">2</span><span><small>{stepTwo}</small><strong>{en ? "Memorize elements" : "원소 외우기"}</strong><em>{en ? "Instant feedback · Hints" : "즉시 피드백 · 힌트 제공"}</em></span><b>{en ? "Start →" : "시작 →"}</b></button><button className={`path-step ${reviewState}`} onClick={() => onNavigate("review")}><span className="path-node">3</span><span><small>{stepThree}</small><strong>{en ? "Review weak elements" : "취약한 원소 다시 보기"}</strong><em>{en ? `${state.wrong.length} waiting` : `${state.wrong.length}개 대기 중`}</em></span><b>{state.wrong.length ? (en ? "Review →" : "복습 →") : (en ? "None" : "없음")}</b></button></section><button className="continue-button" onClick={() => onNavigate("quiz")}><span><small>{en ? "Quick study" : "빠른 학습"}</small><strong>{en ? "Ready to memorize today’s elements?" : "오늘의 원소를 바로 외워 볼까요?"}</strong></span><b>→</b></button></main></>; }
function MnemonicBoard({ onSelect, language }: { onSelect: (e: ElementData) => void; language: Language }) { const en = language === "en"; return <section className="mnemonic-board"><div className="mnemonic-board-head"><b>{en ? "Say each period in one breath" : "두음으로 한 번에 외우기"}</b><small>{en ? "First sounds of the Korean element names, period by period. Tap a group symbol to open it." : "원소 이름의 첫 글자만 이어 붙인 암기 문장이에요. 족별 기호를 누르면 상세 정보가 열려요."}</small></div><div className="mnemonic-block"><h3>{en ? "BY PERIOD" : "주기별"}</h3>{periodMnemonics.map((row) => <div className="mnemonic-line" key={row.period}><div className="mnemonic-text"><span>{en ? row.periodEn : row.period}</span><b>{row.ko}</b></div><p className="mnemonic-symbols">{row.symbols}</p></div>)}</div><div className="mnemonic-block"><h3>{en ? "BY GROUP" : "족별"}</h3>{groupMnemonics.map((row) => <div className="mnemonic-line" key={row.key}><div className="mnemonic-text"><span>{en ? row.labelEn : row.label}</span><b>{row.phrase}</b></div><div className="mnemonic-chips">{row.symbols.map((symbol) => { const element = elementBySymbol.get(symbol); if (!element) return null; return <button type="button" key={symbol} className={`mnemonic-chip ${element.category}`} aria-label={`${element.number} ${en ? element.english : element.name}`} onClick={() => onSelect(element)}>{symbol}</button>; })}</div></div>)}</div></section>; }
function TableScreen({ onSelect, learned, language }: { onSelect: (e: ElementData) => void; learned: Set<number>; language: Language }) { const en = language === "en"; return <><Header eyebrow={en ? "Periodic Table" : "주기율표"} /><main><div className="screen-intro"><p>{en ? "Use the group colors to learn each element’s place." : "분류 색상을 보며 원소의 위치를 익혀 보세요."}</p><span>{learned.size} / 118 {en ? "learned" : "학습"}</span></div><div className="table-scroll-hint">{en ? "← Swipe to explore all 18 groups →" : "← 좌우로 밀어서 18개 족을 모두 확인하세요 →"}</div><PeriodicTable onSelect={onSelect} learned={learned} language={language} /><MnemonicBoard onSelect={onSelect} language={language} /><div className="tip"><b>{en ? "Study tip" : "학습 팁"}</b><p>{en ? "Tap an element for details, then mark it learned when you remember it." : "원소를 눌러 상세 정보를 확인하고, 기억했으면 학습 완료로 표시해 보세요."}</p></div></main></>; }
function SearchScreen({ language, onSelect }: { language: Language; onSelect: (e: ElementData) => void }) { const en = language === "en"; const [query, setQuery] = useState(""); const q = normalize(query); const nameOf = (e: ElementData) => (en ? e.english : e.name); const categoryNames = useMemo(() => Object.values(en ? categoryLabelEn : categoryLabel), [en]); const pool = useMemo(() => [...categoryNames, ...(en ? ["Hydrogen", "Gold", "Iron", "Copper", "Neon", "Uranium"] : ["수소", "금", "철", "구리", "네온", "우라늄"])], [categoryNames, en]); const results = useMemo(() => { if (!q) return []; return elements.filter((e) => normalize(nameOf(e)).includes(q) || e.symbol.toLowerCase().includes(q) || String(e.number) === q || normalize(en ? categoryLabelEn[e.category] : categoryLabel[e.category]).includes(q)).slice(0, 30); }, [q, en]); const related = useMemo(() => { if (!q) return pool.slice(0, 6); const matched = pool.filter((word) => { const w = normalize(word); return w !== q && (w.includes(q) || q.includes(w) || w.startsWith(q.charAt(0))); }); return (matched.length ? matched : pool).slice(0, 6); }, [q, pool]); const chips = (words: string[]) => <div className="search-chips">{words.map((word) => <button type="button" key={word} className="search-chip" onClick={() => setQuery(word)}>{word}</button>)}</div>; return <><Header eyebrow={en ? "Search" : "검색"} /><main className="search-main"><label className="search-box"><Icon name="search" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={en ? "Name, symbol or atomic number" : "이름, 기호, 원자번호로 검색"} aria-label={en ? "Search elements" : "원소 검색"} />{query && <button type="button" className="search-clear" onClick={() => setQuery("")} aria-label={en ? "Clear" : "지우기"}><Icon name="close" /></button>}</label>{!q ? <div className="search-hints"><div className="screen-intro"><p>{en ? "Find any of the 118 elements by name, symbol or number." : "118개 원소를 이름, 기호, 원자번호로 찾아보세요."}</p></div><b>{en ? "Popular searches" : "자주 찾는 검색어"}</b>{chips(pool.slice(0, 6))}</div> : results.length ? <><div className="search-count">{en ? `${results.length} results` : `${results.length}개 결과`}</div><div className="wrong-list">{results.map((e) => <button key={e.symbol} onClick={() => onSelect(e)}><span className={`symbol-chip ${e.category}`}>{e.symbol}</span><span><strong>{nameOf(e)}</strong><small>{en ? categoryLabelEn[e.category] : categoryLabel[e.category]} · {e.english}</small></span><b>#{e.number}</b><i>›</i></button>)}</div></> : <div className="empty-state"><h2>{en ? "No results" : "검색 결과가 없어요"}</h2><p>{en ? `Nothing matched “${query}”. Try one of these searches.` : `“${query}”에 해당하는 원소가 없어요. 이런 검색어는 어떠세요?`}</p>{chips(related)}</div>}</main></>; }
function FlashcardScreen({ language, learned, settings, onMarkLearned, onBack }: { language: Language; learned: Set<number>; settings: SettingsState; onMarkLearned: (element: ElementData, value: boolean) => void; onBack: () => void }) { const en = language === "en"; const [index, setIndex] = useState(readCardIndex); const [flipped, setFlipped] = useState(false); const [tipTick, setTipTick] = useState(0); const [slide, setSlide] = useState<"" | "next" | "prev">(""); const touchStart = useRef<{ x: number; y: number } | null>(null); const lastSwipe = useRef(0); const element = elements[index]; const isLearned = learned.has(element.number); const move = (delta: number) => { setSlide(delta > 0 ? "next" : "prev"); setIndex((value) => { const next = (value + delta + elements.length) % elements.length; writeCardIndex(next); return next; }); setFlipped(false); };
  useEffect(() => { const onKey = (event: KeyboardEvent) => { if (event.key === "ArrowRight") { move(1); } else if (event.key === "ArrowLeft") { move(-1); } else if (event.key === " " && (event.target as HTMLElement | null)?.tagName !== "BUTTON") { event.preventDefault(); setFlipped((value) => !value); } }; window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey); }, []); const category = en ? categoryLabelEn[element.category] : categoryLabel[element.category]; const tip = memoryTipFor(element, language); const [tipToast, setTipToast] = useState(""); useEffect(() => { if (!flipped || !tip) { setTipToast(""); return; } setTipToast(tip); const timer = window.setTimeout(() => setTipToast(""), 4200); return () => window.clearTimeout(timer); }, [flipped, index, tip, tipTick]); return <><Header eyebrow={en ? "Element cards" : "원소 카드"} /><main className="flashcard-screen"><div className="flashcard-topline"><button className="quiz-exit" onClick={onBack}>{en ? "Back" : "뒤로"}</button><span>{index + 1} / {elements.length}</span><b>{Math.round(((index + 1) / elements.length) * 100)}%</b></div><div className="flashcard-progress"><i style={{ width: `${((index + 1) / elements.length) * 100}%` }} /></div><p className="flashcard-guide">{flipped ? (en ? "Tap again for the front · Swipe left or right" : "다시 누르면 앞면 · 좌우로 밀어 넘기기") : (en ? "Tap to flip · Swipe left or right" : "카드를 눌러 뒤집기 · 좌우로 밀어 넘기기")}</p><div className="flashcard-stage"><span className={`flashcard-peek prev ${elements[(index - 1 + elements.length) % elements.length].category}`} aria-hidden="true" /><span className={`flashcard-peek next ${elements[(index + 1) % elements.length].category}`} aria-hidden="true" /><button className={`flashcard ${element.category} ${flipped ? "is-flipped" : ""} ${slide ? `slide-${slide}` : ""}`} onAnimationEnd={() => setSlide("")} onClick={() => { if (Date.now() - lastSwipe.current < 400) return; setFlipped((value) => !value); }} onTouchStart={(event) => { const touch = event.touches[0]; touchStart.current = { x: touch.clientX, y: touch.clientY }; }} onTouchEnd={(event) => { const start = touchStart.current; touchStart.current = null; if (!start) return; const touch = event.changedTouches[0]; const dx = touch.clientX - start.x; const dy = touch.clientY - start.y; if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) { lastSwipe.current = Date.now(); move(dx < 0 ? 1 : -1); } }} aria-label={en ? "Flip element card" : "원소 카드 뒤집기"}><span className="flashcard-inner"><span className="flashcard-face flashcard-front"><small>{en ? `Atomic number ${element.number}` : `원자번호 ${element.number}`}</small><strong>{element.symbol}</strong><b>{en ? element.english : element.name}</b><em>{element.atomicWeight} u</em><i>{en ? "Tap to reveal" : "탭하여 뒤집기"}</i></span><span className="flashcard-face flashcard-back"><small>{en ? "Element facts" : "원소 정보"}</small><strong>{en ? element.english : element.name}</strong><b>{element.symbol} · {element.number}</b><div className="flashcard-facts"><span><small>{en ? "Category" : "분류"}</small><b>{category}</b></span><span><small>{en ? "State" : "상온 상태"}</small><b>{en ? (element.state === "고체" ? "Solid" : element.state === "액체" ? "Liquid" : "Gas") : element.state}</b></span><span><small>{en ? "Period / group" : "주기 / 족"}</small><b>{element.period} / {element.group || "f"}</b></span><span><small>{en ? "Atomic weight" : "원자량"}</small><b>{element.atomicWeight} u</b></span></div><i>{en ? "Tap to return" : "탭하여 돌아가기"}</i></span></span></button></div>{tipToast && <div className="tip-toast" role="status"><b>Tip</b><span>{tipToast}</span></div>}<div className="flashcard-actions"><button className={`learned-toggle ${isLearned ? "done" : ""}`} onClick={() => onMarkLearned(element, !isLearned)}>{isLearned ? "✓ " : ""}{isLearned ? (en ? "Learned" : "학습 완료") : (en ? "I learned this" : "암기했어요")}</button></div>{flipped && tip && <div className="flashcard-tools"><button className="flashcard-tip-replay" onClick={() => setTipTick((value) => value + 1)}><Icon name="bulb" />{en ? "Show tip again" : "팁 다시 보기"}</button></div>}{isLearned && <div className="flashcard-note"><span>✦</span><p>{en ? "Great. Keep moving and connect the next element." : "잘했어요. 다음 원소까지 이어서 연결해 보세요."}</p></div>}</main></>; }

function QuizStart({ onStart, onFlashcards, settings, language }: { onStart: (mode: QuizMode, count: number, answerMode: AnswerMode, pool: ElementData[], difficulty?: Difficulty) => void; onFlashcards: () => void; settings: SettingsState; language: Language }) { const en = language === "en"; const [mode, setMode] = useState<QuizMode>("learn"); const [count, setCount] = useState(settings.quizCount); const [answerMode, setAnswerMode] = useState<AnswerMode>("choice"); const [difficulty, setDifficulty] = useState<Difficulty>("normal"); return <><Header eyebrow={en ? "Today’s quiz" : "오늘의 퀴즈"} /><main className="quiz-home"><button className="flashcard-launch" onClick={onFlashcards}><span className="flashcard-launch-icon">Aa</span><span><strong>{en ? "Study with element cards" : "원소 카드로 먼저 익히기"}</strong><small>{en ? "Flip, remember, and mark each element learned" : "카드를 뒤집고, 기억하고, 학습 완료로 표시해요"}</small></span><b>→</b></button><div className="mode-switch"><button className={mode === "learn" ? "active" : ""} onClick={() => setMode("learn")}><strong>{en ? "Memorize elements" : "원소 외우기"}</strong><span>{en ? "Get instant answers and hints" : "정답을 바로 확인하고 힌트로 익혀요"}</span></button><button className={mode === "test" ? "active" : ""} onClick={() => setMode("test")}><strong>{en ? "Mastery test" : "실력 테스트"}</strong><span>{en ? "Check your memory at the end" : "끝까지 풀고 암기 완성도를 확인해요"}</span></button></div>{mode === "learn" ? <section className="quiz-options"><div className="mode-kicker">LEARNING MODE</div><h2>{en ? "Remember one element at a time" : "한 문제씩 정확하게 기억하기"}</h2><p>{en ? "Connect symbols, names, and atomic numbers. Mistakes are added to review." : "기호, 이름, 원자번호를 번갈아 연결해요. 틀린 원소는 자동으로 복습 목록에 들어갑니다."}</p><div className="segmented"><button className={answerMode === "choice" ? "active" : ""} onClick={() => setAnswerMode("choice")}>{en ? "Multiple choice" : "객관식"}</button><button className={answerMode === "input" ? "active" : ""} onClick={() => setAnswerMode("input")}>{en ? "Type answer" : "직접 입력"}</button></div><button className="primary-button" onClick={() => onStart("learn", count, answerMode, elements)}>{en ? "Start learning" : "학습 시작하기"} <span>→</span></button></section> : <section className="quiz-options"><div className="mode-kicker amber">MASTERY TEST</div><h2>{en ? "Check your memory" : "내 암기 실력을 확인해요"}</h2><p>{en ? "Answers stay hidden until the end. You’ll see weak elements in your results." : "테스트 중에는 정답 여부를 알려주지 않아요. 끝난 뒤 취약한 원소와 결과를 보여 드립니다."}</p><div className="count-grid">{[10, 20, 30, 118].map((n) => <button key={n} className={count === n ? "active" : ""} onClick={() => setCount(n)}><strong>{n === 118 ? (en ? "All" : "전체") : n}</strong><span>{n === 118 ? (en ? "118 elements" : "118개 원소") : (en ? "questions" : "문제")}</span></button>)}</div><div className="difficulty-grid"><span>{en ? "Difficulty" : "난이도"}</span><div>{(["easy", "normal", "hard"] as Difficulty[]).map((level) => <button key={level} className={difficulty === level ? "active" : ""} onClick={() => setDifficulty(level)}>{level === "easy" ? (en ? "Easy" : "쉬움") : level === "normal" ? (en ? "Normal" : "보통") : (en ? "Hard" : "어려움")}</button>)}</div></div><button className="primary-button amber-button" onClick={() => onStart("test", count, "choice", elements, difficulty)}>{en ? "Start test" : "테스트 시작하기"} <span>→</span></button></section>}</main></>; }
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
  const typedMode = answerMode === "input" && mode === "learn";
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
          {submitted && mode === "test" && <div className="test-note">{en ? "Answer saved. Results appear after the last question." : "선택을 저장했어요. 결과는 마지막 문제 뒤에 공개됩니다."}</div>}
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
function WrongAnswers({ wrong, onSelect, onQuiz, language }: { wrong: ElementData[]; onSelect: (e: ElementData) => void; onQuiz: () => void; language: Language }) { const en = language === "en"; return <><Header eyebrow={en ? "Review" : "취약 원소 복습"} /><main><div className="screen-intro"><p>{en ? "Start with the elements you miss most." : "자주 틀리는 원소부터 다시 익혀요."}</p><span>{wrong.length}{en ? " elements" : "개"}</span></div>{wrong.length ? <><div className="wrong-list">{wrong.map((e) => <button key={e.symbol} onClick={() => onSelect(e)}><span className={`symbol-chip ${e.category}`}>{e.symbol}</span><span><strong>{en ? e.english : e.name}</strong><small>{en ? categoryLabelEn[e.category] : categoryLabel[e.category]} · {e.english}</small></span><b>#{e.number}</b><i>›</i></button>)}</div><button className="primary-button" style={{ marginTop: 18 }} onClick={onQuiz}>{en ? "Practice weak elements →" : "취약 원소만 다시 풀기 →"}</button></> : <div className="empty-state"><h2>{en ? "No weak elements yet" : "아직 취약 원소가 없어요"}</h2><p>{en ? "Elements you miss in quizzes will appear here." : "퀴즈에서 틀린 원소가 여기에 자동으로 모여요."}</p></div>}<div className="tip"><b>{en ? "Memory strategy" : "기억 전략"}</b><p>{en ? "Say the symbol and atomic number aloud together to build a stronger connection." : "틀린 원소의 기호와 원자번호를 소리 내어 함께 말하면 연결해서 기억하기 좋아요."}</p></div></main></>; }
function Stats({ state, language }: { state: StudyState; language: Language }) { const en = language === "en"; const accuracy = state.totalAnswers ? Math.round((state.correctAnswers / state.totalAnswers) * 100) : 0; const recent = state.sessions.slice(-5).reverse(); const recentDays = (days: { date: string; learned: number }[]) => days.filter((day) => { const diff = Math.floor((Date.now() - new Date(`${day.date}T00:00:00`).getTime()) / 86400000); return diff >= 0 && diff < 7; }).reduce((sum, day) => sum + day.learned, 0); const weekTotal = state.sessions.filter((session) => { const diff = Math.floor((Date.now() - new Date(`${session.date}T00:00:00`).getTime()) / 86400000); return diff >= 0 && diff < 7; }).reduce((sum, session) => sum + session.learned, 0) + recentDays(state.studyDays); const achievements = en ? achievementLabelsEn : achievementLabels; return <><Header eyebrow={en ? "Study stats" : "학습 통계"} xp={state.xp} /><main><section className="stats-summary"><p>{en ? "Current mastery" : "현재 암기 완성도"}</p><div><strong>{state.learned.length}<small> / 118 {en ? "elements" : "원소"}</small></strong><span>{accuracy}% {en ? "overall accuracy" : "누적 정답률"}</span></div><div className="progress-track"><span style={{ width: `${(state.learned.length / 118) * 100}%` }} /></div></section><div className="stat-lines"><div><span>{en ? "Last 7 days" : "최근 7일 학습"}</span><strong>{weekTotal}<small>{en ? " elements" : "개"}</small></strong></div><div><span>{en ? "Quizzes completed" : "퀴즈 풀이 수"}</span><strong>{state.quizAttempts}<small>{en ? "" : "회"}</small></strong></div><div><span>{en ? "Correct / incorrect" : "정답 / 오답"}</span><strong>{state.correctAnswers}<small> / {state.totalAnswers - state.correctAnswers}</small></strong></div></div><section className="achievement-section"><div className="section-line"><div><h2>{en ? "Achievements" : "업적"}</h2><p>{en ? "Unlock badges as you learn." : "학습할수록 새로운 배지를 열어요."}</p></div><strong>{state.achievements.length} / {Object.keys(achievements).length}</strong></div><div className="achievement-grid">{Object.entries(achievements).map(([id, label]) => <div key={id} className={state.achievements.includes(id) ? "unlocked" : ""}><b>{state.achievements.includes(id) ? "✓" : "·"}</b><span>{label}</span></div>)}</div></section><div className="recent"><h2>{en ? "Recent study" : "최근 학습"}</h2>{recent.length ? recent.map((session, i) => <div key={`${session.date}-${i}`}><span>{session.date === dateKey() ? (en ? "Today" : "오늘") : session.date.slice(5)}</span><p><b>{session.mode === "test" ? (en ? "Mastery test" : "실력 테스트") : (en ? "Element study" : "원소 외우기")}</b><small>{session.score} / {session.total} {en ? "correct" : "정답"} · +{session.xp || 0} XP</small></p></div>) : <p className="muted-copy">{en ? "Complete a quiz to see recent study here." : "퀴즈를 완료하면 최근 학습 기록이 표시돼요."}</p>}</div></main></>; }
function Toggle({ checked, onChange }: { checked: boolean; onChange: () => void }) { return <button className={`toggle ${checked ? "on" : ""}`} role="switch" aria-checked={checked} onClick={onChange}><span /></button>; }
function Settings({ syncError, settings, state, onSettings, onReset, session, profile, authLoading, onProfile, onSignOut, onDeleteAccount, onLogin }: { syncError?: string; settings: SettingsState; state: StudyState; onSettings: (next: Partial<SettingsState>) => void; onReset: () => void; session: Session | null; profile: Profile | null; authLoading: boolean; onProfile: (profile: Profile | null) => void; onSignOut: () => void; onDeleteAccount: () => void; onLogin: () => void }) { const isEnglish = settings.language === "en"; const text = isEnglish ? { title: "Settings", profile: session ? "Synced study record" : "Guest study record", profileTitle: profile?.nickname || "Element Explorer", saved: session ? "Synced to your account across devices" : "Saved locally in this browser", appearance: "Appearance", theme: "Theme", language: "Language", learning: "Learning", count: "Default quiz questions", hint: "Show hints", type: "Question type", goal: "Daily goal", effects: "Effects & accessibility", sound: "Sound effects", motion: "Animations", reduced: "Reduce motion", size: "Text size", data: "Data management", export: "Export study data", reset: "Reset study record", savedNote: session ? "Your progress is synced to this account." : "Your progress stays on this device without an account." } : { title: "설정", profile: session ? "계정 학습 기록" : "비회원 학습 기록", profileTitle: profile?.nickname || "원소 탐험가", saved: session ? "계정에 동기화되어 여러 기기에서 이어갈 수 있어요" : "이 브라우저에 안전하게 저장돼요", appearance: "화면 설정", theme: "테마", language: "언어", learning: "학습 설정", count: "기본 퀴즈 문제 수", hint: "힌트 사용", type: "문제 유형", goal: "하루 학습 목표", effects: "효과 및 접근성", sound: "효과음", motion: "애니메이션", reduced: "애니메이션 감소", size: "글자 크기", data: "데이터 관리", export: "학습 데이터 내보내기", reset: "학습 기록 초기화", savedNote: session ? "학습 기록이 이 계정에 동기화돼요." : "로그인 없이도 학습 기록은 이 기기에 저장돼요." }; const exportData = () => { const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" }); const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = `periodic-table-study-${dateKey()}.json`; link.click(); URL.revokeObjectURL(url); }; return <><Header eyebrow={text.title} /><main className="settings-main"><section className="profile-panel"><div className="profile-atom"><span>{settings.dailyGoal}</span>O</div><div><small>{text.profile}</small><h2>{text.profileTitle}</h2><p>{text.saved}</p></div><b>{syncError ? "SYNC ERROR" : session ? "SYNCED" : "LOCAL"}</b></section>{session ? <section className="account-panel"><button type="button" className="secondary-button" onClick={onSignOut}>{isEnglish ? "Sign out" : "로그아웃"}</button><button type="button" className="danger-button" onClick={onDeleteAccount}>{isEnglish ? "Delete account" : "회원탈퇴"}</button></section> : <section className="account-panel"><button type="button" className="primary-button" onClick={onLogin}>{isEnglish ? "Sign in" : "로그인하기"}</button></section>}{syncError && <p className="auth-message error">{syncError}</p>}{isSupabaseConfigured && <AuthPanel language={settings.language} session={session} profile={profile} loading={authLoading} onProfile={onProfile} />}<div className="settings-group"><h2>{text.appearance}</h2><div className="settings-panel"><div className="setting-row stack"><span><strong>{text.theme}</strong><small>{settings.theme === "light" ? (isEnglish ? "Light mode" : "라이트 모드") : settings.theme === "system" ? (isEnglish ? "System default" : "시스템 기본 설정") : (isEnglish ? "Dark mode" : "다크 모드")}</small></span><div className="choice-row theme-choice">{(["light", "dark", "system"] as ThemeMode[]).map((theme) => <button key={theme} className={settings.theme === theme ? "choice active" : "choice"} onClick={() => onSettings({ theme })}>{theme === "light" ? "☼" : theme === "dark" ? "●" : "◐"} {theme === "light" ? (isEnglish ? "Light" : "라이트") : theme === "dark" ? (isEnglish ? "Dark" : "다크") : (isEnglish ? "System" : "시스템")}</button>)}</div></div><div className="setting-row"><span><strong>{text.language}</strong><small>{isEnglish ? "English" : "한국어"}</small></span><div className="choice-row"><button className={`choice ${!isEnglish ? "active" : ""}`} onClick={() => onSettings({ language: "ko" })}>한국어</button><button className={`choice ${isEnglish ? "active" : ""}`} onClick={() => onSettings({ language: "en" })}>English</button></div></div></div></div><div className="settings-group"><h2>{text.learning}</h2><div className="settings-panel"><div className="setting-row"><span><strong>{text.count}</strong><small>{settings.quizCount}{isEnglish ? " questions" : "문제"}</small></span><div className="choice-row">{[10, 20, 30].map((n) => <button key={n} className={`choice ${settings.quizCount === n ? "active" : ""}`} onClick={() => onSettings({ quizCount: n })}>{n}</button>)}</div></div><div className="setting-row"><span><strong>{text.type}</strong><small>{settings.questionKind === "mixed" ? (isEnglish ? "Mixed questions" : "혼합 출제") : isEnglish ? kindLabelsEn[settings.questionKind] : kindLabels[settings.questionKind]}</small></span><select value={settings.questionKind} onChange={(e) => onSettings({ questionKind: e.target.value as QuestionPreference })}><option value="mixed">{isEnglish ? "Mixed questions" : "혼합"}</option><option value="symbolToName">{isEnglish ? "Symbol → name" : "기호 → 이름"}</option><option value="nameToSymbol">{isEnglish ? "Name → symbol" : "이름 → 기호"}</option><option value="numberToName">{isEnglish ? "Number → element" : "번호 → 원소"}</option></select></div><div className="setting-row"><span><strong>{text.hint}</strong><small>{settings.hints ? (isEnglish ? "Hints are available during quizzes" : "문제에서 힌트를 사용할 수 있어요") : (isEnglish ? "Hints are hidden" : "힌트를 숨겨요")}</small></span><Toggle checked={settings.hints} onChange={() => onSettings({ hints: !settings.hints })} /></div><div className="setting-row"><span><strong>{text.goal}</strong><small>{settings.dailyGoal}{isEnglish ? " elements" : "개"}</small></span><div className="choice-row">{[10, 20, 30].map((n) => <button key={n} className={`choice ${settings.dailyGoal === n ? "active" : ""}`} onClick={() => onSettings({ dailyGoal: n })}>{n}</button>)}</div></div></div></div><div className="settings-group"><h2>{text.effects}</h2><div className="settings-panel"><div className="setting-row"><span><strong>{text.sound}</strong><small>{isEnglish ? "Play feedback sounds" : "정답과 완료 효과음을 재생해요"}</small></span><Toggle checked={settings.sound} onChange={() => onSettings({ sound: !settings.sound })} /></div><div className="setting-row"><span><strong>{text.motion}</strong><small>{isEnglish ? "Card and answer animations" : "카드 등장과 정답 애니메이션"}</small></span><Toggle checked={settings.motion} onChange={() => onSettings({ motion: !settings.motion })} /></div><div className="setting-row"><span><strong>{text.reduced}</strong><small>{isEnglish ? "Use less movement" : "움직임을 더 줄여요"}</small></span><Toggle checked={settings.reducedMotion} onChange={() => onSettings({ reducedMotion: !settings.reducedMotion })} /></div><div className="setting-row"><span><strong>{text.size}</strong><small>{isEnglish ? "Current: " : "현재: "}{settings.fontSize === "small" ? (isEnglish ? "Small" : "작게") : settings.fontSize === "large" ? (isEnglish ? "Large" : "크게") : (isEnglish ? "Medium" : "기본")}</small></span><div className="choice-row">{(["small", "medium", "large"] as const).map((size) => <button key={size} className={`choice ${settings.fontSize === size ? "active" : ""}`} onClick={() => onSettings({ fontSize: size })}>{size === "small" ? "가" : size === "large" ? "가+" : "가"}</button>)}</div></div></div></div><div className="settings-group"><h2>{text.data}</h2><div className="settings-panel compact"><button className="setting-link" onClick={exportData}><span><strong>{text.export}</strong><small>{state.sessions.length}{isEnglish ? " study sessions · JSON file" : "개의 학습 세션 · JSON 파일"}</small></span><b>↓</b></button><button className="setting-link danger" onClick={onReset}><span><strong>{text.reset}</strong><small>{isEnglish ? "Delete progress, review, stats and XP" : "학습·오답·통계·XP 기록을 모두 지워요"}</small></span><b>›</b></button></div></div><p className="source-note">{text.savedNote}<br />{isEnglish ? "Element source: PubChem Periodic Table / IUPAC" : "원소 기준: PubChem Periodic Table / IUPAC 표준 주기율표"}</p></main></>; }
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

function ReviewHome({ state, language, onStart }: { state: StudyState; language: Language; onStart: (numbers: number[]) => void }) {
  const en = language === "en";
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
      selected: selectReviewTargets({ ...input, limit: DEFAULT_REVIEW_LIMIT }),
      available: selectReviewTargets({ ...input, limit: Number.MAX_SAFE_INTEGER }),
      nextDue: cards.map((card) => card.dueDate).filter((due) => due > day).sort()[0] ?? "",
      log: state.reviewDay?.date === day && Array.isArray(state.reviewDay.targets) && Array.isArray(state.reviewDay.answered) ? state.reviewDay : undefined,
    };
  }, [state.review, state.reviewDay, state.wrong, state.reviewSchema, day]);

  const pending = available.total;
  // 오늘 목표는 하루 동안 고정된 분모다. 진행률은 복습 퀴즈 기록(reviewDay)만 센다.
  const targetCount = log?.targets.length ?? 0;
  const answeredToday = new Set(log?.answered ?? []);
  const doneCount = log ? log.targets.filter((number) => answeredToday.has(number)).length : 0;
  const remainingTargets = log ? log.targets.filter((number) => !answeredToday.has(number)) : [];
  const remaining = remainingTargets.length;
  const percent = targetCount > 0 ? Math.round((Math.min(doneCount, targetCount) / targetCount) * 1000) / 10 : 0;
  const doneToday = targetCount > 0 && doneCount >= targetCount;

  return <><Header eyebrow={en ? "Smart review" : "스마트 복습"} /><main>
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
      </> : <div className="empty-state">
        <h2>{doneToday ? (en ? "Review complete today" : "오늘 복습 완료") : (en ? "Nothing to review today" : "오늘 복습할 원소가 없어요")}</h2>
        <p>{doneToday ? (en ? `You checked all ${targetCount} elements today.` : `오늘 목표 ${targetCount}개를 모두 확인했어요.`) : nextDue ? (en ? `Next review is ${nextDue}.` : `다음 복습일은 ${nextDue}이에요.`) : (en ? "Review cards are made when you take a quiz." : "퀴즈를 풀면 복습 카드가 자동으로 만들어져요.")}</p>
      </div>}
      <div className="tip"><b>{en ? "How it works" : "복습 방식"}</b><p>{en ? "Correct answers push the date back. Wrong answers bring it to tomorrow." : "정답이면 다음 복습일이 뒤로 밀리고, 틀리면 내일 다시 나와요."}</p></div>
    </>}
  </main></>;
}

const navItems: { id: Tab; label: string; english: string; icon: string }[] = [{ id: "home", label: "홈", english: "Home", icon: "home" }, { id: "table", label: "주기율표", english: "Table", icon: "table" }, { id: "search", label: "검색", english: "Search", icon: "search" }, { id: "quiz", label: "퀴즈", english: "Quiz", icon: "quiz" }];
const moreItems: { id: Tab; label: string; english: string; icon: string }[] = [{ id: "review", label: "복습", english: "Review", icon: "wrong" }, { id: "wrong", label: "오답", english: "Review", icon: "wrong" }, { id: "stats", label: "통계", english: "Stats", icon: "stats" }, { id: "settings", label: "설정", english: "Settings", icon: "settings" }];
const GUEST_MODE_KEY = "periodic-guest-mode";
/** "Keep me signed in" turned off means the session ends with the browser tab. */
function sessionExpiredForThisTab() {
  try {
    return localStorage.getItem("periodic-table-memorizer:keep-signed-in") === "0" && sessionStorage.getItem("periodic-table-memorizer:temp-session") !== "1";
  } catch {
    return false;
  }
}
function GuestNudge({ language, onLogin, onClose }: { language: Language; onLogin: () => void; onClose: () => void }) {
  const en = language === "en";
  return <div className="sheet-backdrop nudge-backdrop" role="dialog" aria-modal="true" aria-labelledby="guest-nudge-title"><div className="nudge-card"><span className="nudge-eyebrow">{en ? "SAVED ON THIS DEVICE" : "기록 안내"}</span><h2 id="guest-nudge-title">{en ? "Your progress stays on this device." : "지금은 이 기기에만 저장되고 있어요."}</h2><p>{en ? "Sign in to keep your streak and weak elements on every device." : "로그인하면 연속 학습과 오답 기록을 다른 기기에서도 이어서 볼 수 있어요."}</p><div className="nudge-actions"><button className="primary-button" onClick={onLogin}>{en ? "Sign in" : "로그인하기"}</button><button className="secondary-button" onClick={onClose}>{en ? "Later" : "나중에 할게요"}</button></div></div></div>;
}
function ErrorToast({ message, language, onClose }: { message: string; language: Language; onClose: () => void }) {
  const en = language === "en";
  return <div className="error-toast" role="alert"><span className="error-toast-icon" aria-hidden="true">!</span><div className="error-toast-copy"><strong>{en ? "Something went wrong" : "문제가 생겼어요"}</strong><p>{message}</p></div><div className="error-toast-actions"><button type="button" className="error-toast-retry" onClick={() => window.location.reload()}>{en ? "Reload" : "새로고침"}</button><button type="button" className="error-toast-close" onClick={onClose} aria-label={en ? "Dismiss" : "닫기"}><Icon name="close" /></button></div></div>;
}
export default function App() { const [session, setSession] = useState<Session | null>(null); const [profile, setProfile] = useState<Profile | null>(null); const [recovery, setRecovery] = useState(() => typeof window !== "undefined" && window.location.hash.includes("type=recovery")); const [authLoading, setAuthLoading] = useState(true); const [tab, setTab] = useState<Tab>("home"); const [moreOpen, setMoreOpen] = useState(false); const [selected, setSelected] = useState<ElementData | null>(null); const [reviewOnly, setReviewOnly] = useState(false); const [flashcards, setFlashcards] = useState(false); const [quizConfig, setQuizConfig] = useState<QuizConfig | null>(null); const [state, setState] = useState<StudyState>(() => emptyState("guest")); const [storageReady, setStorageReady] = useState(false); const currentOwnerRef = useRef<string>("guest"); const ownerGateRef = useRef(createOwnerGate()); const [legacyPrompt, setLegacyPrompt] = useState<{ canAdopt: boolean; notice: "corrupt" | "future-schema" | "guest-exists" | "write-failed" | "" } | null>(null); const [syncError, setSyncError] = useState(""); const [authOpen, setAuthOpen] = useState(false); const [nudge, setNudge] = useState(false); const [guestMode, setGuestMode] = useState(() => { try { return localStorage.getItem(GUEST_MODE_KEY) === "1"; } catch { return false; } }); useEffect(() => { try { localStorage.setItem(GUEST_MODE_KEY, guestMode ? "1" : "0"); } catch {} }, [guestMode]); const applyOwner = (ownerId: string): OwnerToken => { const token = ownerGateRef.current.begin(ownerId); currentOwnerRef.current = ownerId; setStorageReady(false); setState(emptyState(ownerId)); const loaded = loadOwnerState(ownerId); if (ownerGateRef.current.isCurrent(token)) { setState(loaded.state); setStorageReady(loaded.writable); } return token; };
const updateLegacyPrompt = () => { const storage = browserStorage(); if (!storage) return; const record = readMigrationRecord(storage); if (!record || record.schema !== 1 || record.status !== "copied" || record.legacyDecision) { setLegacyPrompt(null); return; } const result = readLegacyAdoptable(storage); if (result.ok) { setLegacyPrompt({ canAdopt: true, notice: "" }); return; } if (result.reason === "corrupt") setLegacyPrompt({ canAdopt: false, notice: "corrupt" }); else if (result.reason === "future-schema") setLegacyPrompt({ canAdopt: false, notice: "future-schema" }); else if (result.reason === "guest-exists") setLegacyPrompt({ canAdopt: false, notice: "guest-exists" }); else setLegacyPrompt(null); };
const adoptLegacyData = () => { const storage = browserStorage(); if (!storage) { setLegacyPrompt((p) => p ? { ...p, canAdopt: false, notice: "write-failed" } : p); return; } const result = readLegacyAdoptable(storage); if (!result.ok) { updateLegacyPrompt(); return; } const adopted = normalizeStudyState(result.data as Partial<StudyState>, "guest"); if (!writeOwnedStore(storage, adopted)) { setLegacyPrompt((p) => p ? { ...p, canAdopt: false, notice: "write-failed" } : p); return; } recordLegacyDecision(storage, "adopt"); setLegacyPrompt(null); applyOwner("guest"); };
const keepLegacyData = () => { const storage = browserStorage(); if (storage) recordLegacyDecision(storage, "keep"); setLegacyPrompt(null); };
const deleteLegacyData = () => { const storage = browserStorage(); if (storage) { clearLegacySnapshot(storage); recordLegacyDecision(storage, "delete"); } setLegacyPrompt(null); };
useEffect(() => { const storage = browserStorage(); if (!storage) return; migrateLegacyStorage(storage); updateLegacyPrompt(); }, []);
useEffect(() => { if (storageReady && state.ownerId === currentOwnerRef.current && state.reviewSchema <= REVIEW_SCHEMA.version) { const storage = browserStorage(); if (storage) writeOwnedStore(storage, state); } document.documentElement.dataset.motion = String(state.settings.motion && !state.settings.reducedMotion); document.documentElement.dataset.theme = state.settings.theme; document.documentElement.dataset.language = state.settings.language; document.documentElement.dataset.fontSize = state.settings.fontSize; document.documentElement.lang = state.settings.language; }, [state, storageReady]); useEffect(() => { let mounted = true; const gate = ownerGateRef.current; const loadSession = async () => { if (!supabase) { if (mounted) { applyOwner("guest"); setAuthLoading(false); } return; } const { data } = await supabase.auth.getSession(); if (!mounted) return; if (data.session && sessionExpiredForThisTab()) { await supabase.auth.signOut(); if (!mounted) return; setSession(null); setProfile(null); applyOwner("guest"); setAuthLoading(false); return; } if (!mounted) return; setSession(data.session); if (data.session?.user) { const token = applyOwner(data.session.user.id); if (recovery) { setAuthLoading(false); return; } try { const nextProfile = await ensureProfile(data.session.user); if (!mounted || !gate.isCurrent(token)) return; setProfile(nextProfile); const remote = await loadRemoteLearningState(); if (!mounted || !gate.isCurrent(token)) return; if (remote?.hasData) { setState((current) => ({ ...current, ownerId: current.ownerId, learned: remote.learned, wrong: remote.wrong, mastery: remote.mastery, sessions: remote.sessions, correctAnswers: remote.correctAnswers, totalAnswers: remote.totalAnswers, quizAttempts: remote.quizAttempts, xp: remote.xp, achievements: [...new Set([...current.achievements, ...(remote.learned.length >= 10 ? ["ten"] : []), ...(remote.learned.length >= 59 ? ["half"] : [])])] })); } } catch (error) { if (!mounted || !gate.isCurrent(token)) return; setProfile(null); setSyncError(error instanceof Error ? "학습 기록을 불러오지 못했어요. 이 기기에서 계속 학습할 수 있어요." : "학습 기록을 불러오지 못했어요."); } if (mounted && gate.isCurrent(token)) setAuthLoading(false); } else { setProfile(null); applyOwner("guest"); setAuthLoading(false); } }; void loadSession(); const subscription = supabase ? supabase.auth.onAuthStateChange((event, nextSession) => { setSession(nextSession); if (event === "PASSWORD_RECOVERY") { setRecovery(true); setAuthLoading(false); return; } if (event === "SIGNED_OUT" || !nextSession?.user) { setRecovery(false); setProfile(null); applyOwner("guest"); setAuthLoading(false); return; } if (!["SIGNED_IN", "USER_UPDATED"].includes(event) || recovery) return; const token = applyOwner(nextSession.user.id); setAuthLoading(true); window.setTimeout(() => { void ensureProfile(nextSession.user).then(async (nextProfile) => { if (!mounted || !gate.isCurrent(token)) return; setProfile(nextProfile); const remote = await loadRemoteLearningState(); if (!mounted || !gate.isCurrent(token)) return; if (remote?.hasData) setState((current) => ({ ...current, ownerId: current.ownerId, learned: remote.learned, wrong: remote.wrong, mastery: remote.mastery, sessions: remote.sessions, correctAnswers: remote.correctAnswers, totalAnswers: remote.totalAnswers, quizAttempts: remote.quizAttempts, xp: remote.xp })); }).catch(() => { if (!mounted || !gate.isCurrent(token)) return; setProfile(null); setSyncError("학습 기록 동기화에 실패했어요. 잠시 후 다시 시도해 주세요."); }).finally(() => { if (mounted && gate.isCurrent(token)) setAuthLoading(false); }); }, 0); }) : null; return () => { mounted = false; subscription?.data.subscription.unsubscribe(); }; }, [recovery]); useEffect(() => { if (session && profile) { setAuthOpen(false); setNudge(false); } }, [session, profile]); const [offline, setOffline] = useState(() => typeof navigator !== "undefined" && !navigator.onLine); useEffect(() => { const update = () => setOffline(!navigator.onLine); window.addEventListener("online", update); window.addEventListener("offline", update); return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); }; }, []); const learned = useMemo(() => new Set(state.learned), [state.learned]); const wrong = useMemo(() => state.wrong.map((n) => elements[n - 1]).filter(Boolean), [state.wrong]); const streak = useMemo(() => { let count = 0; const cursor = new Date(); while (studiedOn(state, dateKey(cursor))) { count++; cursor.setDate(cursor.getDate() - 1); } return count; }, [state.sessions, state.studyDays]);   const setLearned = (element: ElementData, value: boolean) => { const todayKey = dateKey();
    setState((s) => {
      if (s.learned.includes(element.number) === value) return s;
      const learned = value ? [...new Set([...s.learned, element.number])] : s.learned.filter((n) => n !== element.number);
      const achievements = value ? awardLearnAchievements(s.achievements, learned.length) : s.achievements;
      const review = value ? ensureReviewCard(s.review, element.number, todayKey) : removeReviewCard(s.review, element.number);
      return { ...s, learned, review, studyDays: bumpStudyDay(s.studyDays, todayKey, value ? 1 : -1), achievements, xp: s.xp + (value ? 2 : 0) };
    });
    if (session && profile) void setElementLearned(element.number, value).catch(() => setSyncError(value ? "학습 완료 기록을 서버에 저장하지 못했어요." : "학습 해제 기록을 서버에 저장하지 못했어요."));
  };
  const setTabSafe = (next: Tab) => { setMoreOpen(false); setTab(next); if (next !== "quiz") { setReviewOnly(false); setFlashcards(false); setQuizConfig(null); } }; const recordAnswer = (element: ElementData, correct: boolean, mode: QuizMode, answer: string, kind: QuestionKind, sessionId: string, reviewMode = false) => { const todayKey = dateKey(); setState((s) => { const old = s.mastery[String(element.number)] || { correct: 0, attempts: 0 }; const mastery = { ...s.mastery, [String(element.number)]: { correct: old.correct + (correct ? 1 : 0), attempts: old.attempts + 1, lastAnswered: todayKey } }; const achievements = reviewMode ? s.achievements : awardLearnAchievements(s.achievements, learnedCountAfter(s.learned, element.number, correct)); const reviewCards = applyAnswer(s.review, element.number, correct ? "correct" : "wrong", todayKey); const reviewDay = reviewMode ? recordReviewAnswer(s.reviewDay, element.number, todayKey) : s.reviewDay; return { ...s, mastery, achievements, review: reviewCards, reviewDay, totalAnswers: s.totalAnswers + 1, correctAnswers: s.correctAnswers + (correct ? 1 : 0), wrong: correct ? s.wrong.filter((n) => n !== element.number) : s.wrong.includes(element.number) ? s.wrong : [element.number, ...s.wrong], learned: correct ? [...new Set([...s.learned, element.number])] : s.learned }; }); if (!reviewMode && session && profile) void recordQuizAnswer({ eventId: newEventId(), element, questionKind: kind, answer, mode, sessionId }).catch(() => setSyncError("학습 기록을 서버에 저장하지 못했어요. 오프라인 기록은 이 기기에 보관됩니다.")); }; const finishQuiz = (result: QuizResultData, sessionId: string, reviewMode = false) => {
    // 복습 퀴즈는 XP·세션·퀴즈 횟수·업적을 남기지 않는다. 답변은 recordAnswer에서 이미 저장됐다.
    if (reviewMode) return;
    if (!session && registerQuizCompletion()) window.setTimeout(() => setNudge(true), 700); void completeStudySession(sessionId).catch(() => setSyncError("학습 세션 완료를 서버에 저장하지 못했어요.")); setState((s) => { const achievements = [...s.achievements]; if (!achievements.includes("first")) achievements.push("first"); if (result.mode === "test" && result.score === result.total && !achievements.includes("perfect")) achievements.push("perfect"); return { ...s, quizAttempts: s.quizAttempts + 1, xp: s.xp + result.xp, achievements, sessions: [...s.sessions, { id: sessionId, date: dateKey(), score: result.score, total: result.total, learned: result.score, mode: result.mode, xp: result.xp }].slice(-60) }; }); };  // 복습 화면에 있는 동안 날짜가 바뀌면(자정 넘김) 목표를 다시 잡을 수 있게 날짜를 갱신한다.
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
      const pick = selectReviewTargets({ review: s.review, wrong: s.wrong, todayKey: reviewDayKey, reviewSchema: s.reviewSchema, limit: DEFAULT_REVIEW_LIMIT });
      const targets = [...pick.overdue, ...pick.dueToday, ...pick.unlearnedWrong];
      // 목표가 없으면 기록을 만들지 않는다. 상태가 그대로라 업데이트 루프도 없다.
      if (targets.length === 0) return s;
      return { ...s, reviewDay: setReviewTargets(s.reviewDay, targets, reviewDayKey) };
    });
  }, [tab, reviewDayKey, state.reviewDay?.date]);

  const reset = () => { if (window.confirm("학습 데이터와 통계를 모두 초기화할까요?")) setState({ ...emptyState(currentOwnerRef.current), settings: state.settings }); };
  const leaveAccount = () => { setSession(null); setProfile(null); setGuestMode(true); setAuthOpen(false); setNudge(false); applyOwner("guest"); }; const signOutNow = () => { void signOut().then(leaveAccount).catch(() => { leaveAccount(); setSyncError("로그아웃하지 못했어요. 잠시 후 다시 시도해 주세요."); }); };
  const deleteAccountNow = () => { if (!window.confirm("회원탈퇴하면 계정과 학습 기록이 모두 삭제되고 되돌릴 수 없어요. 계속할까요?")) return; void deleteAccount().then(() => { const storage = browserStorage(); const ownerId = session?.user?.id; if (storage && ownerId && isValidOwnerId(ownerId)) clearOwnedStore(storage, ownerId); leaveAccount(); }).catch((error) => { setSyncError(isDeleteAccountUnavailable(error) ? "회원탈퇴 기능이 아직 서버에 준비되지 않았어요. 관리자가 DB 함수를 먼저 적용해야 해요." : "회원탈퇴를 처리하지 못했어요. 잠시 후 다시 시도해 주세요."); }); }; // 복습 퀴즈: 오늘 목표에서 아직 답하지 않은 원소만 낸다. 목표 목록은 다시 선정하지 않는다.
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
  const quizPool = quizNumbersPool ?? (reviewOnly ? wrong : elements); const screens: Record<Tab, React.ReactNode> = { home: <Home state={state} onNavigate={setTabSafe} streak={streak} language={state.settings.language} />, table: <TableScreen onSelect={setSelected} learned={learned} language={state.settings.language} />, quiz: flashcards ? <FlashcardScreen language={state.settings.language} learned={learned} settings={state.settings} onMarkLearned={setLearned} onBack={() => setFlashcards(false)} /> : quizConfig ? <Quiz key={`${quizConfig.mode}-${quizConfig.count}-${quizConfig.sessionId}-${reviewOnly}-${quizConfig.review ? "review" : "quiz"}`} language={state.settings.language} pool={quizPool} mode={quizConfig.mode} count={quizConfig.count} answerMode={quizConfig.answerMode} difficulty={quizConfig.difficulty} settings={state.settings} sessionId={quizConfig.sessionId} review={quizConfig.review} onAnswer={recordAnswer} onComplete={finishQuiz} onBack={() => { const wasReview = quizConfig.review; setQuizConfig(null); if (wasReview) setTab("review"); }} /> : <QuizStart settings={state.settings} language={state.settings.language} onFlashcards={() => setFlashcards(true)} onStart={(mode, count, answerMode, _pool, difficulty) => { const sessionId = newEventId(); setQuizConfig({ mode, count, answerMode, difficulty: difficulty ?? "normal", sessionId }); if (session && profile) void createStudySession(sessionId, mode).catch(() => setSyncError("학습 세션을 서버에 만들지 못했어요.")); }} />, wrong: <WrongAnswers language={state.settings.language} wrong={wrong} onSelect={setSelected} onQuiz={() => { setReviewOnly(true); const sessionId = newEventId(); setQuizConfig({ mode: "learn", count: Math.min(10, wrong.length), answerMode: "choice", difficulty: "normal", sessionId, numbers: wrong.map((element) => element.number) }); if (session && profile) void createStudySession(sessionId, "learn").catch(() => setSyncError("학습 세션을 서버에 만들지 못했어요.")); setTab("quiz"); }} />, search: <SearchScreen language={state.settings.language} onSelect={setSelected} />, review: <ReviewHome state={state} language={state.settings.language} onStart={startReviewQuiz} />, stats: <Stats language={state.settings.language} state={state} />, settings: <Settings syncError={syncError} settings={state.settings} state={state} onSettings={(next) => setState((s) => ({ ...s, settings: { ...s.settings, ...next } }))} onReset={reset} session={session} profile={profile} authLoading={authLoading} onProfile={setProfile} onSignOut={signOutNow} onDeleteAccount={deleteAccountNow} onLogin={() => setAuthOpen(true)} /> }; if (authLoading && isSupabaseConfigured) return <AppSkeleton language={state.settings.language} />; if (recovery && isSupabaseConfigured) return <AuthScreen language={state.settings.language} session={session} recovery onProfile={setProfile} onRecoveryComplete={() => setRecovery(false)} />; if (authOpen || (isSupabaseConfigured && ((!session && !guestMode) || (session && !profile)))) return <AuthScreen language={state.settings.language} session={session} onProfile={setProfile} onClose={authOpen ? () => setAuthOpen(false) : undefined} onGuest={isSupabaseConfigured && !session ? () => { setGuestMode(true); setAuthOpen(false); } : undefined} />; return <div className="page-shell"><div className="mobile-app">{offline && <div className="offline-banner" role="status"><b>OFFLINE</b><span>{state.settings.language === "en" ? "No internet. Your record is saved on this device and will sync later." : "인터넷 연결이 끊겼어요. 학습 기록은 이 기기에 저장되고 나중에 동기화돼요."}</span></div>}<div className="screen-view" key={`${tab}-${quizConfig ? "active" : "menu"}`}>{screens[tab]}</div><nav className="bottom-nav" aria-label={state.settings.language === "en" ? "Main menu" : "주요 메뉴"}>{navItems.map((item) => <button key={item.id} className={tab === item.id ? "active" : ""} aria-current={tab === item.id ? "page" : undefined} onClick={() => setTabSafe(item.id)}><Icon name={item.icon} /><span>{state.settings.language === "en" ? item.english : item.label}</span></button>)}<button className={["review", "wrong", "stats", "settings"].includes(tab) ? "active" : ""} aria-haspopup="menu" aria-expanded={moreOpen} aria-label={state.wrong.length ? `${state.settings.language === "en" ? "More" : "더보기"} (${state.wrong.length})` : undefined} onClick={() => setMoreOpen((value) => !value)}><Icon name="more" /><span>{state.settings.language === "en" ? "More" : "더보기"}</span>{state.wrong.length > 0 && <b className="nav-badge">{state.wrong.length}</b>}</button></nav>{moreOpen && <div className="more-sheet-wrap" onClick={() => setMoreOpen(false)}><div className="more-sheet" role="menu" aria-label={state.settings.language === "en" ? "More menu" : "더보기 메뉴"}>{moreItems.map((item) => <button key={item.id} role="menuitem" className={tab === item.id ? "active" : ""} onClick={() => setTabSafe(item.id)}><Icon name={item.icon} /><span>{state.settings.language === "en" ? item.english : item.label}</span><b>{tab === item.id ? "✓" : "→"}</b></button>)}</div></div>}{selected && <DetailSheet element={selected} learned={learned.has(selected.number)} language={state.settings.language} onClose={() => setSelected(null)} onLearn={() => { setLearned(selected, true); setSelected(null); }} onUnlearn={() => { setLearned(selected, false); setSelected(null); }} />}{nudge && <GuestNudge language={state.settings.language} onClose={() => { setNudge(false); dismissLoginNudge(); }} onLogin={() => { setNudge(false); dismissLoginNudge(); setAuthOpen(true); }} />}{legacyPrompt && <LegacyDataPrompt language={state.settings.language} canAdopt={legacyPrompt.canAdopt} notice={legacyPrompt.notice} onAdopt={adoptLegacyData} onKeep={keepLegacyData} onDelete={deleteLegacyData} />}{syncError && <ErrorToast message={syncError} language={state.settings.language} onClose={() => setSyncError("")} />}</div></div>; }
