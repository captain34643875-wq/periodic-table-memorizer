import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { REVIEW_SCHEMA, applyAnswer, ensureReviewCard, removeReviewCard, type ReviewCard, type ReviewMap } from "./review.ts";

const today = "2026-12-13";
const tomorrow = "2026-12-14";

function learnedCard(): ReviewCard {
  return {
    elementNumber: 26,
    ease: 2.2,
    intervalDays: 12,
    streak: 3,
    lapses: 1,
    dueDate: "2026-12-20",
    lastReviewedDate: "2026-12-08",
  };
}

describe("ensureReviewCard — 수동 학습 완료", () => {
  it("카드가 없으면 만든다", () => {
    const review = ensureReviewCard({}, 1, today);
    assert.deepEqual(Object.keys(review), ["1"]);
  });

  it("새 카드는 연속 정답 0, 기본 EF, 내일 첫 복습이다", () => {
    const review = ensureReviewCard({}, 1, today);
    const card = review["1"];
    assert.equal(card.streak, 0);
    assert.equal(card.lapses, 0);
    assert.equal(card.ease, REVIEW_SCHEMA.initialEase);
    assert.equal(card.intervalDays, REVIEW_SCHEMA.initialIntervalDays);
    assert.equal(card.dueDate, tomorrow);
    assert.equal(card.lastReviewedDate, today);
    assert.equal(card.elementNumber, 1);
  });

  it("퀴즈 정답 카드와 다르다(간격이 늘지 않는다)", () => {
    const quiz = applyAnswer({}, 1, "correct", today);
    const manual = ensureReviewCard({}, 1, today);
    assert.equal(quiz["1"].streak, 1);
    assert.equal(manual["1"].streak, 0);
    assert.equal(quiz["1"].ease, 2.55);
    assert.equal(manual["1"].ease, REVIEW_SCHEMA.initialEase);
  });

  it("이미 있는 카드는 덮어쓰지 않는다", () => {
    const review = ensureReviewCard({ 26: learnedCard() }, 26, today);
    assert.deepEqual(review["26"], learnedCard());
  });

  it("이미 있는 카드가 있으면 맵 자체도 바꾸지 않는다", () => {
    const input: ReviewMap = { 26: learnedCard() };
    assert.equal(ensureReviewCard(input, 26, today), input);
  });

  it("다른 원소의 카드는 유지한다", () => {
    const review = ensureReviewCard({ 26: learnedCard() }, 1, today);
    assert.deepEqual(review["26"], learnedCard());
    assert.equal(review["1"].streak, 0);
  });

  it("입력 맵을 바꾸지 않는다", () => {
    const input = Object.freeze({ 26: learnedCard() });
    const snapshot = JSON.parse(JSON.stringify(input));
    ensureReviewCard(input, 1, today);
    assert.deepEqual(input, snapshot);
  });

  it("퀴즈로 만든 카드를 다시 완료해도 그대로다", () => {
    const quiz = applyAnswer({}, 1, "correct", today);
    const afterLearn = ensureReviewCard(quiz, 1, tomorrow);
    assert.deepEqual(afterLearn["1"], quiz["1"]);
  });
});

describe("removeReviewCard — 학습 완료 취소", () => {
  it("해당 원소 카드만 지운다", () => {
    const review = removeReviewCard({ 1: learnedCard(), 8: { ...learnedCard(), elementNumber: 8 } }, 1);
    assert.deepEqual(Object.keys(review), ["8"]);
  });

  it("다른 원소의 카드는 유지한다", () => {
    const other = { ...learnedCard(), elementNumber: 8 };
    const review = removeReviewCard({ 1: learnedCard(), 8: other }, 1);
    assert.deepEqual(review["8"], other);
  });

  it("카드가 없으면 같은 맵을 돌려준다", () => {
    const input: ReviewMap = { 8: { ...learnedCard(), elementNumber: 8 } };
    assert.equal(removeReviewCard(input, 1), input);
  });

  it("입력 맵을 바꾸지 않는다", () => {
    const input = Object.freeze({ 1: learnedCard() });
    const snapshot = JSON.parse(JSON.stringify(input));
    removeReviewCard(input, 1);
    assert.deepEqual(input, snapshot);
  });

  it("완료 후 취소하면 카드가 다시 없다", () => {
    const review = removeReviewCard(ensureReviewCard({}, 1, today), 1);
    assert.deepEqual(review, {});
  });
});
