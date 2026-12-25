type LegacyNotice = "" | "corrupt" | "future-schema" | "guest-exists" | "write-failed";

type LegacyDataPromptProps = {
  language: "ko" | "en";
  canAdopt: boolean;
  notice?: LegacyNotice;
  onAdopt: () => void;
  onKeep: () => void;
  onDelete: () => void;
};

const notices: Record<Exclude<LegacyNotice, "">, { ko: string; en: string }> = {
  corrupt: {
    ko: "보관한 기록을 읽을 수 없어 게스트로 가져올 수 없어요. 보관하거나 사본을 삭제할 수 있어요.",
    en: "The saved data cannot be read, so it cannot be used as guest data. You can keep it or delete the copy.",
  },
  "future-schema": {
    ko: "더 새로운 버전의 기록이라 게스트로 가져올 수 없어요. 보관하거나 사본을 삭제할 수 있어요.",
    en: "This data is from a newer version, so it cannot be used as guest data. You can keep it or delete the copy.",
  },
  "guest-exists": {
    ko: "이 기기에 이미 게스트 학습 기록이 있어 기존 기록을 가져오지 않았어요.",
    en: "This device already has guest study data, so the earlier data was not copied.",
  },
  "write-failed": {
    ko: "저장 공간에 기록하지 못해 기존 기록을 가져오지 못했어요.",
    en: "The data could not be saved on this device, so the earlier data was not copied.",
  },
};

export function LegacyDataPrompt({ language, canAdopt, notice, onAdopt, onKeep, onDelete }: LegacyDataPromptProps) {
  const en = language === "en";
  const message = notice ? notices[notice][en ? "en" : "ko"] : "";
  return (
    <div className="sheet-backdrop nudge-backdrop" role="dialog" aria-modal="true" aria-labelledby="legacy-prompt-title">
      <div className="nudge-card">
        <span className="nudge-eyebrow">{en ? "PREVIOUS DATA FOUND" : "이전 학습 기록"}</span>
        <h2 id="legacy-prompt-title">{en ? "This browser has study data from an earlier version." : "이 브라우저에 예전 버전의 학습 기록이 있어요."}</h2>
        <p>{en ? "Its owner is unknown, so it was saved separately without merging. Choose what to do with it." : "누구의 기록인지 확인할 수 없어 따로 보관만 했어요. 이 기록을 어떻게 할지 골라 주세요."}</p>
        {message && <p role="status">{message}</p>}
        <div className="nudge-actions">
          <button type="button" className="primary-button" onClick={onAdopt} disabled={!canAdopt}>{en ? "Use as guest on this device" : "게스트로 계속 사용"}</button>
          <button type="button" className="secondary-button" onClick={onKeep}>{en ? "Keep it for now" : "보관하기"}</button>
          <button type="button" className="secondary-button" onClick={onDelete}>{en ? "Delete the copy" : "사본 삭제"}</button>
        </div>
      </div>
    </div>
  );
}
