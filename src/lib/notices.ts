import { isSupabaseConfigured, supabase } from "./supabase";

export type Notice = {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
};

export type NoticeDraft = {
  title: string;
  body: string;
  pinned: boolean;
};

export const NOTICE_TITLE_MAX = 100;
export const NOTICE_BODY_MAX = 3000;

const LOCAL_KEY = "periodic-table-memorizer:notices:v1";

type NoticeRow = {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
  created_at: string;
  updated_at: string;
};

/** True when notices live in Supabase. Otherwise they stay on this device. */
export function isServerNotices(): boolean {
  return isSupabaseConfigured && supabase !== null;
}

function toNotice(row: NoticeRow): Notice {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    pinned: Boolean(row.pinned),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function sortNotices(list: Notice[]): Notice[] {
  return [...list].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

function cleanDraft(draft: NoticeDraft): NoticeDraft {
  const title = draft.title.trim();
  const body = draft.body.trim();
  if (!title || title.length > NOTICE_TITLE_MAX) throw new Error("Invalid notice title.");
  if (!body || body.length > NOTICE_BODY_MAX) throw new Error("Invalid notice body.");
  return { title, body, pinned: Boolean(draft.pinned) };
}

function readLocal(): Notice[] {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return sortNotices(
      parsed
        .filter((item): item is Notice => Boolean(item) && typeof item === "object")
        .map((item) => ({
          id: String(item.id ?? ""),
          title: String(item.title ?? ""),
          body: String(item.body ?? ""),
          pinned: Boolean(item.pinned),
          createdAt: String(item.createdAt ?? new Date().toISOString()),
          updatedAt: String(item.updatedAt ?? item.createdAt ?? new Date().toISOString()),
        }))
        .filter((item) => item.id && item.title && item.body),
    );
  } catch {
    return [];
  }
}

function writeLocal(list: Notice[]) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(list));
  } catch {
    /* 저장이 막혀도 화면은 계속 동작한다. */
  }
}

const SELECT_COLUMNS = "id, title, body, pinned, created_at, updated_at";

export async function loadNotices(): Promise<Notice[]> {
  if (!isServerNotices()) return readLocal();
  const { data, error } = await supabase!
    .from("notices")
    .select(SELECT_COLUMNS)
    .order("pinned", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return ((data ?? []) as NoticeRow[]).map(toNotice);
}

export async function createNotice(draft: NoticeDraft): Promise<Notice> {
  const clean = cleanDraft(draft);
  if (!isServerNotices()) {
    const now = new Date().toISOString();
    const notice: Notice = {
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      ...clean,
      createdAt: now,
      updatedAt: now,
    };
    writeLocal(sortNotices([notice, ...readLocal()]));
    return notice;
  }
  const { data, error } = await supabase!
    .from("notices")
    .insert({ title: clean.title, body: clean.body, pinned: clean.pinned })
    .select(SELECT_COLUMNS)
    .single();
  if (error) throw error;
  return toNotice(data as NoticeRow);
}

export async function updateNotice(id: string, draft: NoticeDraft): Promise<Notice> {
  const clean = cleanDraft(draft);
  if (!isServerNotices()) {
    const now = new Date().toISOString();
    const list = readLocal();
    const current = list.find((notice) => notice.id === id);
    if (!current) throw new Error("Notice not found.");
    const updated: Notice = { ...current, ...clean, updatedAt: now };
    writeLocal(sortNotices(list.map((notice) => (notice.id === id ? updated : notice))));
    return updated;
  }
  const { data, error } = await supabase!
    .from("notices")
    .update({ title: clean.title, body: clean.body, pinned: clean.pinned, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select(SELECT_COLUMNS)
    .single();
  if (error) throw error;
  return toNotice(data as NoticeRow);
}

export async function deleteNotice(id: string): Promise<void> {
  if (!isServerNotices()) {
    writeLocal(readLocal().filter((notice) => notice.id !== id));
    return;
  }
  const { data, error } = await supabase!.from("notices").delete().eq("id", id).select("id");
  if (error) throw error;
  // RLS는 권한이 없을 때 오류 대신 0건 삭제로 끝난다. 삭제 여부를 확인한다.
  if (!data || data.length === 0) throw new Error("Notice was not deleted.");
}
