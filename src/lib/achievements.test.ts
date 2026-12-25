import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { LEARN_ACHIEVEMENTS, awardLearnAchievements, learnedCountAfter } from "./achievements.ts";

function learnedOf(count: number): number[] {
  return Array.from({ length: count }, (_, index) => index + 1);
}

describe("learnedCountAfter — 다음 학습 개수", () => {
  it("새 원소를 맞히면 개수가 하나 늘어난다", () => {
    assert.equal(learnedCountAfter(learnedOf(9), 10, true), 10);
  });

  it("이미 학습한 원소를 다시 맞혀도 개수가 늘지 않는다", () => {
    assert.equal(learnedCountAfter(learnedOf(9), 3, true), 9);
  });

  it("오답은 새 원소여도 개수를 늘리지 않는다", () => {
    assert.equal(learnedCountAfter(learnedOf(9), 10, false), 9);
  });

  it("이미 학습한 원소의 오답도 개수를 바꾸지 않는다", () => {
    assert.equal(learnedCountAfter(learnedOf(10), 1, false), 10);
  });

  it("빈 학습 목록에서 시작할 수 있다", () => {
    assert.equal(learnedCountAfter([], 1, true), 1);
    assert.equal(learnedCountAfter([], 1, false), 0);
  });

  it("입력 배열을 바꾸지 않는다", () => {
    const learned = learnedOf(9);
    learnedCountAfter(learned, 10, true);
    assert.deepEqual(learned, learnedOf(9));
  });
});

describe("awardLearnAchievements — 학습 업적 지급", () => {
  it("기준값은 10개와 59개다", () => {
    assert.deepEqual(LEARN_ACHIEVEMENTS, { ten: 10, half: 59 });
  });

  it("9개에서는 지급하지 않는다", () => {
    assert.deepEqual(awardLearnAchievements([], 9), []);
  });

  it("10개에서 ten을 지급한다", () => {
    assert.deepEqual(awardLearnAchievements([], 10), ["ten"]);
  });

  it("58개에서는 ten만 지급한다", () => {
    assert.deepEqual(awardLearnAchievements([], 58), ["ten"]);
  });

  it("59개에서 half를 지급한다", () => {
    assert.deepEqual(awardLearnAchievements([], 59), ["ten", "half"]);
  });

  it("이미 지급한 업적은 중복 지급하지 않는다", () => {
    assert.deepEqual(awardLearnAchievements(["first", "ten"], 10), ["first", "ten"]);
    assert.deepEqual(awardLearnAchievements(["ten", "half"], 60), ["ten", "half"]);
  });

  it("기존 업적과 순서를 보존한다", () => {
    const current = ["perfect", "first", "ten"];
    assert.deepEqual(awardLearnAchievements(current, 59), ["perfect", "first", "ten", "half"]);
    assert.deepEqual(current, ["perfect", "first", "ten"]);
  });

  it("입력 배열을 바꾸지 않는다", () => {
    const current: string[] = [];
    const next = awardLearnAchievements(current, 10);
    assert.deepEqual(current, []);
    assert.deepEqual(next, ["ten"]);
  });

  it("초기화한 빈 배열에서 다시 달성할 수 있다", () => {
    assert.deepEqual(awardLearnAchievements([], 10), ["ten"]);
  });
});
