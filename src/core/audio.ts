import { bus } from '@/core/EventBus';

export type SfxName =
  | 'jump'
  | 'airJump'
  | 'dash'
  | 'coin'
  | 'fragment'
  | 'stomp'
  | 'spring'
  | 'switch'
  | 'checkpoint'
  | 'hurt'
  | 'death'
  | 'complete'
  | 'gameover'
  | 'ui';

const MUTE_KEY = 'decodify.muted.v1';

/**
 * Self-contained Web Audio synthesizer + gentle chiptune background pulse.
 *
 * Needs zero external audio files, respects browser autoplay rules (unlocks on
 * first gesture), persists mute state in localStorage, and no-ops safely in
 * headless / Node environments.
 */
class AudioSynth {
  private ctx: AudioContext | null = null;
  private muted = false;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private bgmActive = false;
  private bgmDucked = false;

  constructor() {
    try {
      if (typeof localStorage !== 'undefined') {
        this.muted = localStorage.getItem(MUTE_KEY) === '1';
      }
    } catch {
      this.muted = false;
    }
  }

  get isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
      }
    } catch {
      // Ignore private mode errors.
    }
    bus.emit('audio:muted', { muted: this.muted });
    if (!this.muted) {
      this.unlock();
      this.play('ui');
    }
    return this.muted;
  }

  unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }
  }

  startBgm(): void {
    if (typeof window === 'undefined' || this.bgmActive) return;
    this.bgmActive = true;
    const notes = [261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 293.66, 392.0];
    this.bgmTimer = window.setInterval(() => {
      if (this.muted || !this.bgmActive) return;
      const ctx = this.ensureContext();
      if (!ctx || ctx.state !== 'running') return;
      const freq = notes[this.bgmStep % notes.length];
      this.bgmStep += 1;
      const gainLevel = this.bgmDucked ? 0.012 : 0.028;
      this.tone(freq, 0.16, 'triangle', gainLevel, freq * 1.005);
      if (this.bgmStep % 4 === 1) {
        this.tone(freq * 0.5, 0.22, 'sine', gainLevel * 0.9, freq * 0.5);
      }
    }, 240);
  }

  setBgmDucked(ducked: boolean): void {
    this.bgmDucked = ducked;
  }

  stopBgm(): void {
    this.bgmActive = false;
    if (this.bgmTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  play(name: SfxName): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }

    switch (name) {
      case 'jump':
        this.tone(240, 0.11, 'square', 0.07, 480);
        break;
      case 'airJump':
        this.tone(360, 0.11, 'triangle', 0.09, 680);
        break;
      case 'dash':
        this.tone(540, 0.09, 'sawtooth', 0.06, 190);
        break;
      case 'coin': {
        const pitch = 740 + (Math.random() * 60 - 30);
        this.tone(pitch, 0.07, 'sine', 0.09, pitch);
        this.tone(pitch * 1.33, 0.11, 'sine', 0.08, pitch * 1.33, 0.055);
        break;
      }
      case 'fragment':
        this.tone(523.25, 0.1, 'triangle', 0.1, 523.25);
        this.tone(659.25, 0.1, 'triangle', 0.1, 659.25, 0.07);
        this.tone(783.99, 0.12, 'triangle', 0.1, 783.99, 0.14);
        this.tone(1046.5, 0.2, 'sine', 0.11, 1046.5, 0.21);
        break;
      case 'stomp':
        this.tone(220, 0.11, 'sawtooth', 0.09, 95);
        break;
      case 'spring':
        this.tone(260, 0.18, 'triangle', 0.1, 760);
        break;
      case 'switch':
        this.tone(440, 0.09, 'square', 0.07, 440);
        this.tone(660, 0.14, 'triangle', 0.09, 880, 0.08);
        break;
      case 'checkpoint':
        this.tone(587.33, 0.1, 'sine', 0.09, 587.33);
        this.tone(880, 0.18, 'sine', 0.09, 880, 0.08);
        break;
      case 'hurt':
        this.tone(200, 0.16, 'sawtooth', 0.1, 80);
        break;
      case 'death':
        this.tone(320, 0.14, 'sawtooth', 0.09, 210);
        this.tone(210, 0.22, 'sawtooth', 0.09, 95, 0.12);
        break;
      case 'complete':
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
          this.tone(freq, 0.16, 'triangle', 0.1, freq, i * 0.09);
        });
        break;
      case 'gameover':
        [330, 293.66, 246.94, 196].forEach((freq, i) => {
          this.tone(freq, 0.18, 'sawtooth', 0.07, freq * 0.94, i * 0.12);
        });
        break;
      case 'ui':
        this.tone(620, 0.06, 'sine', 0.06, 740);
        break;
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      this.ctx = new AudioCtx();
    } catch {
      return null;
    }
    return this.ctx;
  }

  private tone(
    startFreq: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    endFreq: number,
    delaySec = 0,
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, startFreq), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + durationSec);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }
}

export const audio = new AudioSynth();
