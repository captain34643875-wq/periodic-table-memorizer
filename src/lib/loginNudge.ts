/* Login popup exposure rules for guests.
   1. Show after the 3rd completed quiz.
   2. If the user says "later", wait 3 days and 10 more quizzes.
   3. Show again, then wait 7 days and 10 more quizzes after that. */
const STORAGE_KEY = "periodic-login-nudge:v1";

export const FIRST_QUIZ_COUNT = 3;
export const REPEAT_QUIZ_COUNT = 10;
export const FIRST_WAIT_DAYS = 3;
export const NEXT_WAIT_DAYS = 7;
const DAY_MS = 86_400_000;

export type LoginNudgeState = {
  quizzes: number;
  shows: number;
  lastShownQuizzes: number;
  lastShownAt: number;
};

const emptyState: LoginNudgeState = { quizzes: 0, shows: 0, lastShownQuizzes: 0, lastShownAt: 0 };

function readState(): LoginNudgeState {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") as Partial<LoginNudgeState> | null;
    if (!parsed || typeof parsed !== "object") return { ...emptyState };
    return {
      quizzes: Number(parsed.quizzes) || 0,
      shows: Number(parsed.shows) || 0,
      lastShownQuizzes: Number(parsed.lastShownQuizzes) || 0,
      lastShownAt: Number(parsed.lastShownAt) || 0,
    };
  } catch {
    return { ...emptyState };
  }
}

function writeState(state: LoginNudgeState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* Storage can be blocked. The popup then stays quiet. */
  }
}

function waitDays(shows: number) {
  if (shows <= 0) return 0;
  return shows === 1 ? FIRST_WAIT_DAYS : NEXT_WAIT_DAYS;
}

/** Records one finished quiz. Returns true when the login popup must open now. */
export function registerQuizCompletion(now = Date.now()): boolean {
  const state = readState();
  state.quizzes += 1;

  const enoughQuizzes = state.shows === 0
    ? state.quizzes >= FIRST_QUIZ_COUNT
    : state.quizzes - state.lastShownQuizzes >= REPEAT_QUIZ_COUNT;
  const waited = now - state.lastShownAt >= waitDays(state.shows) * DAY_MS;
  const show = enoughQuizzes && waited;

  if (show) {
    state.shows += 1;
    state.lastShownAt = now;
    state.lastShownQuizzes = state.quizzes;
  }
  writeState(state);
  return show;
}

/** Restarts the wait timer when the user closes the popup without signing in. */
export function dismissLoginNudge(now = Date.now()) {
  const state = readState();
  state.lastShownAt = now;
  writeState(state);
}

/** How many more quizzes and days are left before the next popup. */
export function loginNudgeWait(): { quizzes: number; days: number } {
  const state = readState();
  const quizzes = state.shows === 0
    ? Math.max(0, FIRST_QUIZ_COUNT - state.quizzes)
    : Math.max(0, REPEAT_QUIZ_COUNT - (state.quizzes - state.lastShownQuizzes));
  const days = Math.max(0, Math.ceil((state.lastShownAt + waitDays(state.shows) * DAY_MS - Date.now()) / DAY_MS));
  return { quizzes, days };
}
