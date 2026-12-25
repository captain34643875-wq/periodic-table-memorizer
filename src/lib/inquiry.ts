import { supabase } from "./supabase";

/** The owner inbox. Inquiries are emailed here, and this account can post notices. */
export const INQUIRY_EMAIL = "captain34643875@gmail.com";
export const ADMIN_EMAILS = [INQUIRY_EMAIL];

export function isAdminEmail(email?: string | null): boolean {
  const clean = email?.trim().toLowerCase() ?? "";
  return clean.length > 0 && ADMIN_EMAILS.includes(clean);
}

export type InquiryKind = "bug" | "other";

export type InquiryInput = {
  kind: InquiryKind;
  title: string;
  body: string;
  /** Email the user wants a reply to. Can be empty. */
  replyEmail: string;
  /** Email of the signed-in account, if any. */
  accountEmail?: string | null;
};

export type InquiryResult = {
  emailed: boolean;
  saved: boolean;
};

export type SentInquiry = {
  id: string;
  kind: InquiryKind;
  title: string;
  body: string;
  createdAt: string;
};

export const INQUIRY_TITLE_MAX = 100;
export const INQUIRY_BODY_MIN = 5;
export const INQUIRY_BODY_MAX = 3000;

/**
 * Web3Forms access key for the owner inbox. The key is public by design: it
 * can only send mail to the address that created it. Set it in the project
 * secrets as VITE_WEB3FORMS_ACCESS_KEY.
 */
const WEB3FORMS_ACCESS_KEY = (import.meta.env.VITE_WEB3FORMS_ACCESS_KEY ?? "").trim();
export const WEB3FORMS_ENDPOINT = "https://api.web3forms.com/submit";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}

function kindLabel(kind: InquiryKind): string {
  return kind === "bug" ? "버그 제보" : "기타 문의";
}

export function isEmailDeliveryConfigured(): boolean {
  return WEB3FORMS_ACCESS_KEY.length > 0;
}

async function sendInquiryEmail(input: InquiryInput): Promise<boolean> {
  const title = input.title.trim();
  const body = input.body.trim();
  const replyEmail = input.replyEmail.trim();
  const payload = {
    access_key: WEB3FORMS_ACCESS_KEY,
    subject: `[Memorium] ${kindLabel(input.kind)}: ${title}`,
    from_name: "Memorium 문의",
    ...(replyEmail ? { email: replyEmail, replyto: replyEmail } : {}),
    "문의 유형": kindLabel(input.kind),
    "제목": title,
    "내용": body,
    "답장 받을 이메일": replyEmail || "입력 안 함",
    "계정 이메일": input.accountEmail?.trim() || "비로그인",
    "앱 버전": "1.0.0",
    "접속 환경": typeof navigator !== "undefined" ? navigator.userAgent : "unknown",
    "보낸 시각": new Date().toLocaleString("ko-KR", { timeZone: "Asia/Seoul" }),
  };

  try {
    const response = await fetch(WEB3FORMS_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) return false;
    const data = (await response.json().catch(() => null)) as { success?: string | boolean } | null;
    if (!data) return false;
    return data.success === true || data.success === "true";
  } catch {
    return false;
  }
}

async function saveInquiry(input: InquiryInput): Promise<boolean> {
  if (!supabase) return false;
  try {
    const { error } = await supabase.from("inquiries").insert({
      kind: input.kind,
      title: input.title.trim(),
      body: input.body.trim(),
      contact_email: input.replyEmail.trim() || null,
      account_email: input.accountEmail?.trim() || null,
      app_version: "1.0.0",
      client: typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 300) : null,
    });
    return !error;
  } catch {
    return false;
  }
}

type SentInquiryRow = {
  id: string;
  kind: string;
  title: string;
  body: string;
  created_at: string;
};

/**
 * Loads the inquiries sent by this account. The user id filter is explicit so
 * the owner account sees only their own messages in this list as well.
 */
export async function loadMyInquiries(userId: string): Promise<SentInquiry[]> {
  if (!supabase || !userId) return [];
  const { data, error } = await supabase
    .from("inquiries")
    .select("id, kind, title, body, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw error;
  return ((data ?? []) as SentInquiryRow[]).map((row) => ({
    id: row.id,
    kind: row.kind === "other" ? "other" : "bug",
    title: row.title,
    body: row.body,
    createdAt: row.created_at,
  }));
}

/**
 * Sends the inquiry to the owner inbox and keeps a copy in the `inquiries`
 * table when Supabase is available. Either channel can succeed on its own.
 */
export async function submitInquiry(input: InquiryInput): Promise<InquiryResult> {
  const [emailed, saved] = await Promise.all([sendInquiryEmail(input), saveInquiry(input)]);
  return { emailed, saved };
}
