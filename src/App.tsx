import { useEffect, useMemo, useState } from "react";
import { categoryLabel, elements, periodicRows, type ElementData } from "./data";

type Tab = "home" | "table" | "quiz" | "wrong" | "stats" | "settings";
type QuizType = "symbol" | "name" | "number" | "connect";
type SettingsState = { sound: boolean; motion: boolean; dailyGoal: number };
type QuizSession = { date: string; score: number; total: number; learned: number };
type StudyState = {
  learned: number[];
  wrong: number[];
  quizAttempts: number;
  correctAnswers: number;
  totalAnswers: number;
  sessions: QuizSession[];
  settings: SettingsState;
};
type QuizQuestion = {
  type: QuizType;
  target: ElementData;
  choices: string[];
  answer: string;
  prompt: string;
  title: string;
};

const STORAGE_KEY = "periodic-table-memorizer:v2";
const defaultState: StudyState = {
  learned: [],
  wrong: [],
  quizAttempts: 0,
  correctAnswers: 0,
  totalAnswers: 0,
  sessions: [],
  settings: { sound: true, motion: true, dailyGoal: 10 },
};
const weekLabels = ["월", "화", "수", "목", "금", "토", "일"];
const quizTypeLabels: Record<QuizType, string> = {
  symbol: "기호 맞히기",
  name: "이름 맞히기",
  number: "원자 번호 맞히기",
  connect: "번호와 기호 연결",
};

function loadState(): StudyState {
  try {
    const parsed = JSON.parse(
      localStorage.getItem(STORAGE_KEY) || "null",
    ) as Partial<StudyState> | null;
    return {
      ...defaultState,
      ...parsed,
      settings: { ...defaultState.settings, ...parsed?.settings },
    };
  } catch {
    return defaultState;
  }
}
function dateKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}
function shuffle<T>(items: T[]) {
  return [...items].sort(() => Math.random() - 0.5);
}
function playTone(enabled: boolean, success: boolean) {
  if (!enabled || typeof window === "undefined") return;
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.frequency.value = success ? 660 : 220;
    oscillator.type = "sine";
    gain.gain.setValueAtTime(0.045, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + 0.14);
  } catch {
    /* 브라우저가 효과음을 막아도 학습 기능은 계속된다. */
  }
}

const Icon = ({ name }: { name: string }) => {
  const paths: Record<string, React.ReactNode> = {
    home: (
      <>
        <path d="M3 10.5 10 4l7 6.5" />
        <path d="M5.5 9.5V17h9V9.5" />
      </>
    ),
    table: (
      <>
        <rect x="3" y="3" width="14" height="14" rx="1" />
        <path d="M3 8h14M8 3v14M13 3v14M3 13h14" />
      </>
    ),
    quiz: (
      <>
        <circle cx="10" cy="10" r="7" />
        <path d="M8.2 8a2 2 0 1 1 2.4 1.9c-.6.2-.6.8-.6 1.1M10 14h.01" />
      </>
    ),
    wrong: (
      <>
        <path d="M5 3h9l2 2v12H5zM13 3v3h3" />
        <path d="m8 10 4 4m0-4-4 4" />
      </>
    ),
    stats: (
      <>
        <path d="M4 17V9m6 8V4m6 13v-6" />
      </>
    ),
    settings: (
      <>
        <circle cx="10" cy="10" r="2.5" />
        <path d="M10 2.8v1.4m0 11.6v1.4M17.2 10h-1.4M4.2 10H2.8m12.3-5.1-1 1M5.9 14.1l-1 1m10.2 0-1-1M5.9 5.9l-1-1" />
        <circle cx="10" cy="10" r="6" />
      </>
    ),
    close: <path d="m5 5 10 10m0-10L5 15" />,
  };
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      {paths[name]}
    </svg>
  );
};
function Header({ eyebrow, streakDays }: { eyebrow?: string; streakDays?: number }) {
  return (
    <header className="app-header">
      <div>
        <span>PERIODIC TABLE</span>
        <h1>{eyebrow || "원소 암기"}</h1>
      </div>
      {streakDays !== undefined && (
        <div className="streak">
          <i />
          <strong>{streakDays}</strong>일 연속
        </div>
      )}
    </header>
  );
}
function ElementCell({
  element,
  onClick,
  learned,
}: {
  element: ElementData;
  onClick: (e: ElementData) => void;
  learned: boolean;
}) {
  return (
    <button
      aria-label={`${element.number}번 ${element.name}`}
      className={`element-cell ${element.category} ${learned ? "learned-cell" : ""}`}
      onClick={() => onClick(element)}
    >
      <span className="atomic-no">{element.number}</span>
      <strong>{element.symbol}</strong>
      <span className="element-name">{element.name}</span>
    </button>
  );
}
function PeriodicTable({
  onSelect,
  learned,
}: {
  onSelect: (e: ElementData) => void;
  learned: Set<number>;
}) {
  const bySymbol = useMemo(() => new Map(elements.map((e) => [e.symbol, e])), []);
  return (
    <div className="table-scroll">
      <div className="periodic-wrap">
        <div className="group-numbers">
          {Array.from({ length: 18 }, (_, i) => (
            <span key={i}>{i + 1}</span>
          ))}
        </div>
        {periodicRows.map((row, r) => (
          <div className="period-row" key={r}>
            {row.map((symbol, i) =>
              symbol ? (
                <ElementCell
                  key={symbol}
                  element={bySymbol.get(symbol)!}
                  learned={learned.has(bySymbol.get(symbol)!.number)}
                  onClick={onSelect}
                />
              ) : (
                <span key={i} className="element-gap" />
              ),
            )}
          </div>
        ))}
        <div className="series-row">
          <span className="series-label">란타넘족</span>
          {elements.slice(57, 71).map((e) => (
            <ElementCell
              key={e.symbol}
              element={e}
              learned={learned.has(e.number)}
              onClick={onSelect}
            />
          ))}
        </div>
        <div className="series-row">
          <span className="series-label">악티늄족</span>
          {elements.slice(89, 103).map((e) => (
            <ElementCell
              key={e.symbol}
              element={e}
              learned={learned.has(e.number)}
              onClick={onSelect}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
function Home({
  state,
  onNavigate,
  streak,
}: {
  state: StudyState;
  onNavigate: (tab: Tab) => void;
  streak: number;
}) {
  const learned = state.learned.length;
  const today = state.sessions
    .filter((s) => s.date === dateKey())
    .reduce((sum, s) => sum + s.learned, 0);
  const goalDone = today >= state.settings.dailyGoal;
  return (
    <>
      <Header streakDays={streak} />
      <main>
        <section className={`streak-panel ${goalDone ? "complete" : ""}`}>
          <div className="streak-copy">
            <div>
              <span>이번 주 연속 학습</span>
              <strong>{streak}일째 이어가는 중</strong>
            </div>
            <b>{goalDone ? "오늘 완료" : "오늘 학습 중"}</b>
          </div>
          <div className="week-row">
            {weekLabels.map((day, index) => {
              const d = new Date();
              const mondayOffset = (d.getDay() + 6) % 7;
              const dayDate = new Date(d);
              dayDate.setDate(d.getDate() - mondayOffset + index);
              const done = state.sessions.some((s) => s.date === dateKey(dayDate));
              return (
                <div key={day} className={done ? "done" : index === mondayOffset ? "today" : ""}>
                  <span>{done ? "✓" : ""}</span>
                  <small>{day}</small>
                </div>
              );
            })}
          </div>
        </section>
        <section className="progress-section">
          <div className="section-line">
            <div>
              <h2>암기 진행률</h2>
              <p>오늘 {today}개의 원소를 익혔어요</p>
            </div>
            <strong className="count-change">
              {learned} <small>/ 118</small>
            </strong>
          </div>
          <div className="progress-track">
            <span style={{ width: `${(learned / 118) * 100}%` }} />
          </div>
          <div className={`daily-goal ${goalDone ? "achieved" : ""}`}>
            <span>
              <b>{goalDone ? "목표 달성" : "오늘의 목표"}</b>
              <small>원소 {state.settings.dailyGoal}개 학습하기</small>
            </span>
            <strong>
              {Math.min(today, state.settings.dailyGoal)} / {state.settings.dailyGoal}
            </strong>
          </div>
        </section>
        <section className="learning-path">
          <div className="section-heading">
            <div>
              <h2>오늘의 학습</h2>
              <p>짧게 나누어 매일 이어가세요</p>
            </div>
            <span>3단계</span>
          </div>
          <div className="path-line" />
          <button className="path-step completed" onClick={() => onNavigate("table")}>
            <span className="path-node">✓</span>
            <span>
              <small>1단계 · 탐색</small>
              <strong>주기율표 살펴보기</strong>
              <em>{learned}개 학습 완료</em>
            </span>
            <b>열기 →</b>
          </button>
          <button className="path-step current" onClick={() => onNavigate("quiz")}>
            <span className="path-node">2</span>
            <span>
              <small>2단계 · 지금 학습</small>
              <strong>랜덤 원소 퀴즈</strong>
              <em>10문제 · 약 3분</em>
            </span>
            <b>시작 →</b>
          </button>
          <button className="path-step" onClick={() => onNavigate("wrong")}>
            <span className="path-node">3</span>
            <span>
              <small>3단계</small>
              <strong>오답 다시 복습</strong>
              <em>{state.wrong.length}개 원소</em>
            </span>
            <b>{state.wrong.length ? "복습 →" : "없음"}</b>
          </button>
        </section>
        <button className="continue-button" onClick={() => onNavigate("quiz")}>
          <span>
            <small>빠른 학습</small>
            <strong>3분 퀴즈로 오늘 목표 채우기</strong>
          </span>
          <b>→</b>
        </button>
      </main>
    </>
  );
}
function TableScreen({
  onSelect,
  learned,
}: {
  onSelect: (e: ElementData) => void;
  learned: Set<number>;
}) {
  return (
    <>
      <Header eyebrow="주기율표" />
      <main>
        <div className="screen-intro">
          <p>색상은 원소의 분류를 나타냅니다.</p>
          <span>{learned.size} / 118 학습</span>
        </div>
        <PeriodicTable onSelect={onSelect} learned={learned} />
        <div className="tip">
          <b>학습 팁</b>
          <p>같은 족의 원소는 비슷한 성질을 가져요. 밝게 표시된 원소는 학습 완료 상태예요.</p>
        </div>
      </main>
    </>
  );
}
function makeQuestion(target: ElementData, type: QuizType): QuizQuestion {
  const others = shuffle(elements.filter((e) => e.number !== target.number)).slice(0, 3);
  if (type === "symbol" || type === "connect")
    return {
      type,
      target,
      choices: shuffle([target.symbol, ...others.map((e) => e.symbol)]),
      answer: target.symbol,
      prompt:
        type === "connect"
          ? `원자번호 ${target.number}번과 연결되는 기호는?`
          : "다음 원소의 기호는?",
      title: target.name,
    };
  if (type === "name")
    return {
      type,
      target,
      choices: shuffle([target.name, ...others.map((e) => e.name)]),
      answer: target.name,
      prompt: `기호 ${target.symbol}의 원소 이름은?`,
      title: target.symbol,
    };
  return {
    type,
    target,
    choices: shuffle([String(target.number), ...others.map((e) => String(e.number))]),
    answer: String(target.number),
    prompt: `${target.name}의 원자번호는?`,
    title: target.symbol,
  };
}
function Quiz({
  pool,
  settings,
  onAnswer,
  onComplete,
  onReview,
}: {
  pool: ElementData[];
  settings: SettingsState;
  onAnswer: (element: ElementData, correct: boolean) => void;
  onComplete: (score: number, total: number, learnedNumbers: number[]) => void;
  onReview: () => void;
}) {
  const questionCount = Math.min(10, pool.length);
  const [targets, setTargets] = useState(() => shuffle(pool).slice(0, questionCount));
  const [step, setStep] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);
  const item = targets[step];
  const type = item ? (['symbol', 'name', 'number', 'connect'] as QuizType[])[(item.number + step) % 4] : 'symbol';
  const question = useMemo(() => item ? makeQuestion(item, type) : null, [item, type]);
  useEffect(() => {
    setTargets(shuffle(pool).slice(0, questionCount));
    setStep(0);
    setSelected(null);
    setScore(0);
    setDone(false);
  }, [pool, questionCount]);
  if (!item || !question)
    return (
      <>
        <Header eyebrow="원소 퀴즈" />
        <main className="empty-state">
          <h2>복습할 원소가 없어요</h2>
          <p>주기율표에서 원소를 살펴보거나 일반 퀴즈를 풀어 보세요.</p>
          <button className="primary-button" onClick={onReview}>
            오답 노트로 이동
          </button>
        </main>
      </>
    );
  const isCorrect = selected === question.answer;
  if (done)
    return (
      <QuizResult
        score={score}
        total={questionCount}
        onRestart={() => {
          setTargets(shuffle(pool).slice(0, questionCount));
          setStep(0);
          setSelected(null);
          setScore(0);
          setDone(false);
        }}
        onReview={onReview}
      />
    );
  const choose = (choice: string) => {
    if (selected) return;
    const correct = choice === question.answer;
    setSelected(choice);
    if (correct) setScore((v) => v + 1);
    onAnswer(item, correct);
    playTone(settings.sound, correct);
  };
  const next = () => {
    if (!selected) return;
    if (step === questionCount - 1) {
      setDone(true);
      onComplete(score + (isCorrect ? 1 : 0), questionCount, [
        ...new Set(targets.map((e) => e.number)),
      ]);
    } else {
      setStep((v) => v + 1);
      setSelected(null);
    }
  };
  return (
    <>
      <Header eyebrow="원소 퀴즈" />
      <main className="quiz-main">
        <div className="quiz-progress">
          <span>
            {step + 1} / {questionCount} · {quizTypeLabels[type]}
          </span>
          <div>
            <i style={{ width: `${((step + (selected ? 1 : 0)) / questionCount) * 100}%` }} />
          </div>
        </div>
        <section className="question" key={`${step}-${item.number}`}>
          <p>{question.prompt}</p>
          <h2>{question.title}</h2>
          <div className="answers">
            {question.choices.map((choice, i) => {
              const state =
                selected && choice === question.answer
                  ? "answer-correct"
                  : selected === choice
                    ? "answer-wrong"
                    : selected
                      ? "answer-muted"
                      : "";
              return (
                <button
                  disabled={!!selected}
                  onClick={() => choose(choice)}
                  className={state}
                  key={choice}
                >
                  <span>{i + 1}</span>
                  {choice}
                  <i>{state === "answer-correct" ? "✓" : state === "answer-wrong" ? "×" : ""}</i>
                </button>
              );
            })}
          </div>
        </section>
        <div
          className={`answer-feedback ${selected ? "visible" : ""} ${isCorrect ? "success" : "error"}`}
          aria-live="polite"
        >
          <strong>{isCorrect ? "정답!" : "아쉬워요"}</strong>
          <span>
            {isCorrect ? "좋아요, 정확히 기억했어요." : `정답은 ${question.answer}입니다.`}
          </span>
        </div>
        <button
          className={`primary-button next-question ${selected ? "visible" : ""}`}
          disabled={!selected}
          onClick={next}
        >
          {step === questionCount - 1 ? "결과 보기" : "다음 문제"}
        </button>
      </main>
    </>
  );
}
function QuizResult({
  score,
  total,
  onRestart,
  onReview,
}: {
  score: number;
  total: number;
  onRestart: () => void;
  onReview: () => void;
}) {
  return (
    <>
      <Header eyebrow="퀴즈 결과" />
      <main className="result-main">
        <div className="result-mark">
          <span>학습 완료</span>
          <strong>
            {score}
            <small> / {total}</small>
          </strong>
          <p>
            {score === total
              ? "완벽해요! 모든 문제를 정확히 기억했어요."
              : "잘했어요! 틀린 원소만 한 번 더 복습해 보세요."}
          </p>
        </div>
        <div className="result-rows">
          <div>
            <span>맞힌 문제</span>
            <strong className="correct">{score}</strong>
          </div>
          <div>
            <span>틀린 문제</span>
            <strong className="incorrect">{total - score}</strong>
          </div>
        </div>
        <button className="primary-button" onClick={onRestart}>
          다시 풀기
        </button>
        <button className="secondary-button" onClick={onReview}>
          오답 확인
        </button>
      </main>
    </>
  );
}
function WrongAnswers({
  wrong,
  onSelect,
  onQuiz,
}: {
  wrong: ElementData[];
  onSelect: (e: ElementData) => void;
  onQuiz: () => void;
}) {
  return (
    <>
      <Header eyebrow="오답 노트" />
      <main>
        <div className="screen-intro">
          <p>헷갈린 원소를 다시 확인해 보세요.</p>
          <span>{wrong.length}개</span>
        </div>
        {wrong.length ? (
          <>
            <div className="wrong-list">
              {wrong.map((e) => (
                <button key={e.symbol} onClick={() => onSelect(e)}>
                  <span className={`symbol-chip ${e.category}`}>{e.symbol}</span>
                  <span>
                    <strong>{e.name}</strong>
                    <small>
                      {categoryLabel[e.category]} · {e.state}
                    </small>
                  </span>
                  <b>원자번호 {e.number}</b>
                  <i>›</i>
                </button>
              ))}
            </div>
            <button className="primary-button" style={{ marginTop: 18 }} onClick={onQuiz}>
              오답 다시 풀기
            </button>
          </>
        ) : (
          <div className="empty-state">
            <h2>오답이 없어요</h2>
            <p>퀴즈에서 틀린 원소가 여기에 자동으로 모여요.</p>
          </div>
        )}
        <div className="tip">
          <b>오답 복습</b>
          <p>오답을 다시 맞히면 목록에서 자동으로 제거돼요.</p>
        </div>
      </main>
    </>
  );
}
function Stats({ state }: { state: StudyState }) {
  const accuracy = state.totalAnswers
    ? Math.round((state.correctAnswers / state.totalAnswers) * 100)
    : 0;
  const recent = state.sessions.slice(-5).reverse();
  const weekTotal = state.sessions
    .filter((s) => {
      const d = new Date();
      const diff = Math.floor((d.getTime() - new Date(`${s.date}T00:00:00`).getTime()) / 86400000);
      return diff >= 0 && diff < 7;
    })
    .reduce((sum, s) => sum + s.learned, 0);
  return (
    <>
      <Header eyebrow="학습 통계" />
      <main>
        <section className="stats-summary">
          <p>최근 7일 학습</p>
          <div>
            <strong>
              {weekTotal}
              <small>개 원소</small>
            </strong>
            <span>{state.sessions.length ? "실제 학습 기록 기준" : "아직 학습 기록이 없어요"}</span>
          </div>
        </section>
        <div className="stat-lines">
          <div>
            <span>총 학습 원소</span>
            <strong>
              {state.learned.length} <small>/ 118</small>
            </strong>
          </div>
          <div>
            <span>퀴즈 풀이 수</span>
            <strong>
              {state.quizAttempts} <small>회</small>
            </strong>
          </div>
          <div>
            <span>누적 정답률</span>
            <strong>
              {accuracy} <small>%</small>
            </strong>
          </div>
          <div>
            <span>정답 / 오답</span>
            <strong>
              {state.correctAnswers} <small>/ {state.totalAnswers - state.correctAnswers}</small>
            </strong>
          </div>
        </div>
        <section className="chart-section">
          <div className="section-line">
            <div>
              <h2>최근 7일</h2>
              <p>일별 학습한 원소 수</p>
            </div>
            <strong>{weekTotal}개</strong>
          </div>
          <div className="bar-chart">
            {weekLabels.map((day, i) => {
              const d = new Date();
              const mondayOffset = (d.getDay() + 6) % 7;
              const dayDate = new Date(d);
              dayDate.setDate(d.getDate() - mondayOffset + i);
              const value = state.sessions
                .filter((s) => s.date === dateKey(dayDate))
                .reduce((sum, s) => sum + s.learned, 0);
              return (
                <div key={day}>
                  <span
                    style={{ height: `${Math.min(100, value * 10)}%` }}
                    className={i === mondayOffset ? "active" : ""}
                  />
                  <small>{day}</small>
                </div>
              );
            })}
          </div>
        </section>
        <div className="recent">
          <h2>최근 학습</h2>
          {recent.length ? (
            recent.map((s, i) => (
              <div key={`${s.date}-${i}`}>
                <span>{s.date === dateKey() ? "오늘" : s.date.slice(5)}</span>
                <p>
                  <b>원소 퀴즈</b>
                  <small>
                    {s.score} / {s.total} 정답 · {s.learned}개 학습
                  </small>
                </p>
              </div>
            ))
          ) : (
            <p className="muted-copy">퀴즈를 완료하면 최근 학습 기록이 표시돼요.</p>
          )}
        </div>
      </main>
    </>
  );
}
function Toggle({ checked, onChange }: { checked: boolean; onChange: () => void }) {
  return (
    <button
      className={`toggle ${checked ? "on" : ""}`}
      role="switch"
      aria-checked={checked}
      onClick={onChange}
    >
      <span />
    </button>
  );
}
function Settings({
  settings,
  onSettings,
  onReset,
}: {
  settings: SettingsState;
  onSettings: (next: Partial<SettingsState>) => void;
  onReset: () => void;
}) {
  return (
    <>
      <Header eyebrow="설정" />
      <main className="settings-main">
        <section className="profile-panel">
          <div className="profile-atom">
            <span>{settings.dailyGoal}</span>O
          </div>
          <div>
            <small>학습 기록</small>
            <h2>원소 탐험가</h2>
            <p>목표를 꾸준히 달성해 보세요</p>
          </div>
          <b>개인 학습</b>
        </section>
        <div className="settings-group">
          <h2>학습 설정</h2>
          <div className="settings-panel">
            <div className="setting-row">
              <span>
                <strong>효과음</strong>
                <small>정답과 완료 효과음을 재생해요</small>
              </span>
              <Toggle
                checked={settings.sound}
                onChange={() => onSettings({ sound: !settings.sound })}
              />
            </div>
            <div className="setting-row">
              <span>
                <strong>학습 모션</strong>
                <small>정답과 화면 전환 애니메이션</small>
              </span>
              <Toggle
                checked={settings.motion}
                onChange={() => onSettings({ motion: !settings.motion })}
              />
            </div>
          </div>
        </div>
        <div className="settings-group">
          <h2>퀴즈</h2>
          <div className="settings-panel compact">
            <button
              className="setting-link"
              onClick={() => onSettings({ dailyGoal: settings.dailyGoal === 10 ? 20 : 10 })}
            >
              <span>
                <strong>하루 학습 목표</strong>
                <small>
                  원소 {settings.dailyGoal}개 · 클릭해 {settings.dailyGoal === 10 ? 20 : 10}개로
                  변경
                </small>
              </span>
              <b>›</b>
            </button>
          </div>
        </div>
        <div className="settings-group">
          <h2>데이터</h2>
          <div className="settings-panel compact">
            <button className="setting-link" onClick={onReset}>
              <span>
                <strong>학습 데이터 초기화</strong>
                <small>학습·오답·통계 기록을 모두 지워요</small>
              </span>
              <b>›</b>
            </button>
          </div>
        </div>
        <p className="source-note">
          원소 기준 데이터: PubChem Periodic Table / IUPAC 표준 주기율표
        </p>
      </main>
    </>
  );
}
function DetailSheet({
  element,
  learned,
  onClose,
  onLearn,
  onUnlearn,
}: {
  element: ElementData;
  learned: boolean;
  onClose: () => void;
  onLearn: () => void;
  onUnlearn: () => void;
}) {
  return (
    <div className="sheet-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <section className="detail-sheet">
        <div className="sheet-handle" />
        <button className="close-button" onClick={onClose} aria-label="닫기">
          <Icon name="close" />
        </button>
        <div className="element-hero">
          <span className={`hero-symbol ${element.category}`}>
            <small>{element.number}</small>
            {element.symbol}
          </span>
          <div>
            <p>{categoryLabel[element.category]}</p>
            <h2>{element.name}</h2>
            <span>{element.english}</span>
          </div>
        </div>
        <div className="fact-grid">
          <div>
            <span>원자량</span>
            <strong>{element.atomicWeight} u</strong>
          </div>
          <div>
            <span>분류</span>
            <strong>{categoryLabel[element.category]}</strong>
          </div>
          <div>
            <span>주기</span>
            <strong>{element.period}주기</strong>
          </div>
          <div>
            <span>족</span>
            <strong>{element.group ? `${element.group}족` : "f-블록"}</strong>
          </div>
          <div>
            <span>상온 상태</span>
            <strong>{element.state}</strong>
          </div>
          <div>
            <span>원자번호</span>
            <strong>{element.number}</strong>
          </div>
        </div>
        <div className="easy-note">
          <b>쉽게 이해하기</b>
          <p>
            {element.name}은(는) 원자번호 {element.number}번 원소예요.{" "}
            {categoryLabel[element.category]}에 속하고, 상온에서 {element.state} 상태입니다.
          </p>
        </div>
        <button className="primary-button learned" onClick={learned ? onUnlearn : onLearn}>
          {learned ? "학습 완료 취소" : "암기했어요"}
        </button>
      </section>
    </div>
  );
}

const navItems: { id: Tab; label: string; icon: string }[] = [
  { id: "home", label: "홈", icon: "home" },
  { id: "table", label: "주기율표", icon: "table" },
  { id: "quiz", label: "퀴즈", icon: "quiz" },
  { id: "wrong", label: "오답", icon: "wrong" },
  { id: "stats", label: "통계", icon: "stats" },
  { id: "settings", label: "설정", icon: "settings" },
];
export default function App() {
  const [tab, setTab] = useState<Tab>("home");
  const [selected, setSelected] = useState<ElementData | null>(null);
  const [reviewOnly, setReviewOnly] = useState(false);
  const [state, setState] = useState<StudyState>(() => loadState());
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    document.documentElement.dataset.motion = String(state.settings.motion);
  }, [state]);
  const learned = useMemo(() => new Set(state.learned), [state.learned]);
  const wrong = useMemo(
    () => state.wrong.map((n) => elements[n - 1]).filter(Boolean),
    [state.wrong],
  );
  const streak = useMemo(() => {
    let count = 0;
    const cursor = new Date();
    while (state.sessions.some((s) => s.date === dateKey(cursor))) {
      count++;
      cursor.setDate(cursor.getDate() - 1);
    }
    return count;
  }, [state.sessions]);
  const updateWrong = (element: ElementData, correct: boolean) =>
    setState((s) => ({
      ...s,
      wrong: correct
        ? s.wrong.filter((n) => n !== element.number)
        : s.wrong.includes(element.number)
          ? s.wrong
          : [element.number, ...s.wrong],
      totalAnswers: s.totalAnswers + 1,
      correctAnswers: s.correctAnswers + (correct ? 1 : 0),
    }));
  const finishQuiz = (score: number, total: number, learnedNumbers: number[]) =>
    setState((s) => ({
      ...s,
      quizAttempts: s.quizAttempts + 1,
      sessions: [
        ...s.sessions,
        { date: dateKey(), score, total, learned: learnedNumbers.length },
      ].slice(-60),
      learned: [...new Set([...s.learned, ...learnedNumbers])],
    }));
  const reset = () => {
    if (window.confirm("학습 데이터와 통계를 모두 초기화할까요?")) setState(defaultState);
  };
  const quizPool = reviewOnly ? wrong : elements;
  const screens: Record<Tab, React.ReactNode> = {
    home: <Home state={state} onNavigate={setTab} streak={streak} />,
    table: <TableScreen onSelect={setSelected} learned={learned} />,
    quiz: (
      <Quiz
        key={reviewOnly ? "review" : "all"}
        pool={quizPool}
        settings={state.settings}
        onAnswer={updateWrong}
        onComplete={finishQuiz}
        onReview={() => setTab("wrong")}
      />
    ),
    wrong: (
      <WrongAnswers
        wrong={wrong}
        onSelect={setSelected}
        onQuiz={() => {
          setReviewOnly(true);
          setTab("quiz");
        }}
      />
    ),
    stats: <Stats state={state} />,
    settings: (
      <Settings
        settings={state.settings}
        onSettings={(next) => setState((s) => ({ ...s, settings: { ...s.settings, ...next } }))}
        onReset={reset}
      />
    ),
  };
  return (
    <div className="page-shell">
      <div className="mobile-app">
        <div className="screen-view" key={tab}>
          {screens[tab]}
        </div>
        <nav className="bottom-nav">
          {navItems.map((item) => (
            <button
              key={item.id}
              className={tab === item.id ? "active" : ""}
              onClick={() => {
                setTab(item.id);
                if (item.id !== "quiz") setReviewOnly(false);
              }}
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
        {selected && (
          <DetailSheet
            element={selected}
            learned={learned.has(selected.number)}
            onClose={() => setSelected(null)}
            onLearn={() => {
              setState((s) => ({ ...s, learned: [...new Set([...s.learned, selected.number])] }));
              setSelected(null);
            }}
            onUnlearn={() => {
              setState((s) => ({ ...s, learned: s.learned.filter((n) => n !== selected.number) }));
              setSelected(null);
            }}
          />
        )}
      </div>
    </div>
  );
}
