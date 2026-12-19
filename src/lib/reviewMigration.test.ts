import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { REVIEW_SCHEMA, type ReviewCard } from "./review.ts";
import { migrateReview } from "./reviewMigration.ts";

const today = "2026-12-13";

describe("migrateReview — 새 상태", () => {
  it("저장 데이터가 없으면 빈 맵과 현재 스키마를 만든다", () => {
    const result = migrateReview({}, today);
    assert.deepEqual(result.review, {});
    assert.equal(result.reviewSchema, REVIEW_SCHEMA.version);
    assert.equal(result.protected, false);
  });

  it("게스트도 같은 결과를 얻는다(로그인 상태를 보지 않는다)", () => {
    assert.deepEqual(migrateReview({}, today), migrateReview({ review: undefined, reviewSchema: undefined }, today));
  });

  it("초기화 직후의 기본 상태는 빈 맵을 유지한다", () => {
    const result = migrateReview({ review: {}, reviewSchema: REVIEW_SCHEMA.version, learned: [], wrong: [], mastery: {} }, today);
    assert.deepEqual(result.review, {});
    assert.equal(result.reviewSchema, REVIEW_SCHEMA.version);
  });
});

describe("migrateReview — 기존 데이터 마이그레이션", () => {
  it("review가 없는 v2 데이터는 신호가 있는 원소만 카드로 만든다", () => {
    const result = migrateReview({ learned: [1, 2], wrong: [3], mastery: { 4: { correct: 2, attempts: 3 } } }, today);
    assert.deepEqual(Object.keys(result.review).sort(), ["1", "2", "3", "4"]);
    assert.equal(result.reviewSchema, REVIEW_SCHEMA.version);
  });

  it("mastery 정답이 2회 이상이면 간격 3일 카드를 만든다", () => {
    const result = migrateReview({ mastery: { 8: { correct: 4, attempts: 6 } } }, today);
    assert.equal(result.review["8"].streak, 4);
    assert.equal(result.review["8"].intervalDays, REVIEW_SCHEMA.secondIntervalDays);
    assert.equal(result.review["8"].dueDate, "2026-12-16");
    assert.equal(result.review["8"].ease, REVIEW_SCHEMA.initialEase);
  });

  it("wrong에 있던 원소는 오늘 복습 대상이고 lapses가 1이다", () => {
    const result = migrateReview({ wrong: [26], learned: [26] }, today);
    assert.equal(result.review["26"].lapses, 1);
    assert.equal(result.review["26"].streak, 0);
    assert.equal(result.review["26"].dueDate, today);
  });

  it("learned에만 있는 원소는 1일 간격 카드를 만든다", () => {
    const result = migrateReview({ learned: [17] }, today);
    assert.equal(result.review["17"].streak, 1);
    assert.equal(result.review["17"].intervalDays, 1);
    assert.equal(result.review["17"].dueDate, "2026-12-14");
  });

  it("원자번호 키는 오름차순으로 만들어 순서가 안정적이다", () => {
    const result = migrateReview({ learned: [20, 3, 11] }, today);
    assert.deepEqual(Object.keys(result.review), ["3", "11", "20"]);
  });

  it("신호가 없는 원소에는 카드를 만들지 않는다", () => {
    const result = migrateReview({ learned: [1] }, today);
    assert.equal(Object.keys(result.review).length, 1);
    assert.equal(result.review["118"], undefined);
  });
});

describe("migrateReview — 보존과 반복 실행", () => {
  const existing: ReviewCard = {
    elementNumber: 1,
    ease: 2.2,
    intervalDays: 12,
    streak: 3,
    lapses: 1,
    dueDate: "2026-12-20",
    lastReviewedDate: "2026-12-08",
  };

  it("이미 있는 카드는 값을 그대로 보존한다", () => {
    const result = migrateReview(
      { review: { 1: existing }, reviewSchema: REVIEW_SCHEMA.version, learned: [1, 2] },
      today,
    );
    assert.deepEqual(result.review["1"], existing);
    assert.equal(result.review["2"], undefined, "현재 스키마에서는 씨앗 카드를 다시 만들지 않는다");
  });

  it("빈 맵은 반복 실행해도 그대로다", () => {
    const first = migrateReview({ review: {}, reviewSchema: REVIEW_SCHEMA.version, learned: [1, 2, 3] }, today);
    const second = migrateReview({ review: first.review, reviewSchema: first.reviewSchema, learned: [1, 2, 3] }, today);
    assert.deepEqual(second.review, {});
    assert.deepEqual(second, first);
  });

  it("마이그레이션 결과를 다시 넣어도 같다", () => {
    const first = migrateReview({ learned: [1], wrong: [2], mastery: { 3: { correct: 1, attempts: 1 } } }, today);
    const second = migrateReview({ review: first.review, reviewSchema: first.reviewSchema }, "2026-12-14");
    assert.deepEqual(second.review, first.review);
  });

  it("입력 상태를 바꾸지 않는다", () => {
    const input = { review: { 1: { ...existing } }, reviewSchema: REVIEW_SCHEMA.version, learned: [1], wrong: [2] };
    const snapshot = JSON.parse(JSON.stringify(input));
    migrateReview(input, today);
    assert.deepEqual(input, snapshot);
  });
});

describe("migrateReview — 잘못된 데이터", () => {
  it("잘못된 원자번호 키를 버린다", () => {
    const result = migrateReview(
      {
        review: {
          "0": { ease: 2.5, intervalDays: 1 },
          "119": { ease: 2.5, intervalDays: 1 },
          abc: { ease: 2.5, intervalDays: 1 },
          "1.5": { ease: 2.5, intervalDays: 1 },
          "7": { ease: 2.5, intervalDays: 1 },
        },
        reviewSchema: REVIEW_SCHEMA.version,
      },
      today,
    );
    assert.deepEqual(Object.keys(result.review), ["7"]);
  });

  it("카드가 객체가 아니면 버린다", () => {
    const result = migrateReview({ review: { 1: null, 2: 5, 3: "x", 4: [1] }, reviewSchema: REVIEW_SCHEMA.version }, today);
    assert.deepEqual(result.review, {});
  });

  it("EF와 간격을 안전한 범위로 자른다", () => {
    const result = migrateReview(
      {
        review: {
          1: { ease: 9, intervalDays: 900, streak: 2, lapses: 0, dueDate: "2026-12-20", lastReviewedDate: "2026-12-08" },
          2: { ease: -5, intervalDays: -30, streak: 1, lapses: 1, dueDate: "2026-12-20", lastReviewedDate: "2026-12-08" },
        },
        reviewSchema: REVIEW_SCHEMA.version,
      },
      today,
    );
    assert.equal(result.review["1"].ease, REVIEW_SCHEMA.maxEase);
    assert.equal(result.review["1"].intervalDays, REVIEW_SCHEMA.maxIntervalDays);
    assert.equal(result.review["2"].ease, REVIEW_SCHEMA.minEase);
    assert.equal(result.review["2"].intervalDays, 0);
  });

  it("숫자가 아닌 값은 기본값으로 복구한다", () => {
    const result = migrateReview(
      { review: { 1: { ease: "high", intervalDays: null, streak: -3, lapses: Number.NaN } }, reviewSchema: REVIEW_SCHEMA.version },
      today,
    );
    assert.equal(result.review["1"].ease, REVIEW_SCHEMA.initialEase);
    assert.equal(result.review["1"].intervalDays, 0);
    assert.equal(result.review["1"].streak, 0);
    assert.equal(result.review["1"].lapses, 0);
  });

  it("잘못된 날짜는 오늘 날짜로 복구한다", () => {
    const result = migrateReview(
      { review: { 1: { ease: 2.5, intervalDays: 3, dueDate: "2026-02-30", lastReviewedDate: "x" } }, reviewSchema: REVIEW_SCHEMA.version },
      today,
    );
    assert.equal(result.review["1"].dueDate, today);
    assert.equal(result.review["1"].lastReviewedDate, today);
  });

  it("review가 배열이면 빈 맵으로 본다", () => {
    const result = migrateReview({ review: [1, 2, 3], reviewSchema: REVIEW_SCHEMA.version }, today);
    assert.deepEqual(result.review, {});
  });

  it("스키마가 숫자가 아니면 마이그레이션 대상으로 본다", () => {
    const result = migrateReview({ review: { 1: { ease: 2.5, intervalDays: 3 } }, reviewSchema: "1", learned: [2] }, today);
    assert.deepEqual(Object.keys(result.review).sort(), ["1", "2"]);
    assert.equal(result.reviewSchema, REVIEW_SCHEMA.version);
  });
});

describe("migrateReview — 미래 스키마", () => {
  it("미래 스키마 데이터를 고치지 않고 보호한다", () => {
    const future = { 1: { elementNumber: 1, ease: 2.5, intervalDays: 3, nextReviewAt: "2027-01-01" } };
    const result = migrateReview({ review: future, reviewSchema: REVIEW_SCHEMA.version + 1, learned: [2] }, today);
    assert.equal(result.protected, true);
    assert.equal(result.reviewSchema, REVIEW_SCHEMA.version + 1);
    assert.deepEqual(result.review, future);
  });

  it("미래 스키마에서는 씨앗 카드를 만들지 않는다", () => {
    const result = migrateReview({ review: {}, reviewSchema: 99, learned: [1, 2] }, today);
    assert.deepEqual(result.review, {});
    assert.equal(result.protected, true);
  });
});
