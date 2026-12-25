/**
 * 로컬 학습 데이터 소유권 분리 저장소.
 *
 * 규칙:
 * - 원본 키(periodic-table-memorizer:v2)는 읽기만 한다. 쓰기·삭제는 하지 않는다.
 * - 소유자별 키(guest, user:<uuid>)의 값에는 ownerId를 기록하고, 읽을 때 키의 소유자와
 *   값의 ownerId가 다르면 읽지 않는다. 쓸 때도 ownerId가 유효한 소유자일 때만 쓴다.
 * - 로컬 저장소 접근이 막히거나 용량이 부족해도 예외를 밖으로 던지지 않는다.
 * - React에 의존하지 않는다. Node 테스트에서 그대로 실행한다.
 */

import { REVIEW_SCHEMA } from "./review.ts";

export const LEGACY_STORAGE_KEY = "periodic-table-memorizer:v2";
export const GUEST_STORAGE_KEY = "periodic-table-memorizer:v2:guest";
export const USER_STORAGE_PREFIX = "periodic-table-memorizer:v2:user:";
export const LEGACY_SNAPSHOT_KEY = "periodic-table-memorizer:v2:legacy-unknown";
export const MIGRATION_KEY = "periodic-table-memorizer:v2:migration";
export const LEGACY_OWNER = "legacy-unknown";
export const GUEST_OWNER = "guest";
export const MIGRATION_SCHEMA = 1;

export type StorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type LegacyDecision = "adopt" | "keep" | "delete";
export type MigrationStatus = "copied" | "empty" | "failed";

export type MigrationRecord = {
  schema: number;
  status: MigrationStatus;
  copiedAt: string;
  sourceLength: number;
  sourceChanged?: boolean;
  legacyDecision?: LegacyDecision;
};

export type MigrationResult = {
  status: "already" | "copied" | "empty" | "failed" | "source-changed" | "blocked";
  record: MigrationRecord | null;
};

export type LegacyAdoptBlockReason =
  | "no-snapshot"
  | "corrupt"
  | "future-schema"
  | "guest-exists"
  | "unreadable";

export type LegacyAdoptResult =
  | { ok: true; raw: string; data: Record<string, unknown> }
  | { ok: false; reason: LegacyAdoptBlockReason };

export type OwnedReadResult<T> =
  | { status: "ok"; state: T }
  | { status: "empty" }
  | { status: "invalid" }
  | { status: "unreadable" };

export type OwnerToken = { id: number; ownerId: string };

export type OwnerGate = {
  begin(ownerId: string): OwnerToken;
  isCurrent(token: OwnerToken | null | undefined): boolean;
  currentOwner(): string | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** 브라우저 저장소에 접근한다. 차단된 환경이면 null. */
export function browserStorage(): StorageLike | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

const USER_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

/** "guest" 또는 계정 uuid만 소유자로 허용한다. legacy-unknown은 저장소 소유자가 아니다. */
export function isValidOwnerId(ownerId: unknown): ownerId is string {
  if (typeof ownerId !== "string") return false;
  if (ownerId === GUEST_OWNER) return true;
  return ownerId !== LEGACY_OWNER && USER_ID.test(ownerId);
}

/** 소유자 키를 돌려준다. 허용되지 않은 소유자면 예외를 던진다. */
export function ownerKey(ownerId: string): string {
  if (!isValidOwnerId(ownerId)) throw new Error("Invalid owner id.");
  return ownerId === GUEST_OWNER ? GUEST_STORAGE_KEY : `${USER_STORAGE_PREFIX}${ownerId}`;
}

export function hasLearningData(state: Record<string, unknown>): boolean {
  const hasItems = (value: unknown) => Array.isArray(value) && value.length > 0;
  const hasCount = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value > 0;
  const hasEntries = (value: unknown) => isRecord(value) && Object.keys(value).length > 0;
  return (
    hasItems(state.learned) ||
    hasItems(state.wrong) ||
    hasItems(state.sessions) ||
    hasItems(state.studyDays) ||
    hasItems(state.achievements) ||
    hasCount(state.xp) ||
    hasCount(state.quizAttempts) ||
    hasCount(state.correctAnswers) ||
    hasCount(state.totalAnswers) ||
    hasEntries(state.mastery) ||
    hasEntries(state.review) ||
    (isRecord(state.reviewDay) && (hasItems(state.reviewDay.answered) || hasItems(state.reviewDay.targets)))
  );
}

function parseOwnedState(raw: string, expectedOwnerId: string): Record<string, unknown> | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(parsed)) return null;
  if (parsed.ownerId !== expectedOwnerId) return null;
  return parsed;
}

/** 소유자 키의 값을 읽고 소유자를 검증한다. 저장소 상태를 구분해서 돌려준다. */
export function readOwnedStoreResult<T = Record<string, unknown>>(
  storage: StorageLike,
  ownerId: string,
): OwnedReadResult<T> {
  if (!isValidOwnerId(ownerId)) return { status: "invalid" };
  let raw: string | null;
  try {
    raw = storage.getItem(ownerKey(ownerId));
  } catch {
    return { status: "unreadable" };
  }
  if (raw === null) return { status: "empty" };
  const parsed = parseOwnedState(raw, ownerId);
  if (!parsed) return { status: "invalid" };
  return { status: "ok", state: parsed as T };
}

/** 소유자가 맞는 값만 돌려준다. 없거나 손상·불일치면 null. */
export function readOwnedStore<T = Record<string, unknown>>(
  storage: StorageLike,
  ownerId: string,
): T | null {
  const result = readOwnedStoreResult<T>(storage, ownerId);
  return result.status === "ok" ? result.state : null;
}

/**
 * 소유자 키에만 저장한다. state.ownerId가 유효하지 않거나, 미래 schema이거나,
 * 저장소 접근·용량 문제가 있으면 저장하지 않고 false를 돌려준다.
 */
export function writeOwnedStore(storage: StorageLike, state: { ownerId: string } & Record<string, unknown>): boolean {
  if (!isRecord(state)) return false;
  if (!isValidOwnerId(state.ownerId)) return false;
  const schema = state.reviewSchema;
  if (typeof schema === "number" && Number.isFinite(schema) && schema > REVIEW_SCHEMA.version) return false;
  try {
    storage.setItem(ownerKey(state.ownerId), JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

/** reset·계정 삭제 때 그 소유자의 저장소만 지운다. */
export function clearOwnedStore(storage: StorageLike, ownerId: string): boolean {
  if (!isValidOwnerId(ownerId)) return false;
  try {
    storage.removeItem(ownerKey(ownerId));
    return true;
  } catch {
    return false;
  }
}

/** migration 레코드를 읽는다. 손상·미지 형식은 null로 본다. */
export function readMigrationRecord(storage: StorageLike): MigrationRecord | null {
  let raw: string | null;
  try {
    raw = storage.getItem(MIGRATION_KEY);
  } catch {
    return null;
  }
  if (raw === null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(parsed) || typeof parsed.schema !== "number") return null;
  if (parsed.schema !== MIGRATION_SCHEMA) {
    return parsed as unknown as MigrationRecord;
  }
  if (parsed.status !== "copied" && parsed.status !== "empty" && parsed.status !== "failed") return null;
  return parsed as unknown as MigrationRecord;
}

function writeRecord(storage: StorageLike, record: MigrationRecord): boolean {
  try {
    storage.setItem(MIGRATION_KEY, JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}

export function recordLegacyDecision(storage: StorageLike, decision: LegacyDecision): boolean {
  const record = readMigrationRecord(storage);
  if (!record || record.schema !== MIGRATION_SCHEMA) return false;
  return writeRecord(storage, { ...record, legacyDecision: decision });
}

/** legacy-unknown 사본만 지운다. 원본 키는 절대 지우지 않는다. */
export function clearLegacySnapshot(storage: StorageLike): boolean {
  try {
    storage.removeItem(LEGACY_SNAPSHOT_KEY);
    return true;
  } catch {
    return false;
  }
}

/**
 * 앱 시작 시 1회 실행한다.
 * - 원본 문자열을 가공 없이 legacy-unknown에 복사하고 다시 읽어 같은지 확인한다.
 * - 실패하면 failed만 기록하고 다음 실행에서 재시도한다.
 * - 원본 키는 읽기만 한다.
 * - 이미 복사한 뒤 원본이 바뀌면 legacy-unknown을 덮어쓰지 않고 sourceChanged를 남긴다.
 */
export function migrateLegacyStorage(
  storage: StorageLike,
  now: string = new Date().toISOString(),
): MigrationResult {
  let record: MigrationRecord | null;
  try {
    record = readMigrationRecord(storage);
  } catch {
    return { status: "failed", record: null };
  }
  if (record && record.schema !== MIGRATION_SCHEMA) {
    return { status: "blocked", record };
  }

  if (record && (record.status === "copied" || record.status === "empty")) {
    let source: string | null;
    let snapshot: string | null;
    try {
      source = storage.getItem(LEGACY_STORAGE_KEY);
      snapshot = storage.getItem(LEGACY_SNAPSHOT_KEY);
    } catch {
      return { status: "failed", record };
    }
    if (source !== null && source !== snapshot) {
      const next: MigrationRecord = { ...record, sourceChanged: true };
      writeRecord(storage, next);
      return { status: "source-changed", record: next };
    }
    return { status: "already", record };
  }

  let source: string | null;
  try {
    source = storage.getItem(LEGACY_STORAGE_KEY);
  } catch {
    return { status: "failed", record };
  }

  const decision = record?.legacyDecision;
  const base = {
    schema: MIGRATION_SCHEMA,
    copiedAt: now,
    ...(decision ? { legacyDecision: decision } : {}),
  };

  if (source === null) {
    const next: MigrationRecord = { ...base, status: "empty", sourceLength: 0 };
    if (!writeRecord(storage, next)) return { status: "failed", record };
    return { status: "empty", record: next };
  }

  let wrote = false;
  try {
    storage.setItem(LEGACY_SNAPSHOT_KEY, source);
    wrote = true;
  } catch {
    wrote = false;
  }
  let verified: string | null = null;
  if (wrote) {
    try {
      verified = storage.getItem(LEGACY_SNAPSHOT_KEY);
    } catch {
      verified = null;
    }
  }
  if (!wrote || verified !== source) {
    const failed: MigrationRecord = { ...base, status: "failed", sourceLength: source.length };
    writeRecord(storage, failed);
    return { status: "failed", record: failed };
  }

  const next: MigrationRecord = { ...base, status: "copied", sourceLength: source.length };
  if (!writeRecord(storage, next)) {
    const failed: MigrationRecord = { ...base, status: "failed", sourceLength: source.length };
    writeRecord(storage, failed);
    return { status: "failed", record: failed };
  }
  return { status: "copied", record: next };
}

/**
 * 기존 기록을 게스트로 가져올 수 있는지 확인한다.
 * - 사본이 없거나, 읽을 수 없거나(손상), 미래 schema이거나, 게스트에 이미 학습 기록이 있으면 막는다.
 * - 게스트 키에 빈 상태만 있으면 가져올 수 있다. 게스트 값이 손상·불일치면 막는다.
 */
export function readLegacyAdoptable(storage: StorageLike): LegacyAdoptResult {
  let raw: string | null;
  try {
    raw = storage.getItem(LEGACY_SNAPSHOT_KEY);
  } catch {
    return { ok: false, reason: "unreadable" };
  }
  if (raw === null) return { ok: false, reason: "no-snapshot" };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, reason: "corrupt" };
  }
  if (!isRecord(parsed)) return { ok: false, reason: "corrupt" };
  if (
    typeof parsed.reviewSchema === "number" &&
    Number.isFinite(parsed.reviewSchema) &&
    parsed.reviewSchema > REVIEW_SCHEMA.version
  ) {
    return { ok: false, reason: "future-schema" };
  }

  let guestRaw: string | null;
  try {
    guestRaw = storage.getItem(GUEST_STORAGE_KEY);
  } catch {
    return { ok: false, reason: "unreadable" };
  }
  if (guestRaw !== null) {
    const guest = parseOwnedState(guestRaw, GUEST_OWNER);
    if (!guest || hasLearningData(guest)) return { ok: false, reason: "guest-exists" };
  }

  return { ok: true, raw, data: parsed };
}

/** 인증 전환 경쟁 조건 방지용 토큰. 마지막 begin의 토큰만 현재이다. */
export function createOwnerGate(): OwnerGate {
  let sequence = 0;
  let current: OwnerToken | null = null;
  return {
    begin(ownerId: string) {
      sequence += 1;
      current = { id: sequence, ownerId };
      return current;
    },
    isCurrent(token: OwnerToken | null | undefined) {
      return !!token && !!current && token.id === current.id && token.ownerId === current.ownerId;
    },
    currentOwner() {
      return current ? current.ownerId : null;
    },
  };
}
