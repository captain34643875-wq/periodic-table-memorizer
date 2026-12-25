export type OnboardingState = {
  version: 1;
  tourDone: boolean;
  checklistCollapsed: boolean;
  mnemonicsOpen: boolean;
  coachSeen: string[];
  hotspotsDismissed: string[];
  visitedTable: boolean;
  flippedCard: boolean;
  firstSuccessSeen: boolean;
  postAskDone: boolean;
};

export const ONBOARDING_VERSION = 1 as const;

export const defaultOnboarding: OnboardingState = {
  version: ONBOARDING_VERSION,
  tourDone: false,
  checklistCollapsed: false,
  mnemonicsOpen: false,
  coachSeen: [],
  hotspotsDismissed: [],
  visitedTable: false,
  flippedCard: false,
  firstSuccessSeen: false,
  postAskDone: false,
};

const KEY_PREFIX = "periodic-table-memorizer:onboarding:v1:";

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((item): item is string => typeof item === "string" && item.length > 0))].slice(0, 40);
}

export function onboardingKey(ownerId: string) {
  return `${KEY_PREFIX}${ownerId}`;
}

export function normalizeOnboarding(raw: Partial<OnboardingState> | null | undefined): OnboardingState {
  if (!raw || typeof raw !== "object") return { ...defaultOnboarding };
  return {
    version: ONBOARDING_VERSION,
    tourDone: raw.tourDone === true,
    checklistCollapsed: raw.checklistCollapsed === true,
    mnemonicsOpen: raw.mnemonicsOpen === true,
    coachSeen: stringList(raw.coachSeen),
    hotspotsDismissed: stringList(raw.hotspotsDismissed),
    visitedTable: raw.visitedTable === true,
    flippedCard: raw.flippedCard === true,
    firstSuccessSeen: raw.firstSuccessSeen === true,
    postAskDone: raw.postAskDone === true,
  };
}

export function loadOnboarding(ownerId: string): OnboardingState {
  try {
    const raw = localStorage.getItem(onboardingKey(ownerId));
    return raw ? normalizeOnboarding(JSON.parse(raw) as Partial<OnboardingState>) : { ...defaultOnboarding };
  } catch {
    return { ...defaultOnboarding };
  }
}

export function saveOnboarding(ownerId: string, state: OnboardingState) {
  try {
    localStorage.setItem(onboardingKey(ownerId), JSON.stringify(state));
  } catch {
    /* 저장이 막혀도 학습은 계속된다. */
  }
}
