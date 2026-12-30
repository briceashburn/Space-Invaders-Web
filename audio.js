"use strict";

// Synthesized effects (no audio files) plus vibration for supported phones.
const sfx = (() => {
  const MUTE_KEY = "space-adventure-3398.muted";
  let ac = null;
  let muted = localStorage.getItem(MUTE_KEY) === "1";

  const effects = {
    shot: { type: "square", from: 880, to: 440, dur: 0.08, vol: 0.05 },
    hit: { type: "sawtooth", from: 300, to: 60, dur: 0.18, vol: 0.09 },
    powerUp: { type: "sine", from: 440, to: 1320, dur: 0.25, vol: 0.1 },
    playerHit: { type: "square", from: 160, to: 50, dur: 0.3, vol: 0.12 },
    wave: { type: "triangle", from: 220, to: 660, dur: 0.4, vol: 0.1 },
    gameOver: { type: "sawtooth", from: 400, to: 40, dur: 0.9, vol: 0.12 },
  };
  const buzz = { hit: 15, playerHit: 60, powerUp: 25, gameOver: [80, 40, 160] };

  // Browsers only allow audio after a user gesture, so this is called from clicks/taps.
  function unlock() {
    if (!ac) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) ac = new Ctx();
    }
    if (ac && ac.state === "suspended") ac.resume();
  }

  function play(name) {
    if (muted) return;
    if (buzz[name] && navigator.vibrate) navigator.vibrate(buzz[name]);
    const e = effects[name];
    if (!ac || !e) return;
    const t = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = e.type;
    osc.frequency.setValueAtTime(e.from, t);
    osc.frequency.exponentialRampToValueAtTime(e.to, t + e.dur);
    gain.gain.setValueAtTime(e.vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + e.dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t);
    osc.stop(t + e.dur);
  }

  return {
    play,
    unlock,
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      try { localStorage.setItem(MUTE_KEY, muted ? "1" : "0"); } catch { /* storage unavailable */ }
      return muted;
    },
  };
})();
