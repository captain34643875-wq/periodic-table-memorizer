/**
 * 복습 퀴즈 전용 하루 기록 순수 함수 모음.
 *
 * 규칙:
 * - 날짜는 모두 "YYYY-MM-DD" 문자열이다. 현재 시각은 읽지 않고 호출하는 쪽이 todayKey를 넘긴다.
 * - 입력 객체와 배열을 고치지 않고 항상 새 객체를 돌려준다.
 * - 잘못된 입력은 예외를 던지지 않고 기존 기록을 안전하게 보존한다.
 * - ReviewCard는 건드리지 않는다. 이 파일은 review 데이터와 분리되어 있다.
 */

/** 하루 복습 기록. answered는 오늘 답한 원소, targets는 오늘 확정한 목표 원소다. */
export type ReviewDayLog = {
  date: string;
  answered: number[];
  targets: number[];
};

/** 원소는 1번부터 118번까지 있다. */
const MAX_ELEMENT_NUMBER = 118;
const DATE_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;

function isDateKey(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = DATE_KEY.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function isElementNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= MAX_ELEMENT_NUMBER;
}

/** 1~118 원소만 남기고 중복을 지운다. 입력 순서는 유지한다. */
function validNumbers(values: unknown): number[] {
  if (!Array.isArray(values)) return [];
  const result: number[] = [];
  for (const value of values) {
    if (isElementNumber(value) && !result.includes(value)) result.push(value);
  }
  return result;
}

function emptyLog(): ReviewDayLog {
  return { date: "", answered: [], targets: [] };
}

/** 저장된 값이 부분적으로 망가져도 읽을 수 있는 기록으로 맞춘다. */
function normalize(log: unknown): ReviewDayLog {
  if (typeof log !== "object" || log === null || Array.isArray(log)) return emptyLog();
  const raw = log as Record<string, unknown>;
  return {
    date: isDateKey(raw.date) ? raw.date : "",
    answered: validNumbers(raw.answered),
    targets: validNumbers(raw.targets),
  };
}

/**
 * 저장된 reviewDay를 읽을 수 있는 기록으로 맞춘다.
 *
 * 정책:
 * - 날짜가 형식에 맞지 않으면 date를 ""로 둔다.
 * - targets와 answered는 1~118 정수만 남기고 중복을 지운다. 입력 순서는 유지한다.
 * - answered에만 있고 targets에 없는 원소는 지우지 않는다. 답변이 목표 확정보다
 *   먼저 기록될 수 있기 때문이다. 진행률은 targets 기준이라 이런 값은 계산에 쓰이지 않는다.
 * - 이 함수는 값만 읽는다. 미래 schema 데이터를 다룰지는 호출하는 쪽이 정한다.
 */
export function normalizeReviewDay(log: unknown): ReviewDayLog {
  return normalize(log);
}

function sameDay(log: ReviewDayLog, todayKey: string): boolean {
  return log.date !== "" && log.date === todayKey;
}

function clone(log: ReviewDayLog): ReviewDayLog {
  return { date: log.date, answered: [...log.answered], targets: [...log.targets] };
}

/**
 * 오늘 복습 기록에 원자번호를 더한다.
 * - 같은 원소를 여러 번 답해도 answered에는 한 번만 들어간다.
 * - 날짜가 다르면 그날의 새 기록을 시작한다. 이때 지난 targets는 가져오지 않는다.
 * - 잘못된 원자번호나 날짜는 기존 기록을 그대로 둔다.
 */
export function recordReviewAnswer(
  log: ReviewDayLog | null | undefined,
  elementNumber: number,
  todayKey: string,
): ReviewDayLog {
  const current = normalize(log);
  if (!isDateKey(todayKey) || !isElementNumber(elementNumber)) return current;
  if (!sameDay(current, todayKey)) return { date: todayKey, answered: [elementNumber], targets: [] };
  if (current.answered.includes(elementNumber)) return current;
  return { date: todayKey, answered: [...current.answered, elementNumber], targets: [...current.targets] };
}

/**
 * 그날의 복습 목표를 정한다.
 * - 같은 날짜에 이미 목표가 있으면 덮어쓰지 않는다.
 * - 날짜가 다르면 새 목표를 세운다. 답변 기록은 같은 날짜일 때만 유지한다.
 * - 1~118 범위만 남기고 중복을 지운다. 입력 순서는 유지한다.
 */
export function setReviewTargets(
  log: ReviewDayLog | null | undefined,
  targetNumbers: number[],
  todayKey: string,
): ReviewDayLog {
  const current = normalize(log);
  if (!isDateKey(todayKey)) return current;
  const targets = validNumbers(targetNumbers);
  if (sameDay(current, todayKey)) {
    if (current.targets.length > 0) return clone(current);
    return { date: todayKey, answered: [...current.answered], targets };
  }
  return { date: todayKey, answered: [], targets };
}

/** 오늘이 아니거나 기록이 없으면 0. */
export function reviewAnsweredToday(log: ReviewDayLog | null | undefined, todayKey: string): number {
  const current = normalize(log);
  if (!isDateKey(todayKey) || !sameDay(current, todayKey)) return 0;
  return current.answered.length;
}

/** 오늘 답한 원소가 하나 이상인지 알려준다. */
export function wasReviewedToday(log: ReviewDayLog | null | undefined, todayKey: string): boolean {
  return reviewAnsweredToday(log, todayKey) > 0;
}
