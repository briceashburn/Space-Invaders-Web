import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_SCORES, loadDifficulty, loadScores, saveDifficulty, saveScore } from "../js/storage.js";

const memoryStore = () => {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)) };
};

test("scores are sorted, trimmed to ten, and name defaults to Unknown", () => {
  const store = memoryStore();
  for (let i = 1; i <= 12; i++) saveScore(`p${i}`, i * 10, store);
  const scores = loadScores(store);
  assert.equal(scores.length, MAX_SCORES);
  assert.equal(scores[0].score, 120);
  assert.equal(saveScore("   ", 5, store), false);
  assert.equal(saveScore("  ace ", 500, store), true);
  assert.equal(loadScores(store)[0].name, "ace");
});

test("corrupt or unavailable storage falls back to defaults", () => {
  const corrupt = { getItem: () => "{not json", setItem() {} };
  assert.deepEqual(loadScores(corrupt), []);
  const broken = { getItem() { throw new Error("denied"); }, setItem() { throw new Error("denied"); } };
  assert.deepEqual(loadScores(broken), []);
  assert.equal(loadDifficulty(broken), "normal");
  assert.doesNotThrow(() => saveDifficulty("hard", broken));
});

test("difficulty only accepts known levels", () => {
  const store = memoryStore();
  store.setItem("space-adventure-3398.difficulty", "__proto__");
  assert.equal(loadDifficulty(store), "normal");
  saveDifficulty("hard", store);
  assert.equal(loadDifficulty(store), "hard");
});
