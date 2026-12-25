import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";

export type ObLanguage = "ko" | "en";

type Rect = { top: number; left: number; width: number; height: number };
type Side = "top" | "bottom";

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

/* Icons: line icons only, no emoji. ---------------------------------------- */
export function ObIcon({ name, className }: { name: string; className?: string }) {
  const paths: Record<string, ReactNode> = {
    compass: <><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></>,
    check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
    circleCheck: <><circle cx="12" cy="12" r="9" /><path d="m8 12.3 2.8 2.8 5.4-5.6" /></>,
    spark: <><path d="M12 4.2 13.5 9l4.8 1.8-4.8 1.8L12 17.4l-1.5-4.8-4.8-1.8L10.5 9z" /><path d="M18.5 3.5v3M17 5h3M5 17.5v3M3.5 19h3" /></>,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    left: <path d="m14.5 5-7 7 7 7" />,
    right: <path d="m9.5 5 7 7-7 7" />,
    info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5.5M12 7.6h.01" /></>,
    bulb: <><path d="M12 3.5a5.6 5.6 0 0 0-3.3 10.1c.6.5 1 1.2 1 2v.4h4.6v-.4c0-.8.4-1.5 1-2A5.6 5.6 0 0 0 12 3.5Z" /><path d="M9.8 19h4.4" /></>,
    table: <><rect x="3.5" y="3.5" width="17" height="17" rx="2" /><path d="M3.5 9.5h17M9.5 3.5v17M15 3.5v17M3.5 15.5h17" /></>,
    cards: <><rect x="4" y="6.5" width="12" height="14.5" rx="2" /><path d="M8 3.5h9.5a2 2 0 0 1 2 2V17" /></>,
    target: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><path d="M12 12h.01" /></>,
    quiz: <><circle cx="12" cy="12" r="9" /><path d="M9.6 9.4a2.5 2.5 0 1 1 3 2.4c-.7.2-.8.8-.8 1.3M12 16.4h.01" /></>,
    more: <><circle cx="5" cy="12" r="1.4" /><circle cx="12" cy="12" r="1.4" /><circle cx="19" cy="12" r="1.4" /></>,
    search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 4 4" /></>,
    flag: <><path d="M6 21V4M6 4.5h11l-2.2 4 2.2 4H6" /></>,
    chevron: <path d="m6 9.5 6 6 6-6" />,
    arrow: <path d="M4.5 12h15m-5.5-5.5L19.5 12 14 17.5" />,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4.5 20c.8-3.6 3.8-5.5 7.5-5.5s6.7 1.9 7.5 5.5" /></>,
    bell: <><path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 2h-15z" /><path d="M10 20.5a2.2 2.2 0 0 0 4 0" /></>,
  };
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] ?? paths.info}</svg>;
}

/* Measures a target element on the page, including during scroll/resize. ---- */
function useTargetRect(selector: string | undefined, active: boolean) {
  const [rect, setRect] = useState<Rect | null>(null);
  useLayoutEffect(() => {
    if (!active || !selector) {
      setRect(null);
      return;
    }
    const measure = () => {
      const el = document.querySelector(selector);
      if (!el) {
        setRect(null);
        return;
      }
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) {
        setRect(null);
        return;
      }
      setRect((prev) => (prev && prev.top === r.top && prev.left === r.left && prev.width === r.width && prev.height === r.height ? prev : { top: r.top, left: r.left, width: r.width, height: r.height }));
    };
    measure();
    const timer = window.setInterval(measure, 250);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [selector, active]);
  return rect;
}

/* Picks a spot for a floating card near the target, or the screen center. --- */
function place(target: Rect | null, cardWidth: number, cardHeight: number, prefer: "auto" | Side = "auto") {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (!target) {
    return { top: Math.max(16, (vh - cardHeight) / 2), left: Math.max(12, (vw - cardWidth) / 2), side: "center" as const };
  }
  const gap = 14;
  const below = target.top + target.height + gap;
  const above = target.top - gap - cardHeight;
  const canBelow = below + cardHeight <= vh - 12;
  const canAbove = above >= 12;
  let side: Side | "center";
  if (prefer === "bottom" && canBelow) side = "bottom";
  else if (prefer === "top" && canAbove) side = "top";
  else if (canBelow) side = "bottom";
  else if (canAbove) side = "top";
  else side = below > above ? "bottom" : "top";
  let top = side === "bottom" ? below : above;
  top = clamp(top, 12, Math.max(12, vh - cardHeight - 12));
  const left = clamp(target.left + target.width / 2 - cardWidth / 2, 12, Math.max(12, vw - cardWidth - 12));
  return { top, left, side };
}

/* 1. Spotlight tour --------------------------------------------------------- */
export type TourStep = { id: string; selector?: string; icon: string; title: string; body: string; prefer?: Side };

export function SpotlightTour({ open, steps, language, onClose }: { open: boolean; steps: TourStep[]; language: ObLanguage; onClose: () => void }) {
  const en = language === "en";
  const [index, setIndex] = useState(0);
  const cardRef = useRef<HTMLDivElement>(null);
  const [cardHeight, setCardHeight] = useState(200);
  const step = steps[index];
  const rect = useTargetRect(open ? step?.selector : undefined, open);

  useEffect(() => {
    if (open) setIndex(0);
  }, [open]);

  // Bring the highlighted target into view when the step changes.
  useEffect(() => {
    if (!open || !step?.selector) return;
    document.querySelector(step.selector)?.scrollIntoView({ block: "center", inline: "nearest", behavior: "smooth" });
  }, [open, index, step?.selector]);

  useLayoutEffect(() => {
    const height = cardRef.current?.offsetHeight ?? 0;
    if (height > 0) setCardHeight((prev) => (prev === height ? prev : height));
  });

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      else if (event.key === "ArrowRight") setIndex((value) => Math.min(steps.length - 1, value + 1));
      else if (event.key === "ArrowLeft") setIndex((value) => Math.max(0, value - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, steps.length, onClose]);

  // Lock page scroll while the tour is open so the overlay stays in place.
  useEffect(() => {
    if (!open) return;
    const html = document.documentElement;
    const body = document.body;
    const prevHtml = html.style.overflow;
    const prevBody = body.style.overflow;
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    return () => {
      html.style.overflow = prevHtml;
      body.style.overflow = prevBody;
    };
  }, [open]);

  if (!open || !step) return null;
  const vw = window.innerWidth;
  const cardWidth = Math.min(340, vw - 32);
  const pos = place(rect, cardWidth, cardHeight, step.prefer ?? "auto");
  const pad = 6;
  const last = index === steps.length - 1;

  return (
    <>
      <div className="ob-tour-shield" aria-hidden="true" />
      {rect ? (
        <>
          <div className="ob-dim" style={{ top: 0, left: 0, right: 0, height: Math.max(0, rect.top - pad) }} />
          <div className="ob-dim" style={{ top: rect.top + rect.height + pad, left: 0, right: 0, bottom: 0 }} />
          <div className="ob-dim" style={{ top: rect.top - pad, left: 0, width: Math.max(0, rect.left - pad), height: rect.height + pad * 2 }} />
          <div className="ob-dim" style={{ top: rect.top - pad, left: rect.left + rect.width + pad, right: 0, height: rect.height + pad * 2 }} />
          <div className="ob-spot-ring" style={{ top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }} />
        </>
      ) : (
        <div className="ob-dim" style={{ inset: 0 }} />
      )}
      <div ref={cardRef} className="ob-tour-card" role="dialog" aria-modal="true" aria-label={step.title} style={{ top: pos.top, left: pos.left, width: cardWidth }}>
        <div className="ob-tour-head">
          <span className="ob-badge"><ObIcon name={step.icon} /></span>
          <span className="ob-step-count">{index + 1} / {steps.length}</span>
          <button type="button" className="ob-icon-btn" onClick={onClose} aria-label={en ? "Close tour" : "투어 닫기"}><ObIcon name="close" /></button>
        </div>
        <h2 className="ob-tour-title">{step.title}</h2>
        <p className="ob-tour-body">{step.body}</p>
        <div className="ob-tour-foot">
          <button type="button" className="ob-link" onClick={onClose}>{en ? "Skip" : "건너뛰기"}</button>
          <div className="ob-dots" aria-hidden="true">{steps.map((item, i) => <i key={item.id} className={i === index ? "on" : ""} />)}</div>
          <div className="ob-tour-nav">
            {index > 0 && <button type="button" className="ob-icon-btn bordered" onClick={() => setIndex((value) => value - 1)} aria-label={en ? "Previous step" : "이전 단계"}><ObIcon name="left" /></button>}
            <button type="button" className="ob-pill primary" onClick={() => (last ? onClose() : setIndex((value) => value + 1))}>
              {last ? (en ? "Start" : "시작하기") : (en ? "Next" : "다음")}
              <ObIcon name={last ? "check" : "right"} />
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

/* 2. Coachmark: one anchored bubble that points at a target ---------------- */
export function Coachmark({ id, target, icon, title, body, language, onDismiss }: { id: string; target: string; icon: string; title: string; body: string; language: ObLanguage; onDismiss: (id: string) => void }) {
  const en = language === "en";
  const rect = useTargetRect(target, true);
  const cardRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 268, height: 132 });

  useLayoutEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const width = el.offsetWidth;
    const height = el.offsetHeight;
    setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
  });

  if (!rect) return null;
  const vw = window.innerWidth;
  if (rect.top + rect.height < 0 || rect.top > window.innerHeight) return null;
  const width = Math.min(280, vw - 24);
  const pos = place(rect, width, size.height, "auto");
  if (pos.side === "center") return null;
  const arrowLeft = clamp(rect.left + rect.width / 2 - pos.left, 24, width - 24);

  return (
    <div ref={cardRef} className={`ob-coach ${pos.side === "bottom" ? "below" : "above"}`} role="dialog" aria-label={title} style={{ top: pos.top, left: pos.left, width }}>
      <span className="ob-coach-arrow" style={{ left: arrowLeft - 6 }} aria-hidden="true" />
      <div className="ob-coach-head">
        <span className="ob-badge small"><ObIcon name={icon} /></span>
        <strong>{title}</strong>
        <button type="button" className="ob-icon-btn" onClick={() => onDismiss(id)} aria-label={en ? "Dismiss tip" : "안내 닫기"}><ObIcon name="close" /></button>
      </div>
      <p>{body}</p>
      <button type="button" className="ob-pill" onClick={() => onDismiss(id)}>{en ? "Got it" : "알겠어요"}</button>
    </div>
  );
}

/* 3. Hotspot: pulsing dot on a target; tap to open its explanation ---------- */
export function Hotspot({ id, target, icon, title, body, language, onDismiss, align = "end" }: { id: string; target: string; icon: string; title: string; body: string; language: ObLanguage; onDismiss: (id: string) => void; align?: "start" | "end" }) {
  const en = language === "en";
  const [open, setOpen] = useState(false);
  const rect = useTargetRect(target, true);
  const cardRef = useRef<HTMLDivElement>(null);
  const [cardHeight, setCardHeight] = useState(150);

  useLayoutEffect(() => {
    const height = cardRef.current?.offsetHeight ?? 0;
    if (height > 0) setCardHeight((prev) => (prev === height ? prev : height));
  });

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!rect) return null;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (rect.top + rect.height < 0 || rect.top > vh) return null;
  const dotTop = clamp(rect.top - 8, 8, vh - 36);
  // Put the dot on the free side of the target so it never covers a button inside it.
  const dotLeft = align === "start" ? clamp(rect.left - 14, 8, vw - 36) : clamp(rect.left + rect.width - 14, 8, vw - 36);
  const cardWidth = Math.min(272, vw - 24);
  const pos = place(rect, cardWidth, cardHeight, "auto");
  const dismiss = () => { setOpen(false); onDismiss(id); };

  return (
    <>
      <button type="button" className={`ob-hotspot ${open ? "open" : ""}`} style={{ top: dotTop, left: dotLeft }} onClick={() => setOpen((value) => !value)} aria-label={title} aria-expanded={open}>
        <ObIcon name={icon} />
      </button>
      {open && (
        <>
          <div className="ob-hotspot-backdrop" onClick={() => setOpen(false)} />
          <div ref={cardRef} className="ob-hotspot-card" role="dialog" aria-label={title} style={{ top: pos.side === "center" ? pos.top : pos.top, left: pos.left, width: cardWidth }}>
            <div className="ob-coach-head">
              <span className="ob-badge small"><ObIcon name={icon} /></span>
              <strong>{title}</strong>
              <button type="button" className="ob-icon-btn" onClick={dismiss} aria-label={en ? "Dismiss tip" : "안내 닫기"}><ObIcon name="close" /></button>
            </div>
            <p>{body}</p>
            <button type="button" className="ob-pill" onClick={dismiss}>{en ? "Got it" : "확인"}</button>
          </div>
        </>
      )}
    </>
  );
}

/* 4. Tooltip: small info button with a short explanation -------------------- */
export function InfoTip({ text, label, align = "start" }: { text: string; label: string; align?: "start" | "end" }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; placement: "top" | "bottom"; arrow: number } | null>(null);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const bubbleRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    if (!open) { setPos(null); return; }
    const place = () => {
      const btn = btnRef.current;
      const bubble = bubbleRef.current;
      if (!btn || !bubble) return;
      const r = btn.getBoundingClientRect();
      const w = bubble.offsetWidth;
      const h = bubble.offsetHeight;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      let top = r.top - 8 - h;
      let placement: "top" | "bottom" = "top";
      if (top < 8) { top = Math.min(vh - h - 8, r.bottom + 8); placement = "bottom"; }
      const left = Math.min(Math.max(r.left + r.width / 2 - w / 2, 12), Math.max(12, vw - w - 12));
      const arrow = Math.round(Math.min(Math.max(r.left + r.width / 2 - left, 16), Math.max(16, w - 16)));
      setPos((prev) => (prev && prev.top === top && prev.left === left && prev.placement === placement && prev.arrow === arrow ? prev : { top, left, placement, arrow }));
    };
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (wrapRef.current?.contains(target) || bubbleRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <span className={`ob-tip-wrap ${align === "end" ? "end" : ""}`} ref={wrapRef}>
      <button ref={btnRef} type="button" className={`ob-tip-btn ${open ? "open" : ""}`} aria-label={label} aria-expanded={open} onClick={(event) => { event.preventDefault(); event.stopPropagation(); setOpen((value) => !value); }}>
        <ObIcon name="info" />
      </button>
      {open && createPortal(<span ref={bubbleRef} className="ob-tip-bubble" role="tooltip" data-placement={pos?.placement ?? "top"} style={pos ? ({ top: pos.top, left: pos.left, "--tip-arrow": `${pos.arrow}px` } as CSSProperties) : { top: 0, left: -9999 }}>{text}</span>, document.body)}
    </span>
  );
}

/* 5. Onboarding checklist --------------------------------------------------- */
export type ChecklistTask = { id: string; title: string; hint: string; icon: string; done: boolean; onGo: () => void };

export function OnboardingChecklist({ language, tasks, collapsed, onToggle, onStartTour }: { language: ObLanguage; tasks: ChecklistTask[]; collapsed: boolean; onToggle: () => void; onStartTour: () => void }) {
  const en = language === "en";
  const done = tasks.filter((task) => task.done).length;
  const allDone = done === tasks.length;
  return (
    <section className={`ob-checklist ${collapsed ? "collapsed" : ""} ${allDone ? "complete" : ""}`} data-tour="home-checklist" aria-label={en ? "Getting started checklist" : "시작 가이드 체크리스트"}>
      <div className="ob-checklist-head">
        <span className="ob-badge"><ObIcon name={allDone ? "circleCheck" : "flag"} /></span>
        <div className="ob-checklist-title">
          <strong>{allDone ? (en ? "You are all set" : "기본 준비 완료") : (en ? "Getting started" : "시작 가이드")}</strong>
          <small>{allDone ? (en ? "Now learn at your own pace." : "이제 내 속도로 학습해 보세요.") : (en ? `${done} of ${tasks.length} done` : `${tasks.length}개 중 ${done}개 완료`)}</small>
        </div>
        <button type="button" className="ob-icon-btn bordered" onClick={onStartTour} aria-label={en ? "Replay the spotlight tour" : "스포트라이트 투어 다시 보기"}><ObIcon name="compass" /></button>
        <button type="button" className="ob-icon-btn bordered ob-collapse" onClick={onToggle} aria-expanded={!collapsed} aria-label={collapsed ? (en ? "Open checklist" : "체크리스트 펼치기") : (en ? "Collapse checklist" : "체크리스트 접기")}><ObIcon name="chevron" /></button>
      </div>
      <div className="ob-progress" role="progressbar" aria-valuemin={0} aria-valuemax={tasks.length} aria-valuenow={done}><i style={{ width: `${(done / tasks.length) * 100}%` }} /></div>
      {!collapsed && (
        <div className="ob-tasks">
          {tasks.map((task) => (
            <button type="button" key={task.id} className={`ob-task ${task.done ? "done" : ""}`} onClick={task.onGo}>
              <span className="ob-check" aria-hidden="true">{task.done && <ObIcon name="check" />}</span>
              <span className="ob-task-copy"><strong>{task.title}</strong><small>{task.hint}</small></span>
              <span className="ob-task-go" aria-hidden="true"><ObIcon name="arrow" /></span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

/* 6. Empty state guide -------------------------------------------------------- */
export function EmptyStateGuide({ icon, title, text, steps, actionLabel, onAction, language, children }: { icon: string; title: string; text: string; steps?: string[]; actionLabel?: string; onAction?: () => void; language: ObLanguage; children?: ReactNode }) {
  return (
    <div className="empty-state ob-empty">
      <span className="ob-empty-badge"><ObIcon name={icon} /></span>
      <h2>{title}</h2>
      <p>{text}</p>
      {steps && steps.length > 0 && (
        <ol className="ob-empty-steps">
          {steps.map((step, index) => <li key={step}><span aria-hidden="true">{index + 1}</span><p>{step}</p></li>)}
        </ol>
      )}
      {children}
      {actionLabel && onAction && <button type="button" className="primary-button" onClick={onAction}>{actionLabel}</button>}
    </div>
  );
}

/* 7. First success celebration ------------------------------------------------ */
export function FirstSuccessCelebration({ open, kind, language, onClose }: { open: boolean; kind: "learned" | "correct"; language: ObLanguage; onClose: () => void }) {
  const en = language === "en";
  const title = kind === "learned" ? (en ? "First element learned!" : "첫 원소를 외웠어요!") : (en ? "First correct answer!" : "첫 정답이에요!");
  const body = kind === "learned"
    ? (en ? "You marked your first element as learned. Keep going at your own pace." : "첫 원소를 학습 완료로 표시했어요. 이 흐름 그대로 천천히 이어가요.")
    : (en ? "You got your first answer right. Each try builds your memory." : "첫 문제를 맞혔어요. 한 문제씩 기억이 쌓이고 있어요.");

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape" || event.key === "Enter") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="ob-celebrate" role="dialog" aria-modal="true" aria-labelledby="ob-celebrate-title" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="ob-celebrate-card">
        <div className="ob-celebrate-badge" aria-hidden="true">
          <ObIcon name="check" className="ob-celebrate-check" />
          <ObIcon name="spark" className="ob-spark s1" />
          <ObIcon name="spark" className="ob-spark s2" />
          <ObIcon name="spark" className="ob-spark s3" />
        </div>
        <span className="ob-celebrate-kicker">{en ? "FIRST SUCCESS" : "첫 성공"}</span>
        <h2 id="ob-celebrate-title">{title}</h2>
        <p>{body}</p>
        <button type="button" className="primary-button" onClick={onClose}>{en ? "Keep going" : "계속하기"}</button>
      </div>
    </div>
  );
}

/* 9. Post-onboarding ask: sign-in and review notifications ---------------- */
export function PostOnboardingAsk({ language, startWith, onLogin, onClose }: { language: ObLanguage; startWith: "login" | "notify"; onLogin: () => void; onClose: () => void }) {
  const en = language === "en";
  const [step, setStep] = useState<"login" | "notify">(startWith);
  const [permission, setPermission] = useState<"idle" | "asking" | "granted" | "denied" | "unsupported">(() => {
    if (typeof Notification === "undefined") return "unsupported";
    if (Notification.permission === "granted") return "granted";
    if (Notification.permission === "denied") return "denied";
    return "idle";
  });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const askPermission = async () => {
    if (typeof Notification === "undefined") { setPermission("unsupported"); return; }
    if (Notification.permission === "granted") { setPermission("granted"); return; }
    if (Notification.permission === "denied") { setPermission("denied"); return; }
    setPermission("asking");
    try {
      const result = await Notification.requestPermission();
      setPermission(result === "granted" ? "granted" : "denied");
    } catch {
      setPermission("unsupported");
    }
  };

  return (
    <div className="ob-ask-backdrop" role="dialog" aria-modal="true" aria-labelledby="ob-ask-title" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="ob-ask-card" key={step}>
        <div className="ob-ask-head">
          <span className="ob-badge"><ObIcon name={step === "login" ? "user" : "bell"} /></span>
          <span className="ob-step-count">{step === "login" ? "1" : "2"} / 2</span>
          <button type="button" className="ob-icon-btn" onClick={onClose} aria-label={en ? "Close" : "닫기"}><ObIcon name="close" /></button>
        </div>
        {step === "login" ? (
          <>
            <span className="ob-ask-eyebrow">{en ? "BEFORE YOU START" : "시작하기 전에"}</span>
            <h2 id="ob-ask-title" className="ob-ask-title">{en ? "Sign in and keep your progress?" : "로그인하고 학습 기록을 이어갈까요?"}</h2>
            <p className="ob-ask-body">{en ? "With an account, your streak and weak elements stay the same on every device." : "로그인하면 연속 학습일과 오답 기록이 다른 기기에서도 그대로 이어져요."}</p>
            <div className="ob-ask-actions">
              <button type="button" className="ob-ask-primary" onClick={onLogin}>{en ? "Sign in or sign up" : "로그인 · 회원가입"}<ObIcon name="right" /></button>
              <button type="button" className="ob-ask-secondary" onClick={() => setStep("notify")}>{en ? "Continue without signing in" : "로그인 없이 계속하기"}</button>
            </div>
          </>
        ) : (
          <>
            <span className="ob-ask-eyebrow">{en ? "STUDY REMINDER" : "복습 알림"}</span>
            <h2 id="ob-ask-title" className="ob-ask-title">{en ? "Can we send you review reminders?" : "복습할 때 알림을 보내도 될까요?"}</h2>
            <p className="ob-ask-body">{en ? "We will tell you when elements are due for review. You can turn notifications off at any time in your browser settings." : "오늘 복습할 원소가 있을 때 알림으로 알려 드려요. 알림은 브라우저 설정에서 언제든 끌 수 있어요."}</p>
            {permission === "granted" && <p className="ob-ask-status" role="status">{en ? "Notifications are on." : "알림을 허용했어요."}</p>}
            {permission === "denied" && <p className="ob-ask-status" role="status">{en ? "Notifications are off. You can turn them on later in your browser settings." : "알림이 꺼져 있어요. 나중에 브라우저 설정에서 켤 수 있어요."}</p>}
            {permission === "unsupported" && <p className="ob-ask-status" role="status">{en ? "This browser cannot show notifications." : "이 브라우저에서는 알림을 보낼 수 없어요."}</p>}
            <div className="ob-ask-actions">
              {permission === "idle" || permission === "asking" ? (
                <>
                  <button type="button" className="ob-ask-primary" onClick={() => void askPermission()} disabled={permission === "asking"}>{permission === "asking" ? (en ? "Checking…" : "확인 중…") : (en ? "Turn on reminders" : "알림 받기")}<ObIcon name="bell" /></button>
                  <button type="button" className="ob-ask-secondary" onClick={onClose}>{en ? "Start without reminders" : "알림 없이 시작하기"}</button>
                </>
              ) : (
                <button type="button" className="ob-ask-primary" onClick={onClose}>{en ? "Start" : "시작하기"}<ObIcon name="check" /></button>
              )}
            </div>
          </>
        )}
        <div className="ob-ask-dots" aria-hidden="true"><i className={step === "login" ? "on" : ""} /><i className={step === "notify" ? "on" : ""} /></div>
      </section>
    </div>
  );
}

/* 8. Progressive disclosure: show a small preview card first, full content on tap */
export function RevealSection({ open, icon, title, text, actionLabel, onOpen, target, children }: { open: boolean; icon: string; title: string; text: string; actionLabel: string; onOpen: () => void; target?: string; children: ReactNode }) {
  if (open) return <>{children}</>;
  return (
    <button type="button" className="ob-reveal" onClick={onOpen} data-tour={target} aria-expanded={false}>
      <span className="ob-badge"><ObIcon name={icon} /></span>
      <span className="ob-reveal-copy"><strong>{title}</strong><small>{text}</small></span>
      <span className="ob-reveal-action">{actionLabel}<ObIcon name="chevron" /></span>
    </button>
  );
}
