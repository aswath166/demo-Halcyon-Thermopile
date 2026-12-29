/* ==========================================================
   Halcyon Thermopile — Phase 6: Procedural Web Audio Engine
   No external sound files. Lazy AudioContext initialization.
   ========================================================== */

(function () {
  "use strict";

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    ensureContext() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    setMuted(flag) {
      this.muted = Boolean(flag);
      return this.muted;
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    dispose() {
      if (this.ctx && typeof this.ctx.close === "function") {
        this.ctx.close().catch(() => {});
      }
      this.ctx = null;
    }

    playTone({
      freq = 440,
      endFreq = null,
      duration = 0.14,
      type = "sine",
      volume = 0.08,
      delay = 0
    } = {}) {
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null && endFreq > 0) {
        osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.018, duration * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playHarvest() {
      this.playTone({ freq: 520, endFreq: 780, duration: 0.12, type: "triangle", volume: 0.07 });
      this.playTone({ freq: 780, endFreq: 1040, duration: 0.14, type: "sine", volume: 0.05, delay: 0.05 });
    }

    playChargeHot() {
      this.playTone({ freq: 340, endFreq: 680, duration: 0.22, type: "sawtooth", volume: 0.05 });
      this.playTone({ freq: 510, endFreq: 860, duration: 0.2, type: "triangle", volume: 0.04, delay: 0.04 });
    }

    playChillCold() {
      this.playTone({ freq: 760, endFreq: 320, duration: 0.22, type: "sine", volume: 0.065 });
      this.playTone({ freq: 1120, endFreq: 560, duration: 0.18, type: "triangle", volume: 0.035, delay: 0.03 });
    }

    playSurge() {
      this.playTone({ freq: 180, endFreq: 520, duration: 0.28, type: "sawtooth", volume: 0.06 });
      this.playTone({ freq: 240, endFreq: 720, duration: 0.24, type: "sine", volume: 0.05, delay: 0.05 });
    }

    playDoorOpen() {
      this.playTone({ freq: 280, endFreq: 420, duration: 0.14, type: "triangle", volume: 0.07 });
      this.playTone({ freq: 420, endFreq: 630, duration: 0.18, type: "sine", volume: 0.06, delay: 0.09 });
      this.playTone({ freq: 630, endFreq: 840, duration: 0.22, type: "sine", volume: 0.045, delay: 0.17 });
    }

    playPhaseShift(isExpansion = true) {
      if (isExpansion) {
        this.playTone({ freq: 220, endFreq: 360, duration: 0.26, type: "triangle", volume: 0.055 });
      } else {
        this.playTone({ freq: 420, endFreq: 240, duration: 0.26, type: "sine", volume: 0.055 });
      }
    }

    playEddyHit() {
      this.playTone({ freq: 190, endFreq: 95, duration: 0.18, type: "square", volume: 0.055 });
      this.playTone({ freq: 140, endFreq: 75, duration: 0.2, type: "sawtooth", volume: 0.04, delay: 0.03 });
    }

    playWin() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => {
        this.playTone({
          freq: n,
          duration: i === notes.length - 1 ? 0.42 : 0.16,
          type: "triangle",
          volume: 0.07,
          delay: i * 0.09
        });
      });
    }

    playLose() {
      const notes = [392.0, 349.23, 293.66, 220.0];
      notes.forEach((n, i) => {
        this.playTone({
          freq: n,
          endFreq: n * 0.92,
          duration: i === notes.length - 1 ? 0.4 : 0.18,
          type: "sine",
          volume: 0.065,
          delay: i * 0.11
        });
      });
    }
  }

  window.Halcyon = window.Halcyon || {};
  window.Halcyon.SoundEngine = SoundEngine;
  window.Halcyon.sound = new SoundEngine();
})();
