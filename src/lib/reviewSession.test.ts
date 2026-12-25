import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  normalizeReviewDay,
  recordReviewAnswer,
  reviewAnsweredToday,
  setReviewTargets,
  wasReviewedToday,
  type ReviewDayLog,
} from "./reviewSession.ts";

const today = "2026-12-13";
const tomorrow = "2026-12-14";

function logOf(date: string, answered: number[], targets: number[]): ReviewDayLog {
  return { date, answered: [...answered], targets: [...targets] };
}

describe("recordReviewAnswer — 오늘 답변 기록", () => {
  it("첫 답변으로 오늘 기록을 만든다", () => {
    const log = recordReviewAnswer(undefined, 1, today);
    assert.deepEqual(log, { date: today, answered: [1], targets: [] });
  });

  it("빈 기록에서 시작할 수 있다", () => {
    const log = recordReviewAnswer({ date: "", answered: [], targets: [] }, 8, today);
    assert.deepEqual(log, { date: today, answered: [8], targets: [] });
  });

  it("같은 날 여러 원소 답변을 순서대로 누적한다", () => {
    let log = recordReviewAnswer(undefined, 1, today);
    log = recordReviewAnswer(log, 8, today);
    log = recordReviewAnswer(log, 26, today);
    assert.deepEqual(log.answered, [1, 8, 26]);
    assert.equal(log.date, today);
    assert.equal(reviewAnsweredToday(log, today), 3);
  });

  it("같은 원소 중복 답변은 한 번만 기록한다", () => {
    let log = recordReviewAnswer(undefined, 1, today);
    log = recordReviewAnswer(log, 1, today);
    log = recordReviewAnswer(log, 1, today);
    assert.deepEqual(log.answered, [1]);
    assert.equal(reviewAnsweredToday(log, today), 1);
  });

  it("중복 답변이면 기록 내용을 바꾸지 않는다", () => {
    const before = logOf(today, [1, 2], [1, 2, 3]);
    const after = recordReviewAnswer(before, 2, today);
    assert.deepEqual(after, before);
    assert.deepEqual(before.answered, [1, 2]);
  });

  it("날짜가 바뀌면 새 기록을 시작한다", () => {
    const before = logOf(today, [1, 2], [1, 2, 3]);
    const after = recordReviewAnswer(before, 8, tomorrow);
    assert.deepEqual(after, { date: tomorrow, answered: [8], targets: [] });
  });

  it("같은 날짜의 targets는 보존한다", () => {
    const before = logOf(today, [1], [1, 2, 3]);
    const after = recordReviewAnswer(before, 2, today);
    assert.deepEqual(after.targets, [1, 2, 3]);
    assert.deepEqual(after.answered, [1, 2]);
  });

  it("원자번호 1과 118은 허용한다", () => {
    let log = recordReviewAnswer(undefined, 1, today);
    log = recordReviewAnswer(log, 118, today);
    assert.deepEqual(log.answered, [1, 118]);
  });

  it("원자번호 범위를 벗어나면 기존 기록을 보존한다", () => {
    const before = logOf(today, [1], [1, 2]);
    for (const bad of [0, -1, 119, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const after = recordReviewAnswer(before, bad, today);
      assert.deepEqual(after, before);
      assert.equal(after.date, today);
    }
  });

  it("잘못된 날짜면 기존 기록을 보존한다", () => {
    const before = logOf(today, [1], [1, 2]);
    for (const bad of ["", "2026-13-01", "2026-02-30", "2026/12/13", "13-12-2026"]) {
      assert.deepEqual(recordReviewAnswer(before, 8, bad), before);
    }
    assert.deepEqual(recordReviewAnswer(undefined, 8, "nope"), { date: "", answered: [], targets: [] });
  });

  it("입력 객체와 배열을 바꾸지 않는다", () => {
    const answered = [1];
    const targets = [1, 2];
    const input: ReviewDayLog = { date: today, answered, targets };
    const snapshot = JSON.parse(JSON.stringify(input));
    recordReviewAnswer(input, 2, today);
    recordReviewAnswer(input, 8, tomorrow);
    assert.deepEqual(input, snapshot);
    assert.equal(input.answered, answered);
    assert.equal(input.targets, targets);
  });
});

describe("setReviewTargets — 오늘 목표 고정", () => {
  it("처음 목표를 설정한다", () => {
    const log = setReviewTargets(undefined, [3, 1, 2], today);
    assert.deepEqual(log, { date: today, answered: [], targets: [3, 1, 2] });
  });

  it("같은 날짜에 이미 목표가 있으면 덮어쓰지 않는다", () => {
    const before = logOf(today, [1], [3, 1, 2]);
    const after = setReviewTargets(before, [9, 9, 10], today);
    assert.deepEqual(after.targets, [3, 1, 2]);
    assert.deepEqual(after.answered, [1]);
  });

  it("날짜가 바뀌면 새 목표를 설정한다", () => {
    const before = logOf(today, [1, 2], [1, 2, 3]);
    const after = setReviewTargets(before, [8, 26], tomorrow);
    assert.deepEqual(after, { date: tomorrow, answered: [], targets: [8, 26] });
  });

  it("targets 중복을 제거하고 입력 순서를 유지한다", () => {
    const log = setReviewTargets(undefined, [26, 1, 26, 8, 1], today);
    assert.deepEqual(log.targets, [26, 1, 8]);
  });

  it("1~118 범위만 허용한다", () => {
    const log = setReviewTargets(undefined, [0, 1, 118, 119, -5, 2.5, Number.NaN], today);
    assert.deepEqual(log.targets, [1, 118]);
  });

  it("목표가 비면 오늘 날짜의 빈 목표를 둔다", () => {
    const log = setReviewTargets(undefined, [], today);
    assert.deepEqual(log, { date: today, answered: [], targets: [] });
  });

  it("같은 날짜의 답변 기록을 지우지 않는다", () => {
    const before = logOf(today, [1, 8], []);
    const after = setReviewTargets(before, [1, 8, 26], today);
    assert.deepEqual(after.answered, [1, 8]);
    assert.deepEqual(after.targets, [1, 8, 26]);
  });

  it("잘못된 날짜면 기존 기록을 보존한다", () => {
    const before = logOf(today, [1], [1, 2]);
    assert.deepEqual(setReviewTargets(before, [8], "2026-02-30"), before);
  });

  it("입력 배열을 바꾸지 않는다", () => {
    const targets = [3, 1, 2, 1];
    const snapshot = [...targets];
    setReviewTargets(undefined, targets, today);
    assert.deepEqual(targets, snapshot);
  });
});

describe("reviewAnsweredToday / wasReviewedToday — 조회", () => {
  it("기록이 없으면 0과 false다", () => {
    assert.equal(reviewAnsweredToday(undefined, today), 0);
    assert.equal(reviewAnsweredToday(null, today), 0);
    assert.equal(reviewAnsweredToday({ date: "", answered: [], targets: [] }, today), 0);
    assert.equal(wasReviewedToday(undefined, today), false);
  });

  it("날짜가 다른 기록의 오늘 답변 수는 0이다", () => {
    const before = logOf(today, [1, 2, 3], [1, 2, 3]);
    assert.equal(reviewAnsweredToday(before, tomorrow), 0);
    assert.equal(wasReviewedToday(before, tomorrow), false);
  });

  it("오늘 답변 여부를 판정한다", () => {
    assert.equal(wasReviewedToday(logOf(today, [1], [1, 2]), today), true);
    assert.equal(wasReviewedToday(logOf(today, [], [1, 2]), today), false);
  });

  it("잘못된 원자번호는 세지 않는다", () => {
    const raw = { date: today, answered: [0, 1, 119, 8, 8], targets: [] } as ReviewDayLog;
    assert.equal(reviewAnsweredToday(raw, today), 2);
  });

  it("잘못된 날짜를 넘기면 0과 false다", () => {
    const log = logOf(today, [1], []);
    assert.equal(reviewAnsweredToday(log, "2026-13-01"), 0);
    assert.equal(wasReviewedToday(log, ""), false);
  });
});

describe("normalizeReviewDay — 저장값 복구", () => {
  const empty = { date: "", answered: [], targets: [] };

  it("값이 없으면 빈 기록을 돌려준다", () => {
    assert.deepEqual(normalizeReviewDay(undefined), empty);
    assert.deepEqual(normalizeReviewDay(null), empty);
  });

  it("객체가 아니면 빈 기록을 돌려준다", () => {
    for (const bad of [0, "x", true, [], [1, 2]]) {
      assert.deepEqual(normalizeReviewDay(bad), empty);
    }
  });

  it("날짜만 있어도 크래시하지 않고 빈 배열을 채운다", () => {
    assert.deepEqual(normalizeReviewDay({ date: today }), { date: today, answered: [], targets: [] });
  });

  it("targets만 있어도 날짜와 answered를 채운다", () => {
    assert.deepEqual(normalizeReviewDay({ targets: [26, 26, 1] }), { date: "", answered: [], targets: [26, 1] });
  });

  it("answered만 있어도 날짜와 targets를 채운다", () => {
    assert.deepEqual(normalizeReviewDay({ answered: [8, 8] }), { date: "", answered: [8], targets: [] });
  });

  it("잘못된 날짜는 빈 문자열로 둔다", () => {
    for (const bad of ["", "2026-13-01", "2026-02-30", "2026/12/13", 20261213, null]) {
      assert.equal(normalizeReviewDay({ date: bad }).date, "");
    }
  });

  it("범위를 벗어난 원자번호와 잘못된 타입을 버린다", () => {
    const log = normalizeReviewDay({ answered: [0, 1, 119, -5, 2.5, Number.NaN, "8", null, 118], targets: [119, 8, 0] });
    assert.deepEqual(log.answered, [1, 118]);
    assert.deepEqual(log.targets, [8]);
  });

  it("중복 원자번호를 지우고 순서를 유지한다", () => {
    const log = normalizeReviewDay({ targets: [8, 1, 8, 26, 1], answered: [26, 26, 8] });
    assert.deepEqual(log.targets, [8, 1, 26]);
    assert.deepEqual(log.answered, [26, 8]);
  });

  it("answered에만 있는 원소를 지우지 않는다", () => {
    const log = normalizeReviewDay({ date: today, answered: [1, 2, 3], targets: [1] });
    assert.deepEqual(log.answered, [1, 2, 3]);
    assert.deepEqual(log.targets, [1]);
  });

  it("정상 데이터는 값과 순서를 그대로 보존한다", () => {
    const before = logOf(today, [1, 8], [1, 8, 26]);
    assert.deepEqual(normalizeReviewDay(before), before);
    assert.deepEqual(before, logOf(today, [1, 8], [1, 8, 26]));
  });

  it("보조 필드가 있어도 무시하고 입력을 바꾸지 않는다", () => {
    const input = { date: today, answered: [1], targets: [1], extra: "keep" };
    const snapshot = JSON.parse(JSON.stringify(input));
    assert.deepEqual(normalizeReviewDay(input), logOf(today, [1], [1]));
    assert.deepEqual(input, snapshot);
  });

  it("복구한 기록으로 목표를 정할 수 있다", () => {
    const recovered = normalizeReviewDay({ date: today });
    assert.deepEqual(setReviewTargets(recovered, [3, 3], today), { date: today, answered: [], targets: [3] });
  });
});

describe("결정성과 불변성", () => {
  it("같은 입력에 같은 결과를 돌려준다", () => {
    const run = () => {
      let log = setReviewTargets(undefined, [8, 1, 26], today);
      log = recordReviewAnswer(log, 8, today);
      log = recordReviewAnswer(log, 26, today);
      return log;
    };
    assert.deepEqual(run(), run());
  });

  it("기록을 이어도 이전 객체는 그대로다", () => {
    const first = recordReviewAnswer(undefined, 1, today);
    const snapshot = JSON.parse(JSON.stringify(first));
    const withTargets = setReviewTargets(first, [1, 8], today);
    const second = recordReviewAnswer(withTargets, 8, today);
    assert.deepEqual(first, snapshot);
    assert.deepEqual(withTargets.answered, [1]);
    assert.deepEqual(second.answered, [1, 8]);
  });
});
