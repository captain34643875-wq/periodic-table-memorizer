import { useEffect, useMemo, useState } from 'react';

type ElementData = {
  number: number;
  symbol: string;
  name: string;
  english: string;
  category: 'nonmetal' | 'noble' | 'alkali' | 'alkaline' | 'metalloid' | 'halogen' | 'metal' | 'transition' | 'lanthanide' | 'actinide';
  period: number;
  group?: number;
};

const symbols = `H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og`.split(' ');
const korean = `수소 헬륨 리튬 베릴륨 붕소 탄소 질소 산소 플루오린 네온 나트륨 마그네슘 알루미늄 규소 인 황 염소 아르곤 칼륨 칼슘 스칸듐 타이타늄 바나듐 크로뮴 망가니즈 철 코발트 니켈 구리 아연 갈륨 저마늄 비소 셀레늄 브로민 크립톤 루비듐 스트론튬 이트륨 지르코늄 나이오븀 몰리브데넘 테크네튬 루테늄 로듐 팔라듐 은 카드뮴 인듐 주석 안티모니 텔루륨 아이오딘 제논 세슘 바륨 란타넘 세륨 프라세오디뮴 네오디뮴 프로메튬 사마륨 유로퓸 가돌리늄 터븀 디스프로슘 홀뮴 어븀 툴륨 이터븀 루테튬 하프늄 탄탈럼 텅스텐 레늄 오스뮴 이리듐 백금 금 수은 탈륨 납 비스무트 폴로늄 아스타틴 라돈 프랑슘 라듐 악티늄 토륨 프로트악티늄 우라늄 넵투늄 플루토늄 아메리슘 퀴륨 버클륨 캘리포늄 아인슈타이늄 페르뮴 멘델레븀 노벨륨 로렌슘 러더포듐 더브늄 시보귬 보륨 하슘 마이트너륨 다름슈타튬 뢴트게늄 코페르니슘 니호늄 플레로븀 모스코븀 리버모륨 테네신 오가네손`.split(' ');
const english = ['Hydrogen', 'Helium', 'Lithium', 'Beryllium', 'Boron', 'Carbon', 'Nitrogen', 'Oxygen', 'Fluorine', 'Neon'];

const rows = [
  ['H', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', 'He'],
  ['Li', 'Be', '', '', '', '', '', '', '', '', '', '', 'B', 'C', 'N', 'O', 'F', 'Ne'],
  ['Na', 'Mg', '', '', '', '', '', '', '', '', '', '', 'Al', 'Si', 'P', 'S', 'Cl', 'Ar'],
  ['K', 'Ca', 'Sc', 'Ti', 'V', 'Cr', 'Mn', 'Fe', 'Co', 'Ni', 'Cu', 'Zn', 'Ga', 'Ge', 'As', 'Se', 'Br', 'Kr'],
  ['Rb', 'Sr', 'Y', 'Zr', 'Nb', 'Mo', 'Tc', 'Ru', 'Rh', 'Pd', 'Ag', 'Cd', 'In', 'Sn', 'Sb', 'Te', 'I', 'Xe'],
  ['Cs', 'Ba', 'La', 'Hf', 'Ta', 'W', 'Re', 'Os', 'Ir', 'Pt', 'Au', 'Hg', 'Tl', 'Pb', 'Bi', 'Po', 'At', 'Rn'],
  ['Fr', 'Ra', 'Ac', 'Rf', 'Db', 'Sg', 'Bh', 'Hs', 'Mt', 'Ds', 'Rg', 'Cn', 'Nh', 'Fl', 'Mc', 'Lv', 'Ts', 'Og'],
];

const categoryOf = (n: number, symbol: string): ElementData['category'] => {
  if (n >= 57 && n <= 71) return 'lanthanide';
  if (n >= 89 && n <= 103) return 'actinide';
  if (['He', 'Ne', 'Ar', 'Kr', 'Xe', 'Rn', 'Og'].includes(symbol)) return 'noble';
  if (['F', 'Cl', 'Br', 'I', 'At', 'Ts'].includes(symbol)) return 'halogen';
  if (['Li', 'Na', 'K', 'Rb', 'Cs', 'Fr'].includes(symbol)) return 'alkali';
  if (['Be', 'Mg', 'Ca', 'Sr', 'Ba', 'Ra'].includes(symbol)) return 'alkaline';
  if (['B', 'Si', 'Ge', 'As', 'Sb', 'Te', 'Po'].includes(symbol)) return 'metalloid';
  if (['H', 'C', 'N', 'O', 'P', 'S', 'Se'].includes(symbol)) return 'nonmetal';
  if ((n >= 21 && n <= 30) || (n >= 39 && n <= 48) || (n >= 72 && n <= 80) || (n >= 104 && n <= 112)) return 'transition';
  return 'metal';
};

const elements: ElementData[] = symbols.map((symbol, index) => {
  const position = rows.flatMap((row, period) => row.map((s, group) => ({ s, period: period + 1, group: group + 1 }))).find((x) => x.s === symbol);
  return {
    number: index + 1,
    symbol,
    name: korean[index],
    english: english[index] || symbol,
    category: categoryOf(index + 1, symbol),
    period: position?.period || (index < 71 ? 6 : 7),
    group: position?.group,
  };
});

const categoryLabel: Record<ElementData['category'], string> = {
  nonmetal: '비금속', noble: '비활성 기체', alkali: '알칼리 금속', alkaline: '알칼리 토금속',
  metalloid: '준금속', halogen: '할로젠', metal: '전이후 금속', transition: '전이 금속',
  lanthanide: '란타넘족', actinide: '악티늄족',
};

const Icon = ({ name }: { name: string }) => {
  const paths: Record<string, React.ReactNode> = {
    home: <><path d="M3 10.5 10 4l7 6.5" /><path d="M5.5 9.5V17h9V9.5" /></>,
    table: <><rect x="3" y="3" width="14" height="14" rx="1" /><path d="M3 8h14M8 3v14M13 3v14M3 13h14" /></>,
    quiz: <><circle cx="10" cy="10" r="7" /><path d="M8.2 8a2 2 0 1 1 2.4 1.9c-.6.2-.6.8-.6 1.1M10 14h.01" /></>,
    wrong: <><path d="M5 3h9l2 2v12H5zM13 3v3h3" /><path d="m8 10 4 4m0-4-4 4" /></>,
    stats: <><path d="M4 17V9m6 8V4m6 13v-6" /></>,
    settings: <><circle cx="10" cy="10" r="2.5" /><path d="M10 2.8v1.4m0 11.6v1.4M17.2 10h-1.4M4.2 10H2.8m12.3-5.1-1 1M5.9 14.1l-1 1m10.2 0-1-1M5.9 5.9l-1-1" /><circle cx="10" cy="10" r="6" /></>,
    close: <path d="m5 5 10 10m0-10L5 15" />,
    back: <path d="m12.5 4-6 6 6 6" />,
  };
  return <svg viewBox="0 0 20 20" aria-hidden="true">{paths[name]}</svg>;
};

function ElementCell({ element, onClick }: { element: ElementData; onClick: (e: ElementData) => void }) {
  return (
    <button className={`element-cell ${element.category}`} onClick={() => onClick(element)}>
      <span className="atomic-no">{element.number}</span>
      <strong>{element.symbol}</strong>
      <span className="element-name">{element.name}</span>
    </button>
  );
}

function PeriodicTable({ onSelect }: { onSelect: (e: ElementData) => void }) {
  const bySymbol = useMemo(() => new Map(elements.map((e) => [e.symbol, e])), []);
  return (
    <div className="table-scroll">
      <div className="periodic-wrap">
        <div className="group-numbers">{Array.from({ length: 18 }, (_, i) => <span key={i}>{i + 1}</span>)}</div>
        {rows.map((row, r) => (
          <div className="period-row" key={r}>
            {row.map((symbol, i) => symbol ? <ElementCell key={symbol} element={bySymbol.get(symbol)!} onClick={onSelect} /> : <span key={i} className="element-gap" />)}
          </div>
        ))}
        <div className="series-row">
          <span className="series-label">란타넘족</span>
          {elements.slice(57, 71).map((e) => <ElementCell key={e.symbol} element={e} onClick={onSelect} />)}
        </div>
        <div className="series-row">
          <span className="series-label">악티늄족</span>
          {elements.slice(89, 103).map((e) => <ElementCell key={e.symbol} element={e} onClick={onSelect} />)}
        </div>
      </div>
    </div>
  );
}

function Header({ eyebrow, streakDays = 7 }: { eyebrow?: string; streakDays?: number }) {
  return <header className="app-header"><div><span>PERIODIC TABLE</span><h1>{eyebrow || '원소 암기'}</h1></div><div className="streak"><i /> <strong>{streakDays}</strong>일 연속</div></header>;
}

function Home({ learned, todayComplete, onNavigate }: { learned: number; todayComplete: boolean; onNavigate: (tab: string) => void }) {
  const week = ['월', '화', '수', '목', '금', '토', '일'];
  return (
    <>
      <Header streakDays={todayComplete ? 8 : 7} />
      <main>
        <section className={`streak-panel ${todayComplete ? 'complete' : ''}`}>
          <div className="streak-copy"><div><span>이번 주 연속 학습</span><strong>{todayComplete ? '8일째 이어가는 중' : '7일째 이어가는 중'}</strong></div><b>{todayComplete ? '오늘 완료' : '오늘 학습 중'}</b></div>
          <div className="week-row">{week.map((day, index) => {
            const completed = index < 4 || (index === 4 && todayComplete);
            return <div key={day} className={completed ? 'done' : index === 4 ? 'today' : ''}><span>{completed ? '✓' : ''}</span><small>{day}</small></div>;
          })}</div>
        </section>
        <section className="progress-section">
          <div className="section-line"><div><h2>암기 진행률</h2><p>오늘 {learned - 24 + 3}개의 원소를 익혔어요</p></div><strong className="count-change">{learned} <small>/ 118</small></strong></div>
          <div className="progress-track"><span style={{ width: `${(learned / 118) * 100}%` }} /></div>
          <div className={`daily-goal ${todayComplete ? 'achieved' : ''}`}><span><b>{todayComplete ? '목표 달성' : '오늘의 목표'}</b><small>원소 10개 학습하기</small></span><strong>{todayComplete ? '완료' : `${learned - 21} / 10`}</strong></div>
        </section>
        <section className="learning-path">
          <div className="section-heading"><div><h2>오늘의 학습</h2><p>짧게 나누어 매일 이어가세요</p></div><span>3단계</span></div>
          <div className="path-line" />
          <button className="path-step completed" onClick={() => onNavigate('table')}><span className="path-node">✓</span><span><small>1단계 · 완료</small><strong>2주기 원소 살펴보기</strong><em>7개 원소</em></span><b>+10 XP</b></button>
          <button className="path-step current" onClick={() => onNavigate('quiz')}><span className="path-node">2</span><span><small>2단계 · 지금 학습</small><strong>원소 기호 퀴즈</strong><em>약 3분</em></span><b>시작 →</b></button>
          <button className="path-step" onClick={() => onNavigate('wrong')}><span className="path-node">3</span><span><small>3단계</small><strong>오늘의 오답 복습</strong><em>4개 원소</em></span><b>대기</b></button>
        </section>
        <button className="continue-button" onClick={() => onNavigate('quiz')}><span><small>빠른 학습</small><strong>3분 퀴즈로 오늘 목표 채우기</strong></span><b>→</b></button>
      </main>
    </>
  );
}

function TableScreen({ onSelect }: { onSelect: (e: ElementData) => void }) {
  return <><Header eyebrow="주기율표" /><main><div className="screen-intro"><p>색상은 원소의 분류를 나타냅니다.</p><span>118개 원소</span></div><PeriodicTable onSelect={onSelect} /><div className="tip"><b>학습 팁</b><p>같은 족의 원소는 비슷한 성질을 가져요. 세로로 묶어서 외워보세요.</p></div></main></>;
}

const quizItems = [
  { question: '다음 원소의 기호는?', target: '수소', answer: 'H', choices: ['H', 'He', 'Li', 'Be'], elementNumber: 1 },
  { question: '원자번호가 8번인 원소는?', target: '원자번호 8', answer: '산소', choices: ['탄소', '질소', '산소', '플루오린'], elementNumber: 8 },
  { question: '다음 중 비활성 기체는?', target: '비활성 기체', answer: 'Ne', choices: ['N', 'Na', 'Ne', 'Ni'], elementNumber: 10 },
];

function Quiz({ onWrong, onComplete, onReview }: { onWrong: (element: ElementData) => void; onComplete: () => void; onReview: () => void }) {
  const [step, setStep] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [score, setScore] = useState(0);
  const item = quizItems[step];
  const isCorrect = selected === item.answer;
  const restart = () => { setStep(0); setSelected(null); setDone(false); setScore(0); };
  if (done) return <QuizResult score={score} total={quizItems.length} onRestart={restart} onReview={onReview} />;
  const choose = (choice: string) => {
    if (selected) return;
    setSelected(choice);
    if (choice === item.answer) setScore((value) => value + 1);
    else onWrong(elements[item.elementNumber - 1]);
  };
  const next = () => {
    if (!selected) return;
    if (step === quizItems.length - 1) { setDone(true); onComplete(); }
    else { setStep(step + 1); setSelected(null); }
  };
  return (
    <><Header eyebrow="원소 퀴즈" /><main className="quiz-main">
      <div className="quiz-progress"><span>{step + 1} / {quizItems.length}</span><div><i style={{ width: `${((step + (selected ? 1 : 0)) / quizItems.length) * 100}%` }} /></div></div>
      <section className="question" key={step}>
        <p>{item.question}</p><h2>{item.target}</h2>
        <div className="answers">{item.choices.map((choice, i) => {
          const state = selected && choice === item.answer ? 'answer-correct' : selected === choice ? 'answer-wrong' : selected ? 'answer-muted' : '';
          return <button disabled={!!selected} onClick={() => choose(choice)} className={state} key={choice}><span>{i + 1}</span>{choice}<i>{state === 'answer-correct' ? '✓' : state === 'answer-wrong' ? '×' : ''}</i></button>;
        })}</div>
      </section>
      <div className={`answer-feedback ${selected ? 'visible' : ''} ${isCorrect ? 'success' : 'error'}`} aria-live="polite"><strong>{isCorrect ? '정답!' : '아쉬워요'}</strong><span>{isCorrect ? '좋아요, 정확히 기억했어요.' : `정답은 ${item.answer}입니다.`}</span></div>
      <button className={`primary-button next-question ${selected ? 'visible' : ''}`} disabled={!selected} onClick={next}>{step === quizItems.length - 1 ? '결과 보기' : '다음 문제'}</button>
    </main></>
  );
}

function AnimatedNumber({ value }: { value: number }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      setShown(Math.min(value, Math.round(((now - start) / 420) * value)));
      if (now - start < 420) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>{shown}</>;
}

function QuizResult({ score, total, onRestart, onReview }: { score: number; total: number; onRestart: () => void; onReview: () => void }) {
  return <><Header eyebrow="퀴즈 결과" /><main className="result-main"><div className="result-mark"><span>학습 완료</span><strong><AnimatedNumber value={score} /><small> / {total}</small></strong><p>{score === total ? '완벽해요! 모든 원소를 정확히 기억했어요.' : '잘했어요! 틀린 원소만 한 번 더 복습해 보세요.'}</p></div><div className="xp-earned"><span>오늘의 학습</span><strong>+<AnimatedNumber value={score * 10} /> XP</strong></div><div className="result-rows"><div><span>맞힌 문제</span><strong className="correct">{score}</strong></div><div><span>틀린 문제</span><strong className="incorrect">{total - score}</strong></div></div><button className="primary-button" onClick={onRestart}>다시 풀기</button><button className="secondary-button" onClick={onReview}>오답 확인</button></main></>;
}

function WrongAnswers({ onSelect, wrong }: { onSelect: (e: ElementData) => void; wrong: ElementData[] }) {
  return <><Header eyebrow="오답 노트" /><main><div className="screen-intro"><p>헷갈린 원소를 다시 확인해 보세요.</p><span>{wrong.length}개</span></div><div className="wrong-list">{wrong.map((e) => <button key={e.symbol} onClick={() => onSelect(e)}><span className={`symbol-chip ${e.category}`}>{e.symbol}</span><span><strong>{e.name}</strong><small>{categoryLabel[e.category]}</small></span><b>원자번호 {e.number}</b><i>›</i></button>)}</div><div className="tip"><b>오답 복습</b><p>틀린 원소는 다음 퀴즈에 다시 출제돼요.</p></div></main></>;
}

function Stats() {
  const days = [32, 58, 40, 82, 65, 92, 72];
  return <><Header eyebrow="학습 통계" /><main><section className="stats-summary"><p>이번 주 학습</p><div><strong>24<small>개 원소</small></strong><span>지난주보다 6개 더 학습했어요</span></div></section><div className="stat-lines"><div><span>총 학습 원소</span><strong>48 <small>/ 118</small></strong></div><div><span>퀴즈 풀이 수</span><strong>12 <small>회</small></strong></div><div><span>평균 정답률</span><strong>82 <small>%</small></strong></div></div><section className="chart-section"><div className="section-line"><div><h2>최근 7일</h2><p>일별 학습한 문제 수</p></div><strong>46문제</strong></div><div className="bar-chart">{days.map((h, i) => <div key={i}><span style={{ height: `${h}%` }} className={i === 5 ? 'active' : ''} /><small>{['월','화','수','목','금','토','일'][i]}</small></div>)}</div></section><div className="recent"><h2>최근 학습</h2><div><span>오늘</span><p><b>2주기 원소 퀴즈</b><small>8 / 10 정답</small></p></div><div><span>어제</span><p><b>알칼리 금속 복습</b><small>5개 원소 학습</small></p></div></div></main></>;
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: () => void }) {
  return <button className={`toggle ${checked ? 'on' : ''}`} role="switch" aria-checked={checked} onClick={onChange}><span /></button>;
}

function Settings() {
  const [sound, setSound] = useState(true);
  const [motion, setMotion] = useState(true);
  const [reminder, setReminder] = useState(false);
  return <><Header eyebrow="설정" /><main className="settings-main">
    <section className="profile-panel"><div className="profile-atom"><span>8</span>O</div><div><small>LEVEL 4</small><h2>원소 탐험가</h2><p>다음 레벨까지 120 XP</p></div><b>280 XP</b></section>
    <div className="settings-group"><h2>학습 설정</h2><div className="settings-panel">
      <div className="setting-row"><span><strong>효과음</strong><small>정답과 완료 효과음을 재생해요</small></span><Toggle checked={sound} onChange={() => setSound(!sound)} /></div>
      <div className="setting-row"><span><strong>학습 모션</strong><small>정답과 화면 전환 애니메이션</small></span><Toggle checked={motion} onChange={() => setMotion(!motion)} /></div>
      <div className="setting-row"><span><strong>매일 학습 알림</strong><small>오후 7시에 학습을 알려드려요</small></span><Toggle checked={reminder} onChange={() => setReminder(!reminder)} /></div>
    </div></div>
    <div className="settings-group"><h2>퀴즈</h2><div className="settings-panel compact">
      <button className="setting-link"><span><strong>하루 학습 목표</strong><small>원소 10개</small></span><b>›</b></button>
      <button className="setting-link"><span><strong>퀴즈 난이도</strong><small>중학생 · 기본</small></span><b>›</b></button>
    </div></div>
    <div className="settings-group"><h2>앱 정보</h2><div className="settings-panel compact"><button className="setting-link"><span><strong>원소 암기</strong><small>버전 1.0.0</small></span><b>›</b></button></div></div>
  </main></>;
}

function DetailSheet({ element, onClose }: { element: ElementData; onClose: () => void }) {
  const isHydrogen = element.number === 1;
  return <div className="sheet-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}><section className="detail-sheet"><div className="sheet-handle" /><button className="close-button" onClick={onClose}><Icon name="close" /></button><div className="element-hero"><span className={`hero-symbol ${element.category}`}><small>{element.number}</small>{element.symbol}</span><div><p>{categoryLabel[element.category]}</p><h2>{element.name}</h2><span>{isHydrogen ? 'Hydrogen' : element.english}</span></div></div><div className="fact-grid"><div><span>원자량</span><strong>{isHydrogen ? '1.008' : (element.number * 2.11).toFixed(2)}</strong></div><div><span>분류</span><strong>{categoryLabel[element.category]}</strong></div><div><span>주기</span><strong>{element.period}주기</strong></div><div><span>족</span><strong>{element.group ? `${element.group}족` : '-'}</strong></div><div><span>상태</span><strong>{isHydrogen ? '기체' : '고체'}</strong></div><div><span>원자번호</span><strong>{element.number}</strong></div></div><div className="easy-note"><b>쉽게 이해하기</b><p>{isHydrogen ? '수소는 우주에서 가장 많은 원소예요. 물을 이루는 성분이며, 아주 가볍고 불이 잘 붙는 기체입니다.' : `${element.name}은(는) 원자번호 ${element.number}번 원소예요. ${categoryLabel[element.category]}에 속하며, 주변의 물질을 이해하는 데 중요한 원소입니다.`}</p></div><button className="primary-button learned">암기했어요</button></section></div>;
}

const navItems = [
  { id: 'home', label: '홈', icon: 'home' }, { id: 'table', label: '주기율표', icon: 'table' },
  { id: 'quiz', label: '퀴즈', icon: 'quiz' }, { id: 'wrong', label: '오답', icon: 'wrong' }, { id: 'stats', label: '통계', icon: 'stats' },
  { id: 'settings', label: '설정', icon: 'settings' },
];

export default function App() {
  const [tab, setTab] = useState('home');
  const [selected, setSelected] = useState<ElementData | null>(null);
  const [wrong, setWrong] = useState<ElementData[]>([elements[10], elements[13], elements[16], elements[25]]);
  const [todayComplete, setTodayComplete] = useState(false);
  const addWrong = (element: ElementData) => setWrong((current) => current.some((item) => item.number === element.number) ? current : [element, ...current]);
  const screens: Record<string, React.ReactNode> = {
    home: <Home learned={todayComplete ? 31 : 24} todayComplete={todayComplete} onNavigate={setTab} />, table: <TableScreen onSelect={setSelected} />,
    quiz: <Quiz onWrong={addWrong} onComplete={() => setTodayComplete(true)} onReview={() => setTab('wrong')} />,
    wrong: <WrongAnswers onSelect={setSelected} wrong={wrong} />, stats: <Stats />, settings: <Settings />,
  };
  return <div className="page-shell"><div className="mobile-app"><div className="screen-view" key={tab}>{screens[tab]}</div><nav className="bottom-nav">{navItems.map((item) => <button key={item.id} className={tab === item.id ? 'active' : ''} onClick={() => setTab(item.id)}><Icon name={item.icon} /><span>{item.label}</span></button>)}</nav>{selected && <DetailSheet element={selected} onClose={() => setSelected(null)} />}</div></div>;
}
