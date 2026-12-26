import { isSupabaseConfigured, supabase } from "./supabase";

export type AdminMember = {
  id: string;
  nickname: string;
  avatarUrl: string | null;
  publicLeaderboard: boolean;
  createdAt: string;
  xp: number;
  learned: number;
};

type AdminMemberRow = {
  id: string;
  nickname: string;
  avatar_url: string | null;
  public_leaderboard: boolean;
  created_at: string;
  xp: number | string;
  learned: number | string;
};

function requireClient() {
  if (!isSupabaseConfigured || !supabase) throw new Error("Supabase is not configured.");
  return supabase;
}

/** Admin only. Requires the admin_list_members migration. */
export async function loadAdminMembers(): Promise<AdminMember[]> {
  const client = requireClient();
  const { data, error } = await client.rpc("admin_list_members");
  if (error) throw error;
  return ((data ?? []) as AdminMemberRow[]).map((row) => ({
    id: row.id,
    nickname: row.nickname,
    avatarUrl: row.avatar_url,
    publicLeaderboard: Boolean(row.public_leaderboard),
    createdAt: row.created_at,
    xp: Number(row.xp) || 0,
    learned: Number(row.learned) || 0,
  }));
}

/** Admin only. Shows or hides a member on the public leaderboard. */
export async function setMemberPublic(userId: string, value: boolean): Promise<void> {
  const client = requireClient();
  const { data, error } = await client
    .from("profiles")
    .update({ public_leaderboard: value })
    .eq("id", userId)
    .select("id");
  if (error) throw error;
  if (!data || data.length === 0) throw new Error("Member was not updated.");
}
