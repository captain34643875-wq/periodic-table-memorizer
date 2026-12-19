import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { REVIEW_SCHEMA } from "./review.ts";
import {
  GUEST_STORAGE_KEY,
  LEGACY_SNAPSHOT_KEY,
  LEGACY_STORAGE_KEY,
  MIGRATION_KEY,
  LEGACY_OWNER,
  USER_STORAGE_PREFIX,
  clearLegacySnapshot,
  clearOwnedStore,
  createOwnerGate,
  isValidOwnerId,
  migrateLegacyStorage,
  ownerKey,
  readLegacyAdoptable,
  readMigrationRecord,
  readOwnedStore,
  readOwnedStoreResult,
  recordLegacyDecision,
  writeOwnedStore,
  type MigrationRecord,
  type StorageLike,
} from "./localStore.ts";

class MemoryStorage implements StorageLike {
  items: Map<string, string>;
  failGet = false;
  failSet = false;
  failRemove = false;

  constructor(initial: Record<string, string> = {}) {
    this.items = new Map(Object.entries(initial));
  }

  getItem(key: string) {
    if (this.failGet) throw new Error("blocked");
    return this.items.has(key) ? this.items.get(key)! : null;
  }

  setItem(key: string, value: string) {
    if (this.failSet) throw new Error("QuotaExceededError");
    this.items.set(key, value);
  }

  removeItem(key: string) {
    if (this.failRemove) throw new Error("blocked");
    this.items.delete(key);
  }

  copy() {
    const next = new MemoryStorage();
    for (const [key, value] of this.items) next.items.set(key, value);
    return next;
  }
}

type AnyState = { ownerId: string } & Record<string, unknown>;

function stateOf(ownerId: string, extra: Record<string, unknown> = {}): AnyState {
  return {
    ownerId,
    learned: [],
    wrong: [],
    quizAttempts: 0,
    correctAnswers: 0,
    totalAnswers: 0,
    sessions: [],
    studyDays: [],
    settings: { language: "ko" },
    mastery: {},
    xp: 0,
    achievements: [],
    review: {},
    reviewSchema: REVIEW_SCHEMA.version,
    ...extra,
  };
}

const legacyRaw = JSON.stringify({
  learned: [1, 2, 3],
  wrong: [8],
  quizAttempts: 2,
  correctAnswers: 3,
  totalAnswers: 4,
  sessions: [{ id: "s1", date: "2026-12-01", score: 3, total: 3, learned: 3 }],
  studyDays: [{ date: "2026-12-01", learned: 3 }],
  settings: { language: "ko" },
  mastery: { "1": { correct: 2, attempts: 2 } },
  xp: 45,
  achievements: ["first"],
  review: {},
  reviewSchema: REVIEW_SCHEMA.version,
});

function legacyStorage(raw = legacyRaw) {
  return new MemoryStorage({ [LEGACY_STORAGE_KEY]: raw });
}

describe("1. 원본 v2 문자열 보존", () => {
  it("마이그레이션 후 원본 키 문자열이 그대로 남는다", () => {
    const storage = legacyStorage();
    const result = migrateLegacyStorage(storage, "2026-12-19T00:00:00.000Z");
    assert.equal(result.status, "copied");
    assert.equal(storage.getItem(LEGACY_STORAGE_KEY), legacyRaw);
    assert.equal(storage.getItem(LEGACY_SNAPSHOT_KEY), legacyRaw);
    const record = readMigrationRecord(storage);
    assert.equal(record?.schema, 1);
    assert.equal(record?.status, "copied");
    assert.equal(record?.sourceLength, legacyRaw.length);
  });

  it("다시 실행해도 원본과 사본을 바꾸지 않는다", () => {
    const storage = legacyStorage();
    migrateLegacyStorage(storage, "2026-12-19T00:00:00.000Z");
    const before = storage.copy();
    const result = migrateLegacyStorage(storage, "2026-12-19T00:05:00.000Z");
    assert.equal(result.status, "already");
    assert.equal(storage.getItem(LEGACY_STORAGE_KEY), before.getItem(LEGACY_STORAGE_KEY));
    assert.equal(storage.getItem(LEGACY_SNAPSHOT_KEY), before.getItem(LEGACY_SNAPSHOT_KEY));
    assert.equal(storage.getItem(MIGRATION_KEY), before.getItem(MIGRATION_KEY));
  });

  it("원본 키가 없으면 empty만 기록한다", () => {
    const storage = new MemoryStorage();
    const result = migrateLegacyStorage(storage, "2026-12-19T00:00:00.000Z");
    assert.equal(result.status, "empty");
    assert.equal(storage.getItem(LEGACY_STORAGE_KEY), null);
    assert.equal(storage.getItem(LEGACY_SNAPSHOT_KEY), null);
    assert.equal(readMigrationRecord(storage)?.status, "empty");
  });

  it("원본이 복사 후 바뀌면 사본을 덮어쓰지 않고 sourceChanged를 남긴다", () => {
    const storage = legacyStorage();
    migrateLegacyStorage(storage, "2026-12-19T00:00:00.000Z");
    storage.setItem(LEGACY_STORAGE_KEY, "{\"changed\":true}");
    const result = migrateLegacyStorage(storage, "2026-12-19T00:10:00.000Z");
    assert.equal(result.status, "source-changed");
    assert.equal(storage.getItem(LEGACY_SNAPSHOT_KEY), legacyRaw);
    assert.equal(readMigrationRecord(storage)?.sourceChanged, true);
    assert.equal(storage.getItem(LEGACY_STORAGE_KEY), "{\"changed\":true}");
  });

  it("원본 복사 실패 뒤 재시도하면 복사된다", () => {
    const storage = legacyStorage();
    storage.failSet = true;
    const failed = migrateLegacyStorage(storage, "2026-12-19T00:00:00.000Z");
    assert.equal(failed.status, "failed");
    assert.equal(storage.getItem(LEGACY_STORAGE_KEY), legacyRaw);
    assert.equal(storage.getItem(LEGACY_SNAPSHOT_KEY), null);
    storage.failSet = false;
    const retried = migrateLegacyStorage(storage, "2026-12-19T00:01:00.000Z");
    assert.equal(retried.status, "copied");
    assert.equal(storage.getItem(LEGACY_STORAGE_KEY), legacyRaw);
    assert.equal(storage.getItem(LEGACY_SNAPSHOT_KEY), legacyRaw);
  });
});

describe("2. 게스트 저장과 복원", () => {
  it("게스트 상태를 게스트 키에 저장하고 다시 읽는다", () => {
    const storage = new MemoryStorage();
    const guest = stateOf("guest", { learned: [1, 2], xp: 20 });
    assert.equal(writeOwnedStore(storage, guest), true);
    assert.ok(storage.getItem(GUEST_STORAGE_KEY)?.includes("\"ownerId\":\"guest\""));
    const loaded = readOwnedStore<AnyState>(storage, "guest");
    assert.deepEqual(loaded, guest);
  });

  it("rate: 저장소가 비어 있으면 empty를 돌려준다", () => {
    const storage = new MemoryStorage();
    assert.deepEqual(readOwnedStoreResult(storage, "guest"), { status: "empty" });
    assert.equal(readOwnedStore(storage, "guest"), null);
  });
});

describe("3. A 계정 → 로그아웃 → B 계정", () => {
  it("A 데이터는 게스트와 B 계정에 보이지 않는다", () => {
    const storage = new MemoryStorage();
    const userA = stateOf("user-a", { learned: [1, 2, 3], xp: 60 });
    writeOwnedStore(storage, userA);
    assert.deepEqual(readOwnedStore<AnyState>(storage, "user-a"), userA);
    assert.equal(readOwnedStore(storage, "guest"), null);
    assert.equal(readOwnedStore(storage, "user-b"), null);
    const guest = stateOf("guest", { learned: [8] });
    writeOwnedStore(storage, guest);
    assert.equal(readOwnedStore(storage, "guest")?.learned instanceof Array, true);
    assert.equal(readOwnedStore(storage, "user-a")?.learned instanceof Array, true);
    assert.deepEqual(readOwnedStore<AnyState>(storage, "user-a")?.learned, [1, 2, 3]);
  });

  it("다른 소유자 키에 들어 있는 값을 읽지 않는다", () => {
    const storage = new MemoryStorage();
    storage.setItem(`${USER_STORAGE_PREFIX}user-a`, JSON.stringify(stateOf("user-b", { learned: [5] })));
    assert.deepEqual(readOwnedStoreResult(storage, "user-a"), { status: "invalid" });
    assert.equal(readOwnedStore(storage, "user-a"), null);
  });
});

describe("4. B 계정 → A 계정 복귀", () => {
  it("A가 저장해 둔 기록을 그대로 복원한다", () => {
    const storage = new MemoryStorage();
    const userA = stateOf("user-a", { learned: [1, 2, 3], xp: 60, sessions: [{ id: "a1" }] });
    const userB = stateOf("user-b", { learned: [10], xp: 5, sessions: [{ id: "b1" }] });
    writeOwnedStore(storage, userA);
    writeOwnedStore(storage, userB);
    assert.deepEqual(readOwnedStore<AnyState>(storage, "user-b"), userB);
    assert.deepEqual(readOwnedStore<AnyState>(storage, "user-a"), userA);
    assert.notEqual(ownerKey("user-a"), ownerKey("user-b"));
  });
});

describe("5. 게스트와 계정 분리", () => {
  it("한쪽에 저장해도 다른 쪽 값이 바뀌지 않는다", () => {
    const storage = new MemoryStorage();
    const guest = stateOf("guest", { learned: [1], xp: 2 });
    const user = stateOf("user-a", { learned: [2], xp: 10 });
    writeOwnedStore(storage, guest);
    writeOwnedStore(storage, user);
    writeOwnedStore(storage, { ...guest, learned: [1, 3] });
    assert.deepEqual(readOwnedStore<AnyState>(storage, "user-a"), user);
    assert.deepEqual(readOwnedStore<AnyState>(storage, "guest")?.learned, [1, 3]);
  });

  it("ownerId가 없는 값이나 잘못된 소유자 값은 저장하지 않는다", () => {
    const storage = new MemoryStorage();
    assert.equal(writeOwnedStore(storage, { ownerId: LEGACY_OWNER } as AnyState), false);
    assert.equal(writeOwnedStore(storage, { ownerId: "" } as AnyState), false);
    assert.equal(writeOwnedStore(storage, {} as unknown as AnyState), false);
    assert.equal(storage.items.size, 0);
    assert.equal(isValidOwnerId("guest"), true);
    assert.equal(isValidOwnerId("3f1b7c2e-1a2b-4c3d-9e8f-1234567890ab"), true);
    assert.equal(isValidOwnerId(LEGACY_OWNER), false);
    assert.throws(() => ownerKey(LEGACY_OWNER));
  });

  it("reset용 지우기는 그 소유자 키만 지운다", () => {
    const storage = new MemoryStorage();
    writeOwnedStore(storage, stateOf("guest", { learned: [1] }));
    writeOwnedStore(storage, stateOf("user-a", { learned: [2] }));
    assert.equal(clearOwnedStore(storage, "user-a"), true);
    assert.equal(readOwnedStore(storage, "user-a"), null);
    assert.deepEqual(readOwnedStore<AnyState>(storage, "guest")?.learned, [1]);
  });
});

describe("6. 재시작 후 소유권", () => {
  it("같은 저장소를 다시 열어도 ownerId가 유지된다", () => {
    const storage = new MemoryStorage();
    writeOwnedStore(storage, stateOf("user-a", { learned: [1, 2] }));
    const restarted = storage.copy();
    const loaded = readOwnedStore<AnyState>(restarted, "user-a");
    assert.equal(loaded?.ownerId, "user-a");
    assert.deepEqual(loaded?.learned, [1, 2]);
  });
});

describe("7. 인증 이벤트 중복과 비동기 경쟁", () => {
  it("새 토큰이 생기면 늦게 도착한 이전 토큰은 현재가 아니다", () => {
    const gate = createOwnerGate();
    const first = gate.begin("user-a");
    const second = gate.begin("user-b");
    assert.equal(gate.isCurrent(first), false);
    assert.equal(gate.isCurrent(second), true);
    assert.equal(gate.currentOwner(), "user-b");
  });

  it("같은 소유자의 중복 실행은 마지막 토큰만 남고 결과가 같다", () => {
    const gate = createOwnerGate();
    const first = gate.begin("user-a");
    const second = gate.begin("user-a");
    assert.equal(gate.isCurrent(first), false);
    assert.equal(gate.isCurrent(second), true);
    assert.equal(gate.currentOwner(), "user-a");
    assert.equal(gate.isCurrent(null), false);
  });

  it("게스트로 전환하면 계정 토큰은 폐기된다", () => {
    const gate = createOwnerGate();
    const account = gate.begin("user-a");
    const guest = gate.begin("guest");
    assert.equal(gate.isCurrent(account), false);
    assert.equal(gate.isCurrent(guest), true);
  });
});

describe("8. 저장 실패·용량 초과·읽기 실패", () => {
  it("읽기가 막혀도 예외 없이 안전한 값을 돌려준다", () => {
    const storage = new MemoryStorage();
    storage.failGet = true;
    assert.equal(readOwnedStore(storage, "guest"), null);
    assert.deepEqual(readOwnedStoreResult(storage, "guest"), { status: "unreadable" });
    const result = migrateLegacyStorage(storage, "2026-12-19T00:00:00.000Z");
    assert.equal(result.status, "failed");
    assert.deepEqual(readLegacyAdoptable(storage), { ok: false, reason: "unreadable" });
  });

  it("용량 초과로 저장하지 못하면 false를 돌려주고 기존 값을 지킨다", () => {
    const storage = new MemoryStorage();
    const before = stateOf("guest", { learned: [1] });
    writeOwnedStore(storage, before);
    storage.failSet = true;
    assert.equal(writeOwnedStore(storage, stateOf("guest", { learned: [1, 2, 3] })), false);
    storage.failSet = false;
    assert.deepEqual(readOwnedStore<AnyState>(storage, "guest"), before);
  });

  it("마이그레이션 중 저장 실패는 failed만 남기고 원본을 지킨다", () => {
    const storage = legacyStorage();
    storage.failSet = true;
    const result = migrateLegacyStorage(storage, "2026-12-19T00:00:00.000Z");
    assert.equal(result.status, "failed");
    assert.equal(storage.getItem(LEGACY_STORAGE_KEY), legacyRaw);
    assert.equal(storage.getItem(LEGACY_SNAPSHOT_KEY), null);
    assert.equal(storage.items.has(MIGRATION_KEY), false);
  });

  it("저장소에 값이 없을 때 지우기 실패도 예외를 던지지 않는다", () => {
    const storage = new MemoryStorage();
    storage.failRemove = true;
    assert.equal(clearOwnedStore(storage, "guest"), false);
    assert.equal(clearLegacySnapshot(storage), false);
  });
});

describe("9. 미래 schema와 손상 데이터", () => {
  it("미래 schema 원본도 문자열 그대로 복사하지만 게스트 채택은 막는다", () => {
    const future = JSON.stringify({ learned: [1], reviewSchema: REVIEW_SCHEMA.version + 1 });
    const storage = legacyStorage(future);
    const result = migrateLegacyStorage(storage, "2026-12-19T00:00:00.000Z");
    assert.equal(result.status, "copied");
    assert.equal(storage.getItem(LEGACY_STORAGE_KEY), future);
    assert.equal(storage.getItem(LEGACY_SNAPSHOT_KEY), future);
    assert.deepEqual(readLegacyAdoptable(storage), { ok: false, reason: "future-schema" });
  });

  it("손상된 원본도 그대로 복사하지만 게스트 채택은 막는다", () => {
    const corrupt = "{broken json";
    const storage = legacyStorage(corrupt);
    const result = migrateLegacyStorage(storage, "2026-12-19T00:00:00.000Z");
    assert.equal(result.status, "copied");
    assert.equal(storage.getItem(LEGACY_STORAGE_KEY), corrupt);
    assert.equal(storage.getItem(LEGACY_SNAPSHOT_KEY), corrupt);
    assert.deepEqual(readLegacyAdoptable(storage), { ok: false, reason: "corrupt" });
  });

  it("미래 schema 상태는 저장하지 않는다", () => {
    const storage = new MemoryStorage();
    const future = stateOf("guest", { reviewSchema: REVIEW_SCHEMA.version + 1 });
    assert.equal(writeOwnedStore(storage, future), false);
    assert.equal(storage.items.size, 0);
  });

  it("손상된 소유자 저장소는 읽지 않고 덮어쓰지도 않는다", () => {
    const storage = legacyStorage();
    migrateLegacyStorage(storage, "2026-12-19T00:00:00.000Z");
    storage.setItem(GUEST_STORAGE_KEY, "{broken");
    assert.deepEqual(readOwnedStoreResult(storage, "guest"), { status: "invalid" });
    const adopt = readLegacyAdoptable(storage);
    assert.equal(adopt.ok, false);
    if (!adopt.ok) assert.equal(adopt.reason, "guest-exists");
    assert.equal(storage.getItem(GUEST_STORAGE_KEY), "{broken");
  });
});

describe("기존 기록 처리 선택", () => {
  it("게스트에 이미 학습 기록이 있으면 채택하지 않는다", () => {
    const storage = legacyStorage();
    migrateLegacyStorage(storage, "2026-12-19T00:00:00.000Z");
    writeOwnedStore(storage, stateOf("guest", { learned: [5], xp: 2 }));
    assert.deepEqual(readLegacyAdoptable(storage), { ok: false, reason: "guest-exists" });
  });

  it("게스트 키에 빈 상태만 있으면 채택할 수 있다", () => {
    const storage = legacyStorage();
    migrateLegacyStorage(storage, "2026-12-19T00:00:00.000Z");
    writeOwnedStore(storage, stateOf("guest"));
    const result = readLegacyAdoptable(storage);
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.raw, legacyRaw);
  });

  it("보관·삭제 결정을 migration 레코드에 남긴다", () => {
    const storage = legacyStorage();
    migrateLegacyStorage(storage, "2026-12-19T00:00:00.000Z");
    assert.equal(recordLegacyDecision(storage, "keep"), true);
    assert.equal(readMigrationRecord(storage)?.legacyDecision, "keep");
    assert.equal(clearLegacySnapshot(storage), true);
    assert.equal(storage.getItem(LEGACY_SNAPSHOT_KEY), null);
    assert.equal(storage.getItem(LEGACY_STORAGE_KEY), legacyRaw);
    const record = readMigrationRecord(storage) as MigrationRecord;
    assert.equal(record.status, "copied");
  });
});
