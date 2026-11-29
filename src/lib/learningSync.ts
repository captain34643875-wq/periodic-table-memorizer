import type { SupabaseClient } from "@supabase/supabase-js";
import type { ElementData } from "../data";
import { supabase } from "./supabase";

export type SyncedQuizSession = {
  id: string;
  date: string;
  score: number;
  total: number;
  learned: number;
  mode: "learn" | "test";
  xp: number;
};

export type RemoteLearningState = {
  hasData: boolean;
  learned: number[];
  wrong: number[];
  mastery: Record<string, { correct: number; attempts: number; lastAnswered?: string }>;
  sessions: SyncedQuizSession[];
  correctAnswers: number;
  totalAnswers: number;
  quizAttempts: number;
  xp: number;
};

function client(): SupabaseClient | null {
  return supabase;
}

export function seoulDateKey(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function newEventId(): string {
  return crypto.randomUUID();
}

export async function createStudySession(id: string, mode: "learn" | "test"): Promise<void> {
  const db = client();
  if (!db) return;
  const { data: userData, error: userError } = await db.auth.getUser();
  if (userError) throw userError;
  if (!userData.user) return;
  const { error } = await db.from("study_sessions").insert({ id, user_id: userData.user.id, mode });
  if (error) throw error;
}

export async function completeStudySession(id: string): Promise<void> {
  const db = client();
  if (!db) return;
  const { error } = await db.from("study_sessions").update({ completed_at: new Date().toISOString() }).eq("id", id);
  if (error) throw error;
}

export async function setElementLearned(elementAtomicNumber: number, learned: boolean): Promise<void> {
  const db = client();
  if (!db) return;
  const { error } = await db.rpc("set_element_learned", { p_element_atomic_number: elementAtomicNumber, p_learned: learned });
  if (error) throw error;
}

export async function recordQuizAnswer({
  eventId,
  element,
  questionKind,
  answer,
  mode,
  sessionId,
}: {
  eventId: string;
  element: ElementData;
  questionKind: "symbolToName" | "nameToSymbol" | "numberToName";
  answer: string;
  mode: "learn" | "test";
  sessionId?: string;
}): Promise<{ isCorrect: boolean; xpAwarded: number } | null> {
  const db = client();
  if (!db) return null;
  const { data, error } = await db.rpc("record_quiz_answer", {
    p_event_id: eventId,
    p_element_atomic_number: element.number,
    p_question_kind: questionKind,
    p_submitted_answer: answer,
    p_mode: mode,
    p_activity_date: seoulDateKey(),
    p_session_id: sessionId ?? null,
  });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  return row ? { isCorrect: Boolean(row.is_correct), xpAwarded: Number(row.xp_awarded ?? 0) } : null;
}

export async function loadRemoteLearningState(): Promise<RemoteLearningState | null> {
  const db = client();
  if (!db) return null;
  const [progressResult, sessionsResult, xpResult] = await Promise.all([
    db.from("user_progress").select("element_atomic_number,status,correct_count,incorrect_count,updated_at").limit(118),
    db.from("study_sessions").select("id,mode,started_at,completed_at,question_count,correct_count,xp_earned").order("started_at", { ascending: false }).limit(200),
    db.from("xp_transactions").select("amount").order("created_at", { ascending: false }).limit(2000),
  ]);
  if (progressResult.error) throw progressResult.error;
  if (sessionsResult.error) throw sessionsResult.error;
  if (xpResult.error) throw xpResult.error;

  const progress = progressResult.data ?? [];
  const sessions = sessionsResult.data ?? [];
  const xpTransactions = xpResult.data ?? [];
  const hasData = progress.length > 0 || sessions.length > 0 || xpTransactions.length > 0;
  if (!hasData) return { hasData: false, learned: [], wrong: [], mastery: {}, sessions: [], correctAnswers: 0, totalAnswers: 0, quizAttempts: 0, xp: 0 };

  const learned = progress.filter((row) => row.status === "mastered").map((row) => row.element_atomic_number);
  const wrong = progress.filter((row) => row.status === "review").map((row) => row.element_atomic_number);
  const mastery = Object.fromEntries(progress.map((row) => [String(row.element_atomic_number), {
    correct: row.correct_count,
    attempts: row.correct_count + row.incorrect_count,
    lastAnswered: row.updated_at ? seoulDateKey(new Date(row.updated_at)) : undefined,
  }]));
  const completedSessions = sessions.filter((row) => row.question_count > 0);
  const syncedSessions: SyncedQuizSession[] = completedSessions.map((row) => ({
    id: row.id,
    date: seoulDateKey(new Date(row.started_at)),
    score: row.correct_count,
    total: row.question_count,
    learned: row.correct_count,
    mode: row.mode === "test" ? "test" : "learn",
    xp: row.xp_earned,
  }));
  const correctAnswers = progress.reduce((sum, row) => sum + row.correct_count, 0);
  const totalAnswers = progress.reduce((sum, row) => sum + row.correct_count + row.incorrect_count, 0);
  return {
    hasData: true,
    learned,
    wrong,
    mastery,
    sessions: syncedSessions.reverse(),
    correctAnswers,
    totalAnswers,
    quizAttempts: completedSessions.length,
    xp: xpTransactions.reduce((sum, row) => sum + row.amount, 0),
  };
}
