/** 학습 개수로 지급하는 업적의 기준값. */
export const LEARN_ACHIEVEMENTS = { ten: 10, half: 59 } as const;

export type LearnAchievementId = keyof typeof LEARN_ACHIEVEMENTS;

/**
 * 이번 답변 뒤의 학습 원소 개수.
 * 오답이거나 이미 학습한 원소를 다시 맞히면 개수가 늘지 않는다.
 */
export function learnedCountAfter(learned: readonly number[], elementNumber: number, correct: boolean): number {
  if (!correct) return learned.length;
  return learned.includes(elementNumber) ? learned.length : learned.length + 1;
}

/**
 * 학습 개수 기준을 넘은 업적을 뒤에 추가한다.
 * 기존 업적과 그 순서는 그대로 두고, 이미 있는 업적은 다시 넣지 않는다.
 */
export function awardLearnAchievements(current: readonly string[], learnedCount: number): string[] {
  const next = [...current];
  for (const [id, threshold] of Object.entries(LEARN_ACHIEVEMENTS)) {
    if (learnedCount >= threshold && !next.includes(id)) next.push(id);
  }
  return next;
}
