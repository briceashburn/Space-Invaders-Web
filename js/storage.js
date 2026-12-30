import { DEFAULT_DIFFICULTY, DIFFICULTIES } from "./engine.js";

const PREFIX = "space-adventure-3398.";
const SCORES_KEY = `${PREFIX}scores`;
const DIFFICULTY_KEY = `${PREFIX}difficulty`;
const MUTED_KEY = `${PREFIX}muted`;
export const MAX_SCORES = 10;

// Storage can throw (private mode, quota), so every access is guarded.
function read(store, key) {
  try { return store.getItem(key); } catch { return null; }
}

function write(store, key, value) {
  try { store.setItem(key, value); } catch { /* storage unavailable */ }
}

export function loadScores(store = localStorage) {
  try {
    const list = JSON.parse(read(store, SCORES_KEY));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/** Saves a score and returns true when it is the new top score. */
export function saveScore(name, score, store = localStorage) {
  const list = loadScores(store);
  list.push({ name: name.trim() || "Unknown", score });
  list.sort((a, b) => b.score - a.score);
  list.length = Math.min(list.length, MAX_SCORES);
  write(store, SCORES_KEY, JSON.stringify(list));
  return list[0].score === score;
}

export function loadDifficulty(store = localStorage) {
  const saved = read(store, DIFFICULTY_KEY);
  return Object.hasOwn(DIFFICULTIES, saved) ? saved : DEFAULT_DIFFICULTY;
}

export function saveDifficulty(level, store = localStorage) {
  write(store, DIFFICULTY_KEY, level);
}

export function loadMuted(store = localStorage) {
  return read(store, MUTED_KEY) === "1";
}

export function saveMuted(muted, store = localStorage) {
  write(store, MUTED_KEY, muted ? "1" : "0");
}
