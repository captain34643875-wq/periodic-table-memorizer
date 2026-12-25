import { useEffect, useRef, useState } from "react";
import { parseStudyBackupText, type StudyBackup, type StudyBackupSummary } from "../lib/dataTransfer";

function useCloseOnEscape(onClose: () => void) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
}

function downloadJson(json: string, fileName: string) {
  try {
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  } catch {
    /* 파일 저장이 막히면 화면의 복사 버튼으로 대신한다. */
  }
}

function summaryText(summary: StudyBackupSummary, en: boolean) {
  return en
    ? `${summary.learned} learned ${summary.learned === 1 ? "element" : "elements"} · ${summary.sessions} study ${summary.sessions === 1 ? "session" : "sessions"} · ${summary.xp} XP`
    : `학습 완료 ${summary.learned}개 · 학습 세션 ${summary.sessions}개 · ${summary.xp} XP`;
}

export function ExportSheet({ en, fileName, json, summary, onClose }: { en: boolean; fileName: string; json: string; summary: StudyBackupSummary; onClose: () => void }) {
  const textRef = useRef<HTMLTextAreaElement>(null);
  const sentRef = useRef(false);
  const [copyState, setCopyState] = useState<"idle" | "done" | "manual">("idle");
  useCloseOnEscape(onClose);
  // 시트를 열 때 한 번 파일 저장을 시도한다.
  useEffect(() => {
    if (sentRef.current) return;
    sentRef.current = true;
    downloadJson(json, fileName);
  }, [json, fileName]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(json);
      setCopyState("done");
      return;
    } catch {
      /* 클립보드 권한이 없으면 직접 선택해서 복사하게 한다. */
    }
    try {
      const area = textRef.current;
      if (!area) return;
      area.focus();
      area.select();
      area.setSelectionRange(0, json.length);
      const copied = typeof document.execCommand === "function" && document.execCommand("copy");
      setCopyState(copied ? "done" : "manual");
    } catch {
      setCopyState("manual");
    }
  };
  return (
    <div className="auth-legal-backdrop" role="dialog" aria-modal="true" aria-labelledby="export-sheet-title" onClick={onClose}>
      <section className="auth-legal-sheet data-sheet" onClick={(event) => event.stopPropagation()}>
        <header>
          <h2 id="export-sheet-title">{en ? "Export study data" : "학습 데이터 내보내기"}</h2>
          <button type="button" className="auth-legal-close" onClick={onClose} aria-label={en ? "Close" : "닫기"}>✕</button>
        </header>
        <p className="auth-legal-lead">{en ? "Study data exported." : "학습 데이터를 내보냈어요."}</p>
        <div className="data-sheet-summary">
          <strong>{fileName}</strong>
          <small>{summaryText(summary, en)}</small>
        </div>
        <p className="data-sheet-note">
          {en
            ? "If no file was saved, tap “Save as file” again, or copy the data below and keep it in a safe place."
            : "파일이 저장되지 않았다면 ‘파일로 저장’을 다시 누르거나, 아래 데이터를 복사해서 안전한 곳에 보관해 주세요."}
        </p>
        {copyState === "done" && <p className="settings-message success" role="status">{en ? "Copied to the clipboard." : "클립보드에 복사했어요."}</p>}
        {copyState === "manual" && <p className="settings-message" role="status">{en ? "Select the text below and copy it by hand." : "아래 글자를 직접 선택해서 복사해 주세요."}</p>}
        <textarea ref={textRef} className="data-sheet-text" readOnly value={json} rows={5} aria-label={en ? "Exported data" : "내보낸 데이터"} onFocus={(event) => event.currentTarget.select()} />
        <div className="data-sheet-actions">
          <button type="button" className="primary-button" onClick={() => downloadJson(json, fileName)}>{en ? "Save as file" : "파일로 저장"}</button>
          <button type="button" className="secondary-button" onClick={() => void copy()}>{copyState === "done" ? (en ? "Copied" : "복사됨") : (en ? "Copy data" : "데이터 복사")}</button>
        </div>
        <button type="button" className="auth-primary" onClick={onClose}>{en ? "Close" : "확인"}</button>
      </section>
    </div>
  );
}

/** In-app confirmation. window.confirm is blocked inside embedded previews, so we never use it. */
export function ConfirmSheet({ en, title, lead, confirmLabel, cancelLabel, onConfirm, onClose }: { en: boolean; title: string; lead: string; confirmLabel: string; cancelLabel: string; onConfirm: () => void; onClose: () => void }) {
  useCloseOnEscape(onClose);
  return (
    <div className="auth-legal-backdrop" role="dialog" aria-modal="true" aria-labelledby="confirm-sheet-title" onClick={onClose}>
      <section className="auth-legal-sheet data-sheet" onClick={(event) => event.stopPropagation()}>
        <header>
          <h2 id="confirm-sheet-title">{title}</h2>
          <button type="button" className="auth-legal-close" onClick={onClose} aria-label={en ? "Close" : "닫기"}>✕</button>
        </header>
        <p className="auth-legal-lead">{lead}</p>
        <div className="data-sheet-actions">
          <button type="button" className="primary-button" onClick={onConfirm}>{confirmLabel}</button>
          <button type="button" className="secondary-button" onClick={onClose}>{cancelLabel}</button>
        </div>
      </section>
    </div>
  );
}

export function ImportSheet({ en, onImport, onClose, onDone }: { en: boolean; onImport: (data: Record<string, unknown>) => boolean; onClose: () => void; onDone: () => void }) {
  const [backup, setBackup] = useState<StudyBackup | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  useCloseOnEscape(onClose);
  const problem = en ? "Could not read this file. Choose a JSON file exported from MEMORIUM." : "파일을 읽을 수 없어요. MEMORIUM에서 내보낸 JSON 파일을 선택해 주세요.";
  const readText = (raw: string) => {
    setError("");
    const parsed = parseStudyBackupText(raw);
    if (!parsed) {
      setError(problem);
      return;
    }
    setBackup(parsed);
  };
  const chooseFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      readText(await file.text());
    } catch {
      setError(problem);
    }
    event.target.value = "";
  };
  const apply = () => {
    if (!backup) return;
    if (onImport(backup.data)) onDone();
    else setError(problem);
  };
  return (
    <div className="auth-legal-backdrop" role="dialog" aria-modal="true" aria-labelledby="import-sheet-title" onClick={onClose}>
      <section className="auth-legal-sheet data-sheet" onClick={(event) => event.stopPropagation()}>
        <header>
          <h2 id="import-sheet-title">{en ? "Import study data" : "학습 데이터 불러오기"}</h2>
          <button type="button" className="auth-legal-close" onClick={onClose} aria-label={en ? "Close" : "닫기"}>✕</button>
        </header>
        {!backup ? (
          <>
            <p className="auth-legal-lead">
              {en ? "Choose a JSON file exported from MEMORIUM, or paste the file content below." : "MEMORIUM에서 내보낸 JSON 파일을 고르거나, 파일 내용을 아래에 붙여넣어 주세요."}
            </p>
            <label className="data-sheet-file">
              <input type="file" accept="application/json,.json" onChange={(event) => void chooseFile(event)} />
              <span>{en ? "Choose JSON file" : "JSON 파일 고르기"}</span>
            </label>
            <textarea
              className="data-sheet-text"
              rows={5}
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder={en ? "Paste the exported JSON here" : "내보낸 JSON 내용을 여기에 붙여넣으세요"}
              aria-label={en ? "Study data JSON" : "학습 데이터 JSON"}
            />
            {error && <p className="settings-message error" role="alert">{error}</p>}
            <div className="data-sheet-actions">
              <button type="button" className="primary-button" disabled={!text.trim()} onClick={() => readText(text)}>{en ? "Continue" : "불러오기"}</button>
              <button type="button" className="secondary-button" onClick={onClose}>{en ? "Cancel" : "취소"}</button>
            </div>
          </>
        ) : (
          <>
            <p className="auth-legal-lead">
              {en
                ? "Import this data? Your current record on this device will be overwritten. Display and language settings stay as they are."
                : "이 데이터를 불러올까요? 지금 기기의 학습 기록은 덮어써져요. 화면과 언어 설정은 그대로 유지돼요."}
            </p>
            <div className="data-sheet-summary">
              <strong>{en ? "Data to import" : "불러올 데이터"}</strong>
              <small>{summaryText(backup.summary, en)}</small>
              <small>{en ? `${backup.summary.quizAttempts} quizzes completed` : `퀴즈 ${backup.summary.quizAttempts}회 완료`}</small>
            </div>
            {error && <p className="settings-message error" role="alert">{error}</p>}
            <div className="data-sheet-actions">
              <button type="button" className="primary-button" onClick={apply}>{en ? "Overwrite and import" : "덮어쓰고 불러오기"}</button>
              <button type="button" className="secondary-button" onClick={() => { setError(""); setBackup(null); }}>{en ? "Choose another file" : "다른 파일 고르기"}</button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
