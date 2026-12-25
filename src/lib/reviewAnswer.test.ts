import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { REVIEW_SCHEMA, applyAnswer, newReviewCard, type ReviewCard, type ReviewMap } from "./review.ts";

const day1 = "2026-12-13";
const day2 = "2026-12-14";
const day3 = "2026-12-15";

function otherCard(): ReviewCard {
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

describe("applyAnswer — 첫 답변", () => {
  it("카드가 없어도 첫 정답에 카드를 만든다", () => {
    const review = applyAnswer({}, 1, "correct", day1);
    assert.deepEqual(Object.keys(review), ["1"]);
    assert.equal(review["1"].streak, 1);
    assert.equal(review["1"].intervalDays, 1);
    assert.equal(review["1"].ease, 2.55);
    assert.equal(review["1"].dueDate, day2);
    assert.equal(review["1"].elementNumber, 1);
  });

  it("카드가 없어도 첫 오답에 카드를 만든다", () => {
    const review = applyAnswer({}, 1, "wrong", day1);
    assert.equal(review["1"].streak, 0);
    assert.equal(review["1"].lapses, 1);
    assert.equal(review["1"].intervalDays, 1);
    assert.equal(review["1"].ease, 2.3);
    assert.equal(review["1"].dueDate, day2);
  });
});

describe("applyAnswer — 연속 정답과 오답", () => {
  it("연속 정답이면 간격이 1일 → 3일 → 8일로 늘어난다", () => {
    const first = applyAnswer({}, 1, "correct", day1);
    const second = applyAnswer(first, 1, "correct", day2);
    const third = applyAnswer(second, 1, "correct", day3);
    assert.equal(first["1"].intervalDays, 1);
    assert.equal(first["1"].dueDate, "2026-12-14");
    assert.equal(second["1"].intervalDays, 3);
    assert.equal(second["1"].dueDate, "2026-12-17");
    assert.equal(third["1"].intervalDays, 8);
    assert.equal(third["1"].dueDate, "2026-12-23");
    assert.equal(third["1"].streak, 3);
  });

  it("오답이면 연속 정답과 간격을 초기화하고 lapses를 올린다", () => {
    const learned = applyAnswer({}, 1, "correct", day1);
    const missed = applyAnswer(learned, 1, "wrong", day2);
    assert.equal(missed["1"].streak, 0);
    assert.equal(missed["1"].intervalDays, REVIEW_SCHEMA.initialIntervalDays);
    assert.equal(missed["1"].lapses, 1);
    assert.equal(missed["1"].dueDate, "2026-12-15");
  });

  it("오답 뒤 재정답은 새로운 연속 정답 1회로 시작한다", () => {
    const missed = applyAnswer(applyAnswer({}, 1, "wrong", day1), 1, "correct", day2);
    assert.equal(missed["1"].streak, 1);
    assert.equal(missed["1"].intervalDays, 1);
    assert.equal(missed["1"].lapses, 1);
    assert.equal(missed["1"].dueDate, day3);
  });

  it("오답을 반복하면 lapses가 계속 늘어난다", () => {
    let review: ReviewMap = {};
    for (let index = 0; index < 3; index += 1) review = applyAnswer(review, 8, "wrong", day1);
    assert.equal(review["8"].lapses, 3);
    assert.equal(review["8"].streak, 0);
  });
});

describe("applyAnswer — 경계값", () => {
  it("EF를 1.3~2.8 범위로 유지한다", () => {
    let max: ReviewMap = {};
    let min: ReviewMap = {};
    for (let index = 0; index < 20; index += 1) max = applyAnswer(max, 1, "correct", day1);
    for (let index = 0; index < 20; index += 1) min = applyAnswer(min, 1, "wrong", day1);
    assert.equal(max["1"].ease, REVIEW_SCHEMA.maxEase);
    assert.equal(min["1"].ease, REVIEW_SCHEMA.minEase);
  });

  it("간격이 180일을 넘지 않는다", () => {
    const long: ReviewCard = {
      elementNumber: 79,
      ease: 2.8,
      intervalDays: 170,
      streak: 9,
      lapses: 0,
      dueDate: "2026-12-13",
      lastReviewedDate: "2026-12-01",
    };
    const review = applyAnswer({ 79: long }, 79, "correct", day1);
    assert.equal(review["79"].intervalDays, REVIEW_SCHEMA.maxIntervalDays);
    assert.equal(review["79"].dueDate, "2027-06-11");
  });
});

describe("applyAnswer — 보존과 순수성", () => {
  it("다른 원소의 카드는 그대로 둔다", () => {
    const review = applyAnswer({ 26: otherCard() }, 1, "correct", day1);
    assert.deepEqual(review["26"], otherCard());
    assert.notEqual(review["26"], undefined);
    assert.equal(review["1"].streak, 1);
  });

  it("입력 맵을 바꾸지 않는다", () => {
    const input = Object.freeze({ 26: otherCard() });
    const snapshot = JSON.parse(JSON.stringify(input));
    applyAnswer(input, 1, "wrong", day1);
    assert.deepEqual(input, snapshot);
  });

  it("같은 입력을 두 번 넘겨도 결과가 같다(중복 렌더에 안전)", () => {
    const input: ReviewMap = { 1: newReviewCard(1, day1), 26: otherCard() };
    const first = applyAnswer(input, 1, "correct", day1);
    const second = applyAnswer(input, 1, "correct", day1);
    assert.deepEqual(first, second);
    assert.equal(input["1"].streak, 0, "입력 카드는 그대로다");
  });

  it("키는 원자번호 문자열이다", () => {
    const review = applyAnswer({}, 5, "correct", day1);
    assert.deepEqual(Object.keys(review), ["5"]);
    assert.equal(review["5"].elementNumber, 5);
  });
});
