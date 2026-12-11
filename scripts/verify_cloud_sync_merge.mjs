#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";
import ts from "typescript";

const rootDir = process.cwd();
const require = createRequire(import.meta.url);

const moduleCache = new Map();

function loadTsModule(relPath) {
  const absPath = path.resolve(rootDir, relPath);
  if (moduleCache.has(absPath)) {
    return moduleCache.get(absPath).exports;
  }

  const source = fs.readFileSync(absPath, "utf8");
  const transpiled = ts.transpileModule(source, {
    fileName: absPath,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  });

  const mod = { exports: {} };
  moduleCache.set(absPath, mod);

  const localRequire = (specifier) => {
    if (specifier.startsWith(".")) {
      const base = path.resolve(path.dirname(absPath), specifier);
      const candidates = [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts")];
      for (const candidate of candidates) {
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return loadTsModule(path.relative(rootDir, candidate));
        }
      }
    }
    if (specifier.startsWith("@/")) {
      const mapped = path.resolve(rootDir, specifier.slice(2));
      const candidates = [mapped, `${mapped}.ts`, `${mapped}.tsx`, path.join(mapped, "index.ts")];
      for (const candidate of candidates) {
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return loadTsModule(path.relative(rootDir, candidate));
        }
      }
    }
    return require(specifier);
  };

  const fn = vm.runInThisContext(
    `(function(exports, require, module, __filename, __dirname) {\n${transpiled.outputText}\n})`,
    { filename: absPath }
  );
  fn(mod.exports, localRequire, mod, absPath, path.dirname(absPath));
  return mod.exports;
}

const { normalizeTombstones } = loadTsModule("lib/storage/shared.ts");
const { mergeLearningBackupDataV2, mergeTombstones } = loadTsModule("lib/storage/merge.ts");
const {
  classifyCloudSyncStatus,
  evaluateOverwriteShrinkRisk,
  isDefinitiveStorageRejection,
} = loadTsModule("lib/storage/syncState.ts");

function makeEmptyBackup() {
  return {
    practiceDrafts: {},
    examDrafts: {},
    examResults: {},
    mistakes: [],
    vocabulary: [],
    favorites: [],
    highlights: {},
  };
}

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  [PASS] ${name}`);
}

console.log("Running V2 Cloud Sync & Merge Invariant Suite...");

test("examDrafts unions answers across devices and keeps stricter remainingSeconds", () => {
  const local = makeEmptyBackup();
  const cloud = makeEmptyBackup();

  local.examDrafts["exam-2024"] = {
    examId: "exam-2024",
    answers: { q1: "A", q2: "B", q3: "C" },
    remainingSeconds: 5400,
    focusedIndex: 2,
    updatedAt: "2026-12-10T10:00:00.000Z",
  };
  cloud.examDrafts["exam-2024"] = {
    examId: "exam-2024",
    answers: { q3: "D", q4: "A", q5: "B" },
    remainingSeconds: 4800,
    focusedIndex: 4,
    updatedAt: "2026-12-10T10:05:00.000Z",
  };

  const merged = mergeLearningBackupDataV2(local, cloud);
  const draft = merged.examDrafts["exam-2024"];
  assert.ok(draft, "merged exam draft must exist");
  assert.deepEqual(draft.answers, {
    q1: "A",
    q2: "B",
    q3: "D", // cloud is newer on overlapping q3
    q4: "A",
    q5: "B",
  });
  assert.equal(draft.remainingSeconds, 4800, "must take Math.min(remainingSeconds)");
  assert.equal(draft.focusedIndex, 4, "must take newer focusedIndex");
  assert.equal(draft.updatedAt, "2026-12-10T10:05:00.000Z");
});

test("examDrafts drops stale draft superseded by newer examResult", () => {
  const local = makeEmptyBackup();
  const cloud = makeEmptyBackup();

  local.examDrafts["exam-2023"] = {
    examId: "exam-2023",
    answers: { q1: "A" },
    remainingSeconds: 3000,
    focusedIndex: 0,
    updatedAt: "2026-12-10T09:00:00.000Z",
  };
  cloud.examResults["exam-2023"] = {
    examId: "exam-2023",
    examTitle: "2023 Test",
    score: 68,
    totalScore: 100,
    isPassed: true,
    durationSeconds: 3600,
    submittedAt: "2026-12-10T09:30:00.000Z",
    answers: { q1: { userAnswer: "A", isCorrect: true } },
  };

  const merged = mergeLearningBackupDataV2(local, cloud);
  assert.equal(merged.examDrafts["exam-2023"], undefined);
  assert.equal(merged.examResults["exam-2023"].score, 68);
});

test("vocabulary shorter newer translation wins over older longer translation", () => {
  const local = makeEmptyBackup();
  const cloud = makeEmptyBackup();

  cloud.vocabulary.push({
    word: "eloquent",
    phonetic: "/ˈeləkwənt/",
    translation: "雄辩的；有口才的；富有表现力的（旧的冗长释义）",
    context: "",
    addedAt: "2026-12-01T08:00:00.000Z",
    mastered: false,
    reviewCount: 2,
    lastReviewedAt: "2026-12-05T08:00:00.000Z",
  });
  local.vocabulary.push({
    word: "eloquent",
    phonetic: "/ˈeləkwənt/",
    translation: "雄辩的",
    context: "an eloquent speech",
    addedAt: "2026-12-03T08:00:00.000Z",
    mastered: true,
    reviewCount: 3,
    lastReviewedAt: "2026-12-10T08:00:00.000Z",
  });

  const merged = mergeLearningBackupDataV2(local, cloud);
  assert.equal(merged.vocabulary.length, 1);
  assert.equal(merged.vocabulary[0].translation, "雄辩的");
  assert.equal(merged.vocabulary[0].addedAt, "2026-12-01T08:00:00.000Z");
  assert.equal(merged.vocabulary[0].mastered, true);
  assert.equal(merged.vocabulary[0].reviewCount, 3);
});

test("prototype & constructor vocab tombstones prevent zombie resurrection while __proto__ is blocked", () => {
  const now = Date.now();
  const recentAdded = new Date(now - 60_000).toISOString();
  const recentDeleted = new Date(now - 10_000).toISOString();

  const normalized = normalizeTombstones(
    {
      vocabulary: {
        prototype: recentDeleted,
        constructor: recentDeleted,
        ["__proto__"]: recentDeleted,
      },
    },
    now
  );
  assert.equal(Object.prototype.hasOwnProperty.call(normalized.vocabulary, "prototype"), true);
  assert.equal(Object.prototype.hasOwnProperty.call(normalized.vocabulary, "constructor"), true);
  assert.equal(Object.prototype.hasOwnProperty.call(normalized.vocabulary, "__proto__"), false);

  const mergedTombs = mergeTombstones(normalized, {}, now);
  assert.equal(mergedTombs.vocabulary.prototype, recentDeleted);
  assert.equal(mergedTombs.vocabulary.constructor, recentDeleted);

  const local = makeEmptyBackup();
  local.tombstones = {
    vocabulary: {
      prototype: recentDeleted,
      constructor: recentDeleted,
    },
  };
  const cloud = makeEmptyBackup();
  cloud.vocabulary.push(
    {
      word: "prototype",
      phonetic: "",
      translation: "原型",
      context: "",
      addedAt: recentAdded,
      mastered: false,
      reviewCount: 0,
      lastReviewedAt: "",
    },
    {
      word: "constructor",
      phonetic: "",
      translation: "构造者",
      context: "",
      addedAt: recentAdded,
      mastered: false,
      reviewCount: 0,
      lastReviewedAt: "",
    },
    {
      word: "resilient",
      phonetic: "",
      translation: "有韧性的",
      context: "",
      addedAt: recentAdded,
      mastered: false,
      reviewCount: 0,
      lastReviewedAt: "",
    }
  );

  const merged = mergeLearningBackupDataV2(local, cloud);
  assert.deepEqual(
    merged.vocabulary.map((v) => v.word),
    ["resilient"]
  );
});

test("favorites preserves earliest addedAt while keeping newer note", () => {
  const local = makeEmptyBackup();
  const cloud = makeEmptyBackup();

  cloud.favorites.push({
    questionId: "q-101",
    examId: "exam-1",
    note: "old note",
    addedAt: "2026-11-01T10:00:00.000Z",
    updatedAt: "2026-11-02T10:00:00.000Z",
  });
  local.favorites.push({
    questionId: "q-101",
    examId: "exam-1",
    note: "updated note",
    addedAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-05T10:00:00.000Z",
  });

  const merged = mergeLearningBackupDataV2(local, cloud);
  assert.equal(merged.favorites.length, 1);
  assert.equal(merged.favorites[0].note, "updated note");
  assert.equal(merged.favorites[0].addedAt, "2026-11-01T10:00:00.000Z");
});

test("classifyCloudSyncStatus accurately distinguishes all 8 states", () => {
  const richSummary = { practiceAnsweredCount: 15, examsCount: 2, mistakesCount: 4 };
  const emptySummary = { practiceAnsweredCount: 0, examsCount: 0, mistakesCount: 0 };

  assert.equal(
    classifyCloudSyncStatus({ cloudInfo: { exists: false, error: "timeout" } }),
    "error"
  );
  assert.equal(
    classifyCloudSyncStatus({ cloudInfo: { exists: false } }),
    "no_cloud"
  );
  assert.equal(
    classifyCloudSyncStatus({ cloudInfo: { exists: true, isLegacyV1: true } }),
    "legacy_v1"
  );
  assert.equal(
    classifyCloudSyncStatus({
      localHash: "aaa",
      localSummary: richSummary,
      cloudInfo: { exists: true, dataHash: "aaa", summary: richSummary },
      lastSyncedHash: "aaa",
    }),
    "synced"
  );
  assert.equal(
    classifyCloudSyncStatus({
      localHash: "bbb",
      localSummary: richSummary,
      cloudInfo: { exists: true, dataHash: "aaa", summary: richSummary },
      lastSyncedHash: "aaa",
    }),
    "local_ahead"
  );
  // Intentional deletion of last record on same device still maps to local_ahead when baseline matches cloud
  assert.equal(
    classifyCloudSyncStatus({
      localHash: "empty-with-tombstone",
      localSummary: emptySummary,
      cloudInfo: { exists: true, dataHash: "aaa", summary: { vocabCount: 1 } },
      lastSyncedHash: "aaa",
    }),
    "local_ahead"
  );
  // Fresh browser or after clearLocalData("all") where baseline is null & local is empty
  assert.equal(
    classifyCloudSyncStatus({
      localHash: "empty-fresh",
      localSummary: emptySummary,
      cloudInfo: { exists: true, dataHash: "aaa", summary: richSummary },
      lastSyncedHash: null,
    }),
    "local_empty_cloud_has_data"
  );
  assert.equal(
    classifyCloudSyncStatus({
      localHash: "aaa",
      localSummary: richSummary,
      cloudInfo: { exists: true, dataHash: "ccc", summary: richSummary },
      lastSyncedHash: "aaa",
    }),
    "cloud_ahead"
  );
  assert.equal(
    classifyCloudSyncStatus({
      localHash: "bbb",
      localSummary: richSummary,
      cloudInfo: { exists: true, dataHash: "ccc", summary: richSummary },
      lastSyncedHash: "aaa",
    }),
    "diverged"
  );
});

test("evaluateOverwriteShrinkRisk guards empty overwrite, >50% shrink, and lost exam results", () => {
  const cloud = {
    practiceAnsweredCount: 40,
    examsCount: 3,
    mistakesCount: 12,
    vocabCount: 25,
    favoritesCount: 5,
    highlightsCount: 10,
  };

  const emptyRisk = evaluateOverwriteShrinkRisk(
    { practiceAnsweredCount: 0, examsCount: 0, mistakesCount: 0, vocabCount: 0 },
    cloud
  );
  assert.equal(emptyRisk.isEmptyLocal, true);
  assert.equal(emptyRisk.isSevereShrink, true);
  assert.ok(emptyRisk.lostTotalCount > 0);

  const shrinkRisk = evaluateOverwriteShrinkRisk(
    { practiceAnsweredCount: 5, examsCount: 3, mistakesCount: 1, vocabCount: 2 },
    cloud
  );
  assert.equal(shrinkRisk.isEmptyLocal, false);
  assert.equal(shrinkRisk.isSevereShrink, true);

  const safeGrow = evaluateOverwriteShrinkRisk(
    {
      practiceAnsweredCount: 45,
      examsCount: 4,
      mistakesCount: 12,
      vocabCount: 28,
      favoritesCount: 5,
      highlightsCount: 10,
    },
    cloud
  );
  assert.equal(safeGrow.isEmptyLocal, false);
  assert.equal(safeGrow.isSevereShrink, false);
});

test("isDefinitiveStorageRejection only releases lease on definitive 4xx rejections", () => {
  assert.equal(isDefinitiveStorageRejection({ statusCode: "403" }), true);
  assert.equal(isDefinitiveStorageRejection({ statusCode: 413 }), true);
  assert.equal(isDefinitiveStorageRejection({ status: 400 }), true);
  assert.equal(isDefinitiveStorageRejection({ statusCode: "503" }), false);
  assert.equal(isDefinitiveStorageRejection({ statusCode: 408 }), false);
  assert.equal(isDefinitiveStorageRejection({ statusCode: 429 }), false);
  assert.equal(isDefinitiveStorageRejection(new TypeError("Failed to fetch")), false);
  assert.equal(isDefinitiveStorageRejection(null), false);
});

console.log(`\nAll ${passed} V2 cloud sync invariant tests passed!`);
