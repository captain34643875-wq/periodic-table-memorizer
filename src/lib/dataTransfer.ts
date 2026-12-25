export type StudyBackupSummary = { learned: number; sessions: number; quizAttempts: number; xp: number };
export type StudyBackup = { data: Record<string, unknown>; summary: StudyBackupSummary };

const KNOWN_KEYS = ["learned", "wrong", "quizAttempts", "correctAnswers", "totalAnswers", "sessions", "studyDays", "settings", "mastery", "xp", "achievements", "review"];
const ARRAY_KEYS = ["learned", "wrong", "sessions", "studyDays", "achievements"];
const OBJECT_KEYS = ["mastery", "review"];

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

/**
 * 내보낸 학습 데이터(JSON 파일 내용)를 검사하고 요약을 만든다.
 * 형식이 다르면 null을 돌려준다.
 */
export function readStudyBackup(data: unknown): StudyBackup | null {
  if (!isObject(data)) return null;
  if (!KNOWN_KEYS.some((key) => key in data)) return null;
  for (const key of ARRAY_KEYS) if (data[key] !== undefined && !Array.isArray(data[key])) return null;
  for (const key of OBJECT_KEYS) if (data[key] !== undefined && !isObject(data[key])) return null;
  if (data.settings !== undefined && !isObject(data.settings)) return null;
  const count = (key: string) => (Array.isArray(data[key]) ? (data[key] as unknown[]).length : 0);
  const number = (key: string) => (typeof data[key] === "number" && Number.isFinite(data[key]) ? (data[key] as number) : 0);
  return {
    data,
    summary: { learned: count("learned"), sessions: count("sessions"), quizAttempts: number("quizAttempts"), xp: number("xp") },
  };
}

/** JSON 글자를 읽어 학습 데이터인지 확인한다. */
export function parseStudyBackupText(text: string): StudyBackup | null {
  try {
    return readStudyBackup(JSON.parse(text));
  } catch {
    return null;
  }
}
