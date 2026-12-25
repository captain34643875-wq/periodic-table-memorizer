/**
 * 스마트 복습 데이터의 마이그레이션.
 *
 * - 저장된 review/reviewSchema를 읽어 안전한 ReviewMap으로 맞춘다.
 * - 신호(mastery, wrong, learned)가 있는 원소만 씨앗 카드로 만든다.
 * - 여러 번 실행해도 결과가 같다. 이미 있는 카드와 빈 맵은 그대로 둔다.
 * - 미래 스키마 데이터는 고치지 않고 protected로 알린다.
 */

// 파일 확장자를 붙인다. Node의 내장 테스트 러너가 이 모듈을 직접 읽기 때문이다.
import { REVIEW_SCHEMA, addDays, newReviewCard, type ReviewCard, type ReviewMap } from "./review.ts";

const DATE_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;
const MAX_ELEMENT = 118;

export type ReviewMigrationInput = {
  review?: unknown;
  reviewSchema?: unknown;
  mastery?: unknown;
  wrong?: unknown;
  learned?: unknown;
};

export type ReviewMigrationResult = {
  review: ReviewMap;
  reviewSchema: number;
  /** 저장된 reviewSchema가 지금 버전보다 높으면 true. 이때 review는 손대지 않는다. */
  protected: boolean;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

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

function elementNumberFromKey(key: string): number | null {
  if (!/^\d{1,3}$/.test(key)) return null;
  const number = Number(key);
  return Number.isInteger(number) && number >= 1 && number <= MAX_ELEMENT ? number : null;
}

function finiteOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/** 카드 하나를 검증하고, 고칠 수 있는 값은 안전한 값으로 바꾼다. */
function sanitizeCard(number: number, raw: unknown, todayKey: string): ReviewCard | null {
  if (!isRecord(raw)) return null;
  const intervalDays = Math.round(clamp(finiteOr(raw.intervalDays, 0), 0, REVIEW_SCHEMA.maxIntervalDays));
  return {
    elementNumber: number,
    ease: clamp(finiteOr(raw.ease, REVIEW_SCHEMA.initialEase), REVIEW_SCHEMA.minEase, REVIEW_SCHEMA.maxEase),
    intervalDays,
    streak: Math.max(0, Math.trunc(finiteOr(raw.streak, 0))),
    lapses: Math.max(0, Math.trunc(finiteOr(raw.lapses, 0))),
    dueDate: isDateKey(raw.dueDate) ? raw.dueDate : todayKey,
    lastReviewedDate: isDateKey(raw.lastReviewedDate) ? raw.lastReviewedDate : todayKey,
  };
}

function numbersOf(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  const numbers: number[] = [];
  for (const item of value) {
    const number = typeof item === "number" ? item : typeof item === "string" ? Number(item) : Number.NaN;
    if (Number.isInteger(number) && number >= 1 && number <= MAX_ELEMENT) numbers.push(number);
  }
  return numbers;
}

function masteryOf(value: unknown): Record<string, Record<string, unknown>> {
  if (!isRecord(value)) return {};
  const result: Record<string, Record<string, unknown>> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (elementNumberFromKey(key) !== null && isRecord(entry)) result[key] = entry;
  }
  return result;
}

/** 신호가 있는 원소의 첫 카드를 만든다. 신호가 없으면 null. */
function seedCard(
  number: number,
  mastery: Record<string, Record<string, unknown>>,
  wrong: Set<number>,
  todayKey: string,
): ReviewCard | null {
  const base = newReviewCard(number, todayKey);
  if (wrong.has(number)) return { ...base, lapses: 1 };

  const entry = mastery[String(number)];
  if (entry) {
    const correct = Math.max(0, Math.trunc(finiteOr(entry.correct, 0)));
    const streak = Math.min(correct, REVIEW_SCHEMA.maxIntervalDays);
    const intervalDays = streak >= 2 ? REVIEW_SCHEMA.secondIntervalDays : REVIEW_SCHEMA.initialIntervalDays;
    return { ...base, streak, intervalDays, dueDate: addDays(todayKey, intervalDays) };
  }

  return { ...base, streak: 1, intervalDays: REVIEW_SCHEMA.initialIntervalDays, dueDate: addDays(todayKey, REVIEW_SCHEMA.initialIntervalDays) };
}

export function migrateReview(input: ReviewMigrationInput, todayKey: string): ReviewMigrationResult {
  const current = REVIEW_SCHEMA.version;
  const savedSchema = typeof input.reviewSchema === "number" && Number.isFinite(input.reviewSchema)
    ? Math.trunc(input.reviewSchema)
    : 0;

  // 미래 버전 데이터는 읽기만 한다. 이 단계에서는 손대지 않는다.
  if (savedSchema > current) {
    return {
      review: (isRecord(input.review) ? input.review : {}) as ReviewMap,
      reviewSchema: savedSchema,
      protected: true,
    };
  }

  const review: ReviewMap = {};
  if (isRecord(input.review)) {
    for (const [key, raw] of Object.entries(input.review)) {
      const number = elementNumberFromKey(key);
      if (number === null) continue;
      const card = sanitizeCard(number, raw, todayKey);
      if (card) review[key] = card;
    }
  }

  // 이미 현재 버전으로 저장된 복습 데이터는 그대로 둔다. 씨앗 카드를 다시 만들지 않는다.
  if (savedSchema === current && isRecord(input.review)) {
    return { review, reviewSchema: current, protected: false };
  }

  const wrong = new Set(numbersOf(input.wrong));
  const mastery = masteryOf(input.mastery);
  const signals = new Set<number>([...wrong, ...numbersOf(input.learned), ...Object.keys(mastery).map(Number)]);
  const numbers = [...signals].filter((number) => Number.isInteger(number)).sort((a, b) => a - b);

  for (const number of numbers) {
    const key = String(number);
    if (review[key]) continue;
    const card = seedCard(number, mastery, wrong, todayKey);
    if (card) review[key] = card;
  }

  return { review, reviewSchema: current, protected: false };
}
