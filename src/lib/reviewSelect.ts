/**
 * 오늘 복습할 원소를 고르는 순수 함수.
 *
 * 규칙:
 * - 데이터를 읽기만 한다. review, wrong, 카드를 고치지 않고 새 배열만 돌려준다.
 * - 복습 카드를 만들지 않는다.
 * - 현재 시각을 읽지 않는다. 호출하는 쪽이 todayKey를 넘긴다.
 */

import { REVIEW_SCHEMA, addDays, isDue, type ReviewCard, type ReviewMap } from "./review.ts";

/** 하루 기본 복습 최대 개수. */
export const DEFAULT_REVIEW_LIMIT = 20;

/** 원소는 1번부터 118번까지 있다. */
const MAX_ELEMENT_NUMBER = 118;

export type ReviewSelectInput = {
  /** 원자번호(문자열) → 복습 카드. */
  review: ReviewMap;
  /** 기존 오답 원소 번호 목록. 읽기만 한다. */
  wrong: number[];
  /** Asia/Seoul 기준 오늘 날짜(YYYY-MM-DD). */
  todayKey: string;
  /** 하루 최대 복습 개수. 기본값은 DEFAULT_REVIEW_LIMIT. */
  limit?: number;
  /**
   * 복습 데이터의 스키마 버전. 넘기지 않으면 현재 버전으로 본다.
   * 현재 버전보다 미래면 카드 선정을 건너뛴다(데이터를 해석하지 않는다).
   */
  reviewSchema?: number;
};

export type ReviewSelection = {
  /** 기한이 지난 카드. 오래된 순. */
  overdue: number[];
  /** 오늘 만기인 카드. */
  dueToday: number[];
  /** 복습 카드는 없지만 wrong 목록에 있는 원소. */
  unlearnedWrong: number[];
  /** limit을 적용한 뒤의 전체 선정 개수. */
  total: number;
  /** 미래 스키마를 만나 카드 선정을 건너뛰었는지 여부. */
  protected: boolean;
};

type Candidate = { elementNumber: number; dueDate: string; lapses: number };

function isValidElementNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0 && value <= MAX_ELEMENT_NUMBER;
}

/** 카드가 오늘 복습 대상인지 본다. 날짜가 망가진 카드는 조용히 건너뛴다. */
function isSelectable(dueDate: string, todayKey: string): boolean {
  try {
    // isDue는 dueDate만 쓴다. 나머지 필드는 날짜 검사에 필요 없다.
    return isDue({ dueDate } as ReviewCard, todayKey);
  } catch {
    return false;
  }
}

function compareOverdue(a: Candidate, b: Candidate): number {
  if (a.dueDate !== b.dueDate) return a.dueDate < b.dueDate ? -1 : 1;
  if (a.lapses !== b.lapses) return b.lapses - a.lapses;
  return a.elementNumber - b.elementNumber;
}

function compareToday(a: Candidate, b: Candidate): number {
  if (a.lapses !== b.lapses) return b.lapses - a.lapses;
  return a.elementNumber - b.elementNumber;
}

/**
 * 오늘 복습할 원소를 고른다.
 *
 * 우선순위: 기한이 오래 지난 카드(lapses 높은 순) → 오늘 만기 카드 → 카드 없는 오답 원소.
 * 카드가 있는 원소는 wrong에도 있어도 한 번만 들어간다.
 */
export function selectReviewTargets({
  review,
  wrong,
  todayKey,
  limit = DEFAULT_REVIEW_LIMIT,
  reviewSchema = REVIEW_SCHEMA.version,
}: ReviewSelectInput): ReviewSelection {
  // 날짜 형식을 검사한다. 잘못된 todayKey는 여기서 RangeError가 난다.
  const today = addDays(todayKey, 0);
  const max = typeof limit === "number" && Number.isFinite(limit) ? Math.max(0, Math.trunc(limit)) : DEFAULT_REVIEW_LIMIT;
  const futureSchema = typeof reviewSchema === "number" && reviewSchema > REVIEW_SCHEMA.version;

  const overdue: Candidate[] = [];
  const dueToday: Candidate[] = [];
  const carded = new Set<number>();

  if (!futureSchema) {
    for (const [key, card] of Object.entries(review)) {
      if (!card) continue;
      const elementNumber = Number(key);
      if (!isValidElementNumber(elementNumber)) continue;
      const lapses = typeof card.lapses === "number" && Number.isFinite(card.lapses) ? Math.max(0, Math.trunc(card.lapses)) : 0;
      // 카드가 있으면 만기 여부와 상관없이 카드 보유 원소로 기록한다. wrong에 있어도 중복 선정하지 않는다.
      carded.add(elementNumber);
      const candidate = { elementNumber, dueDate: String(card.dueDate), lapses };
      if (!isSelectable(candidate.dueDate, today)) continue;
      if (candidate.dueDate < today) overdue.push(candidate);
      else dueToday.push(candidate);
    }
  }

  const wrongNumbers = new Set<number>();
  for (const value of wrong) {
    if (isValidElementNumber(value)) wrongNumbers.add(value);
  }

  const unlearnedWrong = [...wrongNumbers].filter((n) => !carded.has(n)).sort((a, b) => a - b);

  overdue.sort(compareOverdue);
  dueToday.sort(compareToday);

  // limit은 세 목록을 합친 우선순위 순서에 적용한다. 잘린 순서가 곧 우선순위다.
  let budget = max;
  const pick = (list: Candidate[]): number[] => {
    const picked: number[] = [];
    for (const candidate of list) {
      if (budget <= 0) break;
      picked.push(candidate.elementNumber);
      budget -= 1;
    }
    return picked;
  };

  const pickedOverdue = pick(overdue);
  const pickedToday = pick(dueToday);
  const pickedWrong: number[] = [];
  for (const n of unlearnedWrong) {
    if (budget <= 0) break;
    pickedWrong.push(n);
    budget -= 1;
  }

  return {
    overdue: pickedOverdue,
    dueToday: pickedToday,
    unlearnedWrong: pickedWrong,
    total: pickedOverdue.length + pickedToday.length + pickedWrong.length,
    protected: futureSchema,
  };
}
