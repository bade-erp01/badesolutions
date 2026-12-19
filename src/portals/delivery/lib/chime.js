"use client";

// "New delivery" sound: a short three-note chime made with the Web Audio API (no sound file),
// plus a vibration where the phone supports it.
//
// Browsers only allow sound after the user has touched the page, so the first tap anywhere
// unlocks it (unlockAudio). Sound can be switched off from the header; the choice is kept
// on this device.

let ctx = null;
const KEY = "bade_delivery_sound";

export function soundOn() {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch (_) {
    return true;
  }
}

export function setSoundOn(on) {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch (_) {
    /* private mode: the choice just isn't remembered */
  }
}

export function unlockAudio() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    ctx = ctx || new AudioCtx();
    if (ctx.state === "suspended") ctx.resume();
  } catch (_) {
    /* no audio on this device */
  }
}

/** Plays the chime (twice, to be noticed on the road) and vibrates. Never throws. */
export function playNewDeliveryChime() {
  try {
    if (navigator.vibrate) navigator.vibrate([250, 120, 250]);
    if (!soundOn()) return;
    unlockAudio();
    if (!ctx || ctx.state !== "running") return;
    const start = ctx.currentTime + 0.05;
    const notes = [
      [784, 0], // G5
      [1047, 0.16], // C6
      [1319, 0.32], // E6
    ];
    for (const round of [0, 0.9]) {
      for (const [freq, at] of notes) {
        const t = start + round + at;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.4, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.5);
      }
    }
  } catch (_) {
    /* sound is a nicety: never break the page */
  }
}
