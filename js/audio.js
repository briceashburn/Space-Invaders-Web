import { loadMuted, saveMuted } from "./storage.js";

// Synthesized effects (no audio files) plus vibration for supported phones.
const EFFECTS = {
  shot: { type: "square", from: 880, to: 440, dur: 0.08, vol: 0.05 },
  hit: { type: "sawtooth", from: 300, to: 60, dur: 0.18, vol: 0.09 },
  powerUp: { type: "sine", from: 440, to: 1320, dur: 0.25, vol: 0.1 },
  playerHit: { type: "square", from: 160, to: 50, dur: 0.3, vol: 0.12 },
  wave: { type: "triangle", from: 220, to: 660, dur: 0.4, vol: 0.1 },
  gameOver: { type: "sawtooth", from: 400, to: 40, dur: 0.9, vol: 0.12 },
};
const VIBRATION = { hit: 15, playerHit: 60, powerUp: 25, gameOver: [80, 40, 160] };

let context = null;
let muted = loadMuted();

// Browsers only allow audio after a user gesture, so this is called from clicks/taps.
export function unlockAudio() {
  if (!context) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) context = new Ctx();
  }
  if (context?.state === "suspended") context.resume();
}

export function playSound(name) {
  if (muted) return;
  if (VIBRATION[name] && navigator.vibrate) navigator.vibrate(VIBRATION[name]);
  const effect = EFFECTS[name];
  if (!context || !effect) return;
  const t = context.currentTime;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = effect.type;
  osc.frequency.setValueAtTime(effect.from, t);
  osc.frequency.exponentialRampToValueAtTime(effect.to, t + effect.dur);
  gain.gain.setValueAtTime(effect.vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + effect.dur);
  osc.connect(gain).connect(context.destination);
  osc.start(t);
  osc.stop(t + effect.dur);
}

export const isMuted = () => muted;

export function toggleMute() {
  muted = !muted;
  saveMuted(muted);
  return muted;
}
