import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  REVIEW_SCHEMA,
  addDays,
  easeAfter,
  intervalAfter,
  isDue,
  newReviewCard,
  reviewElement,
  type ReviewCard,
} from "./review.ts";

function card(overrides: Partial<ReviewCard> = {}): ReviewCard {
  return {
    elementNumber: 1,
    ease: REVIEW_SCHEMA.initialEase,
    intervalDays: 6,
    streak: 2,
    lapses: 0,
    dueDate: "2026-12-13",
    lastReviewedDate: "2026-12-07",
    ...overrides,
  };
}

describe("addDays", () => {
  it("더하고 빼는 일수를 계산한다", () => {
    assert.equal(addDays("2026-12-13", 1), "2026-12-14");
    assert.equal(addDays("2026-12-13", 0), "2026-12-13");
    assert.equal(addDays("2026-12-13", -13), "2026-11-30");
  });

  it("월말과 연말을 넘긴다", () => {
    assert.equal(addDays("2026-01-31", 1), "2026-02-01");
    assert.equal(addDays("2026-12-31", 1), "2027-01-01");
    assert.equal(addDays("2024-02-28", 1), "2024-02-29");
    assert.equal(addDays("2025-02-28", 1), "2025-03-01");
  });

  it("180일 상한을 넘는 값도 계산한다", () => {
    assert.equal(addDays("2026-12-13", 180), "2027-06-11");
  });

  it("잘못된 날짜 문자열을 거부한다", () => {
    assert.throws(() => addDays("2026-12-1", 1), RangeError);
    assert.throws(() => addDays("2026/12/13", 1), RangeError);
    assert.throws(() => addDays("2026-13-01", 1), RangeError);
    assert.throws(() => addDays("2026-02-30", 1), RangeError);
    assert.throws(() => addDays("", 1), RangeError);
  });

  it("숫자가 아닌 일수를 거부한다", () => {
    assert.throws(() => addDays("2026-12-13", Number.NaN), TypeError);
    assert.throws(() => addDays("2026-12-13", Number.POSITIVE_INFINITY), TypeError);
  });
});

describe("easeAfter", () => {
  it("정답은 EF를 올리고 오답은 내린다", () => {
    assert.equal(easeAfter(2.5, "correct"), 2.55);
    assert.equal(easeAfter(2.5, "wrong"), 2.3);
  });

  it("상한 2.8을 넘지 않는다", () => {
    assert.equal(easeAfter(2.8, "correct"), 2.8);
    assert.equal(easeAfter(5, "correct"), 2.8);
  });

  it("하한 1.3 밑으로 내려가지 않는다", () => {
    assert.equal(easeAfter(1.3, "wrong"), 1.3);
    assert.equal(easeAfter(0.5, "wrong"), 1.3);
    assert.equal(easeAfter(-3, "wrong"), 1.3);
    assert.equal(easeAfter(-3, "correct"), 1.35);
  });

  it("숫자가 아닌 EF를 거부한다", () => {
    assert.throws(() => easeAfter(Number.NaN, "correct"), TypeError);
  });
});

describe("intervalAfter", () => {
  it("오답은 간격을 1일로 되돌린다", () => {
    assert.equal(intervalAfter(60, 7, 2.5, "wrong"), REVIEW_SCHEMA.initialIntervalDays);
    assert.equal(intervalAfter(0, 0, 2.5, "wrong"), 1);
  });

  it("첫 정답은 1일, 두 번째 정답은 3일이다", () => {
    assert.equal(intervalAfter(0, 0, 2.5, "correct"), 1);
    assert.equal(intervalAfter(1, 1, 2.5, "correct"), 3);
  });

  it("세 번째 정답부터 간격 × EF를 쓴다", () => {
    assert.equal(intervalAfter(3, 2, 2.5, "correct"), 8);
    assert.equal(intervalAfter(8, 3, 2.5, "correct"), 20);
  });

  it("180일을 넘지 않는다", () => {
    assert.equal(intervalAfter(150, 9, 2.8, "correct"), REVIEW_SCHEMA.maxIntervalDays);
    assert.equal(intervalAfter(1000, 9, 2.5, "correct"), 180);
  });

  it("잘못된 숫자를 거부한다", () => {
    assert.throws(() => intervalAfter(Number.NaN, 1, 2.5, "correct"), TypeError);
    assert.throws(() => intervalAfter(1, Number.NaN, 2.5, "correct"), TypeError);
    assert.throws(() => intervalAfter(1, 1, Number.NaN, "correct"), TypeError);
  });
});

describe("isDue", () => {
  it("예정일이 오늘이거나 지났으면 만기다", () => {
    assert.equal(isDue(card({ dueDate: "2026-12-13" }), "2026-12-13"), true);
    assert.equal(isDue(card({ dueDate: "2026-12-01" }), "2026-12-13"), true);
  });

  it("예정일이 미래면 만기가 아니다", () => {
    assert.equal(isDue(card({ dueDate: "2026-12-14" }), "2026-12-13"), false);
  });

  it("잘못된 날짜를 거부한다", () => {
    assert.throws(() => isDue(card({ dueDate: "2026-02-30" }), "2026-12-13"), RangeError);
    assert.throws(() => isDue(card(), "13-12-2026"), RangeError);
  });
});

describe("newReviewCard", () => {
  it("처음 상태의 카드를 만든다", () => {
    assert.deepEqual(newReviewCard(1, "2026-12-13"), {
      elementNumber: 1,
      ease: REVIEW_SCHEMA.initialEase,
      intervalDays: REVIEW_SCHEMA.initialIntervalDays,
      streak: 0,
      lapses: 0,
      dueDate: "2026-12-13",
      lastReviewedDate: "2026-12-13",
    });
  });

  it("잘못된 원자번호와 날짜를 거부한다", () => {
    assert.throws(() => newReviewCard(0, "2026-12-13"), TypeError);
    assert.throws(() => newReviewCard(1.5, "2026-12-13"), TypeError);
    assert.throws(() => newReviewCard(1, "2026-12-32"), RangeError);
  });
});

describe("reviewElement", () => {
  it("정답이면 연속 정답과 간격이 늘어난다", () => {
    const next = reviewElement(card(), "correct", "2026-12-13");
    assert.equal(next.streak, 3);
    assert.equal(next.lapses, 0);
    assert.equal(next.ease, 2.55);
    assert.equal(next.intervalDays, 15);
    assert.equal(next.dueDate, "2026-12-28");
    assert.equal(next.lastReviewedDate, "2026-12-13");
  });

  it("오답이면 연속 정답과 간격을 초기화하고 lapses를 올린다", () => {
    const next = reviewElement(card({ streak: 5, intervalDays: 40, lapses: 2 }), "wrong", "2026-12-13");
    assert.equal(next.streak, 0);
    assert.equal(next.intervalDays, 1);
    assert.equal(next.lapses, 3);
    assert.equal(next.ease, 2.3);
    assert.equal(next.dueDate, "2026-12-14");
  });

  it("오답 뒤 다시 맞히면 1일부터 시작한다", () => {
    const first = reviewElement(card(), "wrong", "2026-12-13");
    const second = reviewElement(first, "correct", "2026-12-14");
    assert.equal(second.intervalDays, 1);
    assert.equal(second.streak, 1);
    assert.equal(second.dueDate, "2026-12-15");
  });

  it("입력 카드를 바꾸지 않는다", () => {
    const input = Object.freeze(card());
    const snapshot = { ...input };
    reviewElement(input, "correct", "2026-12-13");
    reviewElement(input, "wrong", "2026-12-13");
    assert.deepEqual(input, snapshot);
  });

  it("경계값에서도 EF와 간격을 지킨다", () => {
    const high = reviewElement(card({ ease: 2.8, intervalDays: 180, streak: 20 }), "correct", "2026-12-13");
    assert.equal(high.ease, 2.8);
    assert.equal(high.intervalDays, 180);

    const low = reviewElement(card({ ease: 1.3, intervalDays: 1, streak: 1 }), "wrong", "2026-12-13");
    assert.equal(low.ease, 1.3);
    assert.equal(low.intervalDays, 1);
  });

  it("잘못된 답과 카드 값을 거부한다", () => {
    assert.throws(() => reviewElement(card(), "maybe" as "correct", "2026-12-13"), TypeError);
    assert.throws(() => reviewElement(card(), "correct", "2026-12-13T00:00"), RangeError);
    assert.throws(() => reviewElement(card({ elementNumber: 0 }), "correct", "2026-12-13"), TypeError);
    assert.throws(() => reviewElement(card({ intervalDays: -1 }), "correct", "2026-12-13"), TypeError);
    assert.throws(() => reviewElement(card({ streak: -1 }), "correct", "2026-12-13"), TypeError);
    assert.throws(() => reviewElement(card({ lapses: -1 }), "correct", "2026-12-13"), TypeError);
  });
});
