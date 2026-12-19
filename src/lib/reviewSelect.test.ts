import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DEFAULT_REVIEW_LIMIT, selectReviewTargets } from "./reviewSelect.ts";
import type { ReviewCard, ReviewMap } from "./review.ts";

const today = "2026-12-13";

function card(elementNumber: number, dueDate: string, lapses = 0): ReviewCard {
  return {
    elementNumber,
    ease: 2.5,
    intervalDays: 1,
    streak: 0,
    lapses,
    dueDate,
    lastReviewedDate: "2026-12-01",
  };
}

function map(...cards: ReviewCard[]): ReviewMap {
  return Object.fromEntries(cards.map((c) => [String(c.elementNumber), c]));
}

describe("selectReviewTargets — 카드 선정", () => {
  it("오늘 만기 카드를 고른다", () => {
    const out = selectReviewTargets({ review: map(card(8, today)), wrong: [], todayKey: today });
    assert.deepEqual(out.dueToday, [8]);
    assert.deepEqual(out.overdue, []);
    assert.equal(out.total, 1);
  });

  it("기한이 지난 카드를 고른다", () => {
    const out = selectReviewTargets({ review: map(card(26, "2026-12-10"), card(1, "2026-11-30")), wrong: [], todayKey: today });
    assert.deepEqual(out.overdue, [1, 26]);
    assert.deepEqual(out.dueToday, []);
  });

  it("미래 카드는 뽑지 않는다", () => {
    const out = selectReviewTargets({ review: map(card(1, "2026-12-14"), card(2, "2027-01-01")), wrong: [], todayKey: today });
    assert.deepEqual(out, { overdue: [], dueToday: [], unlearnedWrong: [], total: 0, protected: false });
  });

  it("오래된 만기일 카드가 먼저 온다", () => {
    const review = map(card(50, "2026-12-01"), card(2, "2026-11-20"), card(7, "2026-12-05"));
    const out = selectReviewTargets({ review, wrong: [], todayKey: today });
    assert.deepEqual(out.overdue, [2, 50, 7]);
  });

  it("만기일이 같으면 lapses가 높은 카드가 먼저 온다", () => {
    const review = map(card(3, "2026-12-01", 1), card(4, "2026-12-01", 5), card(5, "2026-12-01", 2));
    const out = selectReviewTargets({ review, wrong: [], todayKey: today });
    assert.deepEqual(out.overdue, [4, 5, 3]);
  });

  it("만기일과 lapses가 같으면 원자번호 오름차순이다", () => {
    const review = map(card(20, "2026-12-01", 2), card(3, "2026-12-01", 2), card(11, "2026-12-01", 2));
    const out = selectReviewTargets({ review, wrong: [], todayKey: today });
    assert.deepEqual(out.overdue, [3, 11, 20]);
  });

  it("오늘 만기 카드도 lapses 높은 순, 원자번호 순으로 정렬한다", () => {
    const review = map(card(9, today, 0), card(6, today, 2), card(4, today, 0));
    const out = selectReviewTargets({ review, wrong: [], todayKey: today });
    assert.deepEqual(out.dueToday, [6, 4, 9]);
  });

  it("기한 지난 카드가 오늘 만기 카드보다 먼저 온다", () => {
    const review = map(card(1, today), card(2, "2026-12-12"));
    const out = selectReviewTargets({ review, wrong: [], todayKey: today, limit: 1 });
    assert.deepEqual(out.overdue, [2]);
    assert.deepEqual(out.dueToday, []);
    assert.equal(out.total, 1);
  });
});

describe("selectReviewTargets — wrong 목록 결합", () => {
  it("wrong과 review에 같이 있는 원소는 한 번만 나온다", () => {
    const out = selectReviewTargets({ review: map(card(8, today)), wrong: [8, 8], todayKey: today });
    assert.deepEqual(out.dueToday, [8]);
    assert.deepEqual(out.unlearnedWrong, []);
    assert.equal(out.total, 1);
  });

  it("카드가 없는 오답 원소는 unlearnedWrong에 들어간다", () => {
    const out = selectReviewTargets({ review: map(card(8, today)), wrong: [26, 8, 3], todayKey: today });
    assert.deepEqual(out.unlearnedWrong, [3, 26]);
    assert.equal(out.total, 3);
  });

  it("카드가 미래인 원소는 wrong에 있어도 unlearnedWrong에 넣지 않는다", () => {
    const out = selectReviewTargets({ review: map(card(8, "2026-12-20")), wrong: [8], todayKey: today });
    assert.deepEqual(out.unlearnedWrong, []);
    assert.equal(out.total, 0);
  });

  it("wrong은 카드 만들어 주지 않는다", () => {
    const review: ReviewMap = {};
    selectReviewTargets({ review, wrong: [1, 2, 3], todayKey: today });
    assert.deepEqual(review, {});
  });
});

describe("selectReviewTargets — limit", () => {
  it("기본 최대 개수는 20개다", () => {
    assert.equal(DEFAULT_REVIEW_LIMIT, 20);
    const cards = Array.from({ length: 30 }, (_, i) => card(i + 1, today));
    const out = selectReviewTargets({ review: map(...cards), wrong: [], todayKey: today });
    assert.equal(out.total, 20);
    assert.equal(out.dueToday.length, 20);
    assert.equal(out.dueToday[0], 1);
    assert.equal(out.dueToday[19], 20);
  });

  it("지정한 limit만큼만 돌려준다", () => {
    const cards = Array.from({ length: 10 }, (_, i) => card(i + 1, today));
    const out = selectReviewTargets({ review: map(...cards), wrong: [], todayKey: today, limit: 3 });
    assert.deepEqual(out.dueToday, [1, 2, 3]);
    assert.equal(out.total, 3);
  });

  it("limit이 여러 목록에 걸쳐 적용된다", () => {
    const review = map(card(1, "2026-12-10"), card(2, today));
    const out = selectReviewTargets({ review, wrong: [5, 6], todayKey: today, limit: 3 });
    assert.deepEqual(out.overdue, [1]);
    assert.deepEqual(out.dueToday, [2]);
    assert.deepEqual(out.unlearnedWrong, [5]);
    assert.equal(out.total, 3);
  });

  it("limit 0이면 빈 결과다", () => {
    const out = selectReviewTargets({ review: map(card(1, today)), wrong: [2], todayKey: today, limit: 0 });
    assert.deepEqual(out, { overdue: [], dueToday: [], unlearnedWrong: [], total: 0, protected: false });
  });

  it("음수 limit도 빈 결과다", () => {
    const out = selectReviewTargets({ review: map(card(1, today)), wrong: [], todayKey: today, limit: -5 });
    assert.equal(out.total, 0);
  });

  it("빈 입력을 정상 처리한다", () => {
    const out = selectReviewTargets({ review: {}, wrong: [], todayKey: today });
    assert.deepEqual(out, { overdue: [], dueToday: [], unlearnedWrong: [], total: 0, protected: false });
  });
});

describe("selectReviewTargets — 데이터 보호", () => {
  it("입력 객체와 배열을 바꾸지 않는다", () => {
    const review = map(card(8, today, 3), card(1, "2026-12-01", 1), card(2, "2027-01-01"));
    const wrong = [8, 3, 2];
    const before = JSON.parse(JSON.stringify({ review, wrong }));
    Object.freeze(wrong);
    Object.freeze(review["8"]);
    selectReviewTargets({ review: { ...review }, wrong, todayKey: today, limit: 2 });
    assert.deepEqual(JSON.parse(JSON.stringify({ review, wrong })), before);
  });

  it("같은 입력이면 같은 결과다", () => {
    const review = map(card(8, today, 3), card(1, "2026-12-01", 1));
    const wrong = [3, 8, 9];
    const a = selectReviewTargets({ review, wrong, todayKey: today, limit: 2 });
    const b = selectReviewTargets({ review, wrong, todayKey: today, limit: 2 });
    assert.deepEqual(a, b);
  });

  it("잘못된 원자번호는 건너뛴다", () => {
    const review = map(card(8, today));
    // 잘못된 데이터도 함수가 터지지 않아야 한다.
    review["abc"] = card(0, today);
    review["0"] = card(0, today);
    const out = selectReviewTargets({ review, wrong: [0, -1, 119, 2.5, Number.NaN, 12], todayKey: today });
    assert.deepEqual(out.overdue, []);
    assert.deepEqual(out.dueToday, [8]);
    assert.deepEqual(out.unlearnedWrong, [12]);
    assert.equal(out.total, 2);
  });

  it("망가진 날짜 카드는 조용히 건너뛴다", () => {
    const review = map(card(8, "not-a-date"), card(9, today));
    const out = selectReviewTargets({ review, wrong: [], todayKey: today });
    assert.deepEqual(out.dueToday, [9]);
    assert.equal(out.total, 1);
  });

  it("잘못된 todayKey는 RangeError를 던진다", () => {
    assert.throws(() => selectReviewTargets({ review: {}, wrong: [], todayKey: "2026-13-40" }), RangeError);
  });

  it("미래 스키마는 카드를 해석하지 않고 건너뛴다", () => {
    const out = selectReviewTargets({ review: map(card(8, today)), wrong: [3], todayKey: today, reviewSchema: 2 });
    assert.deepEqual(out.overdue, []);
    assert.deepEqual(out.dueToday, []);
    assert.deepEqual(out.unlearnedWrong, [3]);
    assert.equal(out.protected, true);
  });
});
