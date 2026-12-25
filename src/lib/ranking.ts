import { supabase } from "./supabase";

export type RankingPeriod = "all" | "week";

export type LeaderboardEntry = {
  rank: number;
  nickname: string;
  /** Total XP. Used for the level. */
  xp: number;
  /** XP earned in the selected period. Used for the ranking order and the score shown. */
  score: number;
  learned: number;
  isMe: boolean;
};

export type Leaderboard = {
  period: RankingPeriod;
  entries: LeaderboardEntry[];
  me: LeaderboardEntry | null;
};

/** The leaderboard function is missing on the server, or Supabase is not configured. */
export class RankingUnavailableError extends Error {
  constructor(message = "Leaderboard is not available.") {
    super(message);
    this.name = "RankingUnavailableError";
  }
}

/**
 * XP is split into levels. Each level needs 100 XP more than the one before:
 * Lv.1 = 0, Lv.2 = 100, Lv.3 = 300, Lv.4 = 600, ...
 */
export function levelForXp(xp: number) {
  const safe = Number.isFinite(xp) ? Math.max(0, Math.floor(xp)) : 0;
  let level = 1;
  let into = safe;
  while (into >= level * 100) {
    into -= level * 100;
    level += 1;
  }
  const need = level * 100;
  return { level, into, need, remaining: need - into, progress: Math.min(1, into / need) };
}

type LeaderboardRow = {
  rank: number | string;
  nickname: string;
  xp: number | string;
  score: number | string;
  learned: number | string;
  is_me: boolean;
};

function toEntry(row: LeaderboardRow): LeaderboardEntry {
  return {
    rank: Math.max(1, Math.trunc(Number(row.rank) || 0)),
    nickname: String(row.nickname ?? ""),
    xp: Math.max(0, Math.trunc(Number(row.xp) || 0)),
    score: Math.max(0, Math.trunc(Number(row.score) || 0)),
    learned: Math.max(0, Math.trunc(Number(row.learned) || 0)),
    isMe: Boolean(row.is_me),
  };
}

export async function loadLeaderboard(period: RankingPeriod, limit = 50): Promise<Leaderboard> {
  if (!supabase) throw new RankingUnavailableError("Supabase is not configured.");
  const safeLimit = Math.min(100, Math.max(1, Math.trunc(limit)));
  const { data, error } = await supabase.rpc("get_leaderboard", {
    p_period: period,
    p_limit: safeLimit,
  });
  if (error) {
    const code = (error as { code?: string }).code ?? "";
    const missing = code === "PGRST202" || code === "42883" || /could not find the function|function .* does not exist|schema cache/i.test(error.message);
    if (missing) throw new RankingUnavailableError(error.message);
    throw error;
  }
  const rows = ((data ?? []) as LeaderboardRow[]).map(toEntry).filter((entry) => entry.nickname && entry.rank > 0);
  const me = rows.find((entry) => entry.isMe) ?? null;
  const entries = rows.filter((entry) => entry.rank <= safeLimit).sort((a, b) => a.rank - b.rank);
  return { period, entries, me };
}
