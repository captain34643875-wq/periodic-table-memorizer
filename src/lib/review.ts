/**
 * 스마트 복습(SRS) 순수 함수 모음.
 *
 * 규칙:
 * - 날짜는 모두 Asia/Seoul 기준 "YYYY-MM-DD" 문자열이다.
 * - 이 모듈은 현재 시각을 읽지 않는다. 호출하는 쪽이 todayKey를 넘긴다.
 * - 입력 객체를 고치지 않고 항상 새 객체를 돌려준다.
 */

export type ReviewResult = "correct" | "wrong";

export type ReviewCard = {
  /** 원자번호. ReviewMap 키와 같은 값이다. */
  elementNumber: number;
  /** 난이도 계수(EF). REVIEW_SCHEMA.minEase ~ maxEase 범위. */
  ease: number;
  /** 다음 복습까지의 간격(일). 1 ~ REVIEW_SCHEMA.maxIntervalDays. */
  intervalDays: number;
  /** 연속 정답 횟수. 오답이면 0으로 돌아간다. */
  streak: number;
  /** 오답 누적 횟수. */
  lapses: number;
  /** 다음 복습 예정일(YYYY-MM-DD). */
  dueDate: string;
  /** 마지막으로 답한 날짜(YYYY-MM-DD). */
  lastReviewedDate: string;
};

/** 원자번호(문자열) → 카드. */
export type ReviewMap = Record<string, ReviewCard>;

export const REVIEW_SCHEMA = {
  version: 1,
  initialEase: 2.5,
  minEase: 1.3,
  maxEase: 2.8,
  initialIntervalDays: 1,
  secondIntervalDays: 3,
  maxIntervalDays: 180,
  easeBonus: 0.05,
  easePenalty: 0.2,
} as const;

const DATE_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function round2(value: number) {
  return Math.round(value * 100) / 100;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function assertDateKey(value: string, name: string) {
  const match = DATE_KEY.exec(value);
  if (!match) throw new RangeError(`${name} must be a YYYY-MM-DD string: ${value}`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const time = Date.UTC(year, month - 1, day);
  const date = new Date(time);
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    throw new RangeError(`${name} is not a real calendar date: ${value}`);
  }
}

/** 오늘 날짜 문자열에 일수를 더한 날짜 문자열을 돌려준다. */
export function addDays(dateKey: string, days: number): string {
  assertDateKey(dateKey, "dateKey");
  if (!isFiniteNumber(days)) throw new TypeError(`days must be a finite number: ${String(days)}`);
  const [year, month, day] = dateKey.split("-").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day) + Math.trunc(days) * DAY_MS);
  const result = shifted.toISOString().slice(0, 10);
  return result;
}

/** 정답/오답을 반영한 새 EF. 항상 minEase~maxEase 범위로 자른다. */
export function easeAfter(ease: number, result: ReviewResult): number {
  if (!isFiniteNumber(ease)) throw new TypeError(`ease must be a finite number: ${String(ease)}`);
  const base = clamp(ease, REVIEW_SCHEMA.minEase, REVIEW_SCHEMA.maxEase);
  const next = result === "correct" ? base + REVIEW_SCHEMA.easeBonus : base - REVIEW_SCHEMA.easePenalty;
  return round2(clamp(next, REVIEW_SCHEMA.minEase, REVIEW_SCHEMA.maxEase));
}

/**
 * 정답/오답을 반영한 새 간격(일).
 * - 오답이면 initialIntervalDays로 초기화한다.
 * - 첫 정답 1일, 두 번째 정답 3일, 그 뒤에는 간격 × EF.
 * - 항상 maxIntervalDays 이하다.
 */
export function intervalAfter(intervalDays: number, streak: number, ease: number, result: ReviewResult): number {
  if (!isFiniteNumber(intervalDays)) throw new TypeError(`intervalDays must be a finite number: ${String(intervalDays)}`);
  if (!isFiniteNumber(streak)) throw new TypeError(`streak must be a finite number: ${String(streak)}`);
  if (!isFiniteNumber(ease)) throw new TypeError(`ease must be a finite number: ${String(ease)}`);

  if (result === "wrong") return REVIEW_SCHEMA.initialIntervalDays;

  const nextStreak = Math.max(0, Math.trunc(streak)) + 1;
  if (nextStreak <= 1) return REVIEW_SCHEMA.initialIntervalDays;
  if (nextStreak === 2) return REVIEW_SCHEMA.secondIntervalDays;

  const base = Math.max(1, Math.trunc(intervalDays));
  const factor = clamp(ease, REVIEW_SCHEMA.minEase, REVIEW_SCHEMA.maxEase);
  return clamp(Math.round(base * factor), REVIEW_SCHEMA.initialIntervalDays, REVIEW_SCHEMA.maxIntervalDays);
}

/** 이 카드가 todayKey에 복습할 때인지 알려준다. */
export function isDue(card: ReviewCard, todayKey: string): boolean {
  assertDateKey(todayKey, "todayKey");
  assertDateKey(card.dueDate, "card.dueDate");
  return card.dueDate <= todayKey;
}

/** 처음 만든 복습 카드. todayKey 당일 복습 대상이 된다. */
export function newReviewCard(elementNumber: number, todayKey: string): ReviewCard {
  assertDateKey(todayKey, "todayKey");
  if (!Number.isInteger(elementNumber) || elementNumber <= 0) {
    throw new TypeError(`elementNumber must be a positive integer: ${String(elementNumber)}`);
  }
  return {
    elementNumber,
    ease: REVIEW_SCHEMA.initialEase,
    intervalDays: REVIEW_SCHEMA.initialIntervalDays,
    streak: 0,
    lapses: 0,
    dueDate: todayKey,
    lastReviewedDate: todayKey,
  };
}

/** 복습 맵에서 한 원소의 카드만 갱신한 새 맵을 돌려준다. 카드가 없으면 첫 답변으로 만든다. */
export function applyAnswer(
  review: ReviewMap,
  elementNumber: number,
  result: ReviewResult,
  todayKey: string,
): ReviewMap {
  const key = String(elementNumber);
  const card = review[key] ?? newReviewCard(elementNumber, todayKey);
  return { ...review, [key]: reviewElement(card, result, todayKey) };
}

/** 수동 학습 완료: 카드가 없을 때만 만들고 첫 복습은 내일로 둔다. 카드가 있으면 그대로 둔다. */
export function ensureReviewCard(review: ReviewMap, elementNumber: number, todayKey: string): ReviewMap {
  const key = String(elementNumber);
  if (review[key]) return review;
  const intervalDays = REVIEW_SCHEMA.initialIntervalDays;
  return {
    ...review,
    [key]: { ...newReviewCard(elementNumber, todayKey), streak: 0, intervalDays, dueDate: addDays(todayKey, intervalDays) },
  };
}

/** 학습 완료 취소: 그 원소 카드만 지운다. 다른 카드는 그대로 둔다. */
export function removeReviewCard(review: ReviewMap, elementNumber: number): ReviewMap {
  const key = String(elementNumber);
  if (!review[key]) return review;
  const { [key]: _removed, ...rest } = review;
  return rest;
}

/** 답을 한 결과를 반영한 새 카드를 돌려준다. 입력 카드는 바꾸지 않는다. */
export function reviewElement(
  card: ReviewCard,
  result: ReviewResult,
  todayKey: string,
): ReviewCard {
  assertDateKey(todayKey, "todayKey");
  if (result !== "correct" && result !== "wrong") {
    throw new TypeError(`result must be "correct" or "wrong": ${String(result)}`);
  }
  if (!Number.isInteger(card.elementNumber) || card.elementNumber <= 0) {
    throw new TypeError(`card.elementNumber must be a positive integer: ${String(card.elementNumber)}`);
  }
  if (!isFiniteNumber(card.intervalDays) || card.intervalDays < 0) {
    throw new TypeError(`card.intervalDays must be a non-negative number: ${String(card.intervalDays)}`);
  }
  if (!isFiniteNumber(card.streak) || card.streak < 0) {
    throw new TypeError(`card.streak must be a non-negative number: ${String(card.streak)}`);
  }
  if (!isFiniteNumber(card.lapses) || card.lapses < 0) {
    throw new TypeError(`card.lapses must be a non-negative number: ${String(card.lapses)}`);
  }

  const correct = result === "correct";
  const ease = easeAfter(card.ease, result);
  const intervalDays = intervalAfter(card.intervalDays, card.streak, card.ease, result);

  return {
    elementNumber: card.elementNumber,
    ease,
    intervalDays,
    streak: correct ? Math.max(0, Math.trunc(card.streak)) + 1 : 0,
    lapses: correct ? Math.max(0, Math.trunc(card.lapses)) : Math.max(0, Math.trunc(card.lapses)) + 1,
    dueDate: addDays(todayKey, intervalDays),
    lastReviewedDate: todayKey,
  };
}
