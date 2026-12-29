import { BombVariantId, WallThemeId } from '../game/types';

export interface BiomeMusicPreset {
  tempo: number;
  bassWave: OscillatorType;
  leadWave: OscillatorType;
  bassGain: number;
  leadGain: number;
  bassNotes: readonly number[];
  leadMelody: readonly number[];
}

export const BIOME_MUSIC_PRESETS: Record<WallThemeId, BiomeMusicPreset> = {
  stone: {
    tempo: 128,
    bassWave: 'triangle',
    leadWave: 'square',
    bassGain: 0.22,
    leadGain: 0.11,
    bassNotes: [
      110.0, 110.0, 164.81, 110.0, 87.31, 87.31, 130.81, 87.31,
      130.81, 130.81, 196.0, 130.81, 98.0, 98.0, 146.83, 98.0,
    ],
    leadMelody: [
      440.0, 0, 523.25, 659.25, 698.46, 659.25, 523.25, 0,
      523.25, 587.33, 659.25, 0, 587.33, 523.25, 493.88, 523.25,
      659.25, 0, 698.46, 783.99, 880.0, 783.99, 659.25, 0,
      587.33, 659.25, 698.46, 587.33, 523.25, 493.88, 440.0, 0,
    ],
  },
  ice: {
    tempo: 122,
    bassWave: 'sine',
    leadWave: 'triangle',
    bassGain: 0.23,
    leadGain: 0.13,
    bassNotes: [
      146.83, 146.83, 220.0, 146.83, 116.54, 116.54, 174.61, 116.54,
      130.81, 130.81, 196.0, 130.81, 110.0, 110.0, 164.81, 110.0,
    ],
    leadMelody: [
      587.33, 0, 880.0, 783.99, 698.46, 0, 659.25, 587.33,
      698.46, 0, 880.0, 1046.5, 932.33, 880.0, 783.99, 0,
      659.25, 783.99, 880.0, 0, 1046.5, 880.0, 698.46, 0,
      659.25, 587.33, 523.25, 587.33, 659.25, 0, 587.33, 0,
    ],
  },
  volcanic: {
    tempo: 142,
    bassWave: 'sawtooth',
    leadWave: 'square',
    bassGain: 0.14,
    leadGain: 0.095,
    bassNotes: [
      82.41, 82.41, 123.47, 82.41, 87.31, 87.31, 130.81, 87.31,
      98.0, 98.0, 146.83, 98.0, 73.42, 73.42, 110.0, 82.41,
    ],
    leadMelody: [
      329.63, 329.63, 0, 392.0, 440.0, 415.3, 392.0, 0,
      493.88, 0, 440.0, 392.0, 349.23, 329.63, 293.66, 0,
      659.25, 0, 622.25, 587.33, 523.25, 493.88, 440.0, 0,
      392.0, 415.3, 440.0, 493.88, 523.25, 493.88, 329.63, 0,
    ],
  },
  moss: {
    tempo: 124,
    bassWave: 'triangle',
    leadWave: 'triangle',
    bassGain: 0.22,
    leadGain: 0.135,
    bassNotes: [
      130.81, 130.81, 196.0, 130.81, 110.0, 110.0, 164.81, 110.0,
      87.31, 87.31, 130.81, 87.31, 98.0, 98.0, 146.83, 123.47,
    ],
    leadMelody: [
      523.25, 0, 659.25, 783.99, 659.25, 587.33, 523.25, 0,
      440.0, 523.25, 659.25, 0, 587.33, 523.25, 440.0, 0,
      698.46, 0, 659.25, 523.25, 587.33, 659.25, 783.99, 0,
      659.25, 587.33, 523.25, 493.88, 523.25, 0, 392.0, 0,
    ],
  },
  coral: {
    tempo: 132,
    bassWave: 'sine',
    leadWave: 'square',
    bassGain: 0.24,
    leadGain: 0.095,
    bassNotes: [
      164.81, 0, 246.94, 164.81, 146.83, 0, 220.0, 146.83,
      130.81, 0, 196.0, 130.81, 146.83, 164.81, 196.0, 146.83,
    ],
    leadMelody: [
      659.25, 783.99, 0, 659.25, 587.33, 0, 659.25, 783.99,
      880.0, 0, 783.99, 659.25, 587.33, 523.25, 587.33, 0,
      523.25, 659.25, 783.99, 0, 659.25, 587.33, 523.25, 493.88,
      523.25, 0, 587.33, 659.25, 783.99, 659.25, 523.25, 0,
    ],
  },
  obsidian: {
    tempo: 136,
    bassWave: 'sawtooth',
    leadWave: 'triangle',
    bassGain: 0.13,
    leadGain: 0.12,
    bassNotes: [
      92.5, 92.5, 138.59, 92.5, 82.41, 82.41, 123.47, 82.41,
      73.42, 73.42, 110.0, 73.42, 82.41, 92.5, 110.0, 92.5,
    ],
    leadMelody: [
      369.99, 0, 440.0, 554.37, 493.88, 0, 440.0, 369.99,
      554.37, 587.33, 659.25, 0, 554.37, 493.88, 440.0, 0,
      739.99, 0, 659.25, 554.37, 493.88, 554.37, 659.25, 0,
      554.37, 493.88, 440.0, 415.3, 369.99, 0, 440.0, 0,
    ],
  },
  sandstone: {
    tempo: 130,
    bassWave: 'triangle',
    leadWave: 'square',
    bassGain: 0.21,
    leadGain: 0.1,
    bassNotes: [
      110.0, 110.0, 164.81, 110.0, 116.54, 116.54, 174.61, 116.54,
      110.0, 110.0, 164.81, 110.0, 98.0, 98.0, 146.83, 116.54,
    ],
    leadMelody: [
      440.0, 466.16, 554.37, 0, 587.33, 554.37, 466.16, 440.0,
      554.37, 0, 587.33, 659.25, 587.33, 554.37, 466.16, 0,
      659.25, 0, 698.46, 659.25, 587.33, 554.37, 466.16, 0,
      440.0, 466.16, 554.37, 466.16, 440.0, 0, 329.63, 0,
    ],
  },
};

export function getBiomeMusicPreset(theme: WallThemeId): BiomeMusicPreset {
  return BIOME_MUSIC_PRESETS[theme] ?? BIOME_MUSIC_PRESETS.stone;
}

const STORAGE_KEY_MUSIC = 'bomberman_music_volume';
const STORAGE_KEY_SFX = 'bomberman_sfx_volume';
const STORAGE_KEY_MUTED = 'bomberman_audio_muted';

export type SfxKind =
  | 'bomb'
  | 'boom'
  | 'pickup'
  | 'hurt'
  | 'exit'
  | 'click'
  | 'dash'
  | 'wallBump'
  | 'trapTrigger'
  | 'trapCast'
  | 'trapBreak'
  | 'flagGrab'
  | 'flagReturn'
  | 'flagDrop'
  | 'flagScore'
  | 'enemyKill'
  | 'bossHit'
  | 'bossRoar'
  | 'bossLunge'
  | 'bossCrush'
  | 'death'
  | 'reward'
  | 'minecartJump'
  | 'minecartLand'
  | 'minecartClang'
  | 'minecartBrake';

class RetroAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private musicVolume = 65;
  private sfxVolume = 80;
  private muted = false;

  private isMusicPlaying = false;
  private isGamePaused = false;
  private bgmIntervalId: number | null = null;
  private currentStep = 0;
  private nextNoteTime = 0;
  private previewDebounceTimer: number | null = null;
  private lastBossCrushSfxMs = 0;
  private lastWallBumpSfxMs = 0;
  private lastTrapCastSfxMs = 0;
  private lastTrapBreakSfxMs = 0;
  private currentBiomeTheme: WallThemeId = 'stone';
  private isBossMusic = false;

  constructor() {
    this.loadSettings();
  }

  private loadSettings(): void {
    if (typeof window === 'undefined') return;
    try {
      const m = localStorage.getItem(STORAGE_KEY_MUSIC);
      if (m !== null && !Number.isNaN(Number(m))) {
        this.musicVolume = Math.max(0, Math.min(100, Math.round(Number(m))));
      }
      const s = localStorage.getItem(STORAGE_KEY_SFX);
      if (s !== null && !Number.isNaN(Number(s))) {
        this.sfxVolume = Math.max(0, Math.min(100, Math.round(Number(s))));
      }
      this.muted = localStorage.getItem(STORAGE_KEY_MUTED) === '1';
    } catch {
      // ignore storage errors
    }
  }

  private gestureUnlocked = false;
  private unlockerAttached = false;

  private attachGestureUnlocker(): void {
    if (this.unlockerAttached || typeof window === 'undefined') return;
    this.unlockerAttached = true;
    const unlock = () => {
      this.gestureUnlocked = true;
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
      if (this.isMusicPlaying && !this.isGamePaused) {
        this.startChiptuneLoop();
      }
    };
    window.addEventListener('pointerdown', unlock, { capture: true, passive: true });
    window.addEventListener('keydown', unlock, { capture: true, passive: true });
  }

  public init(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
    if (!this.gestureUnlocked && ua && !ua.hasBeenActive) {
      this.attachGestureUnlocker();
      return null;
    }
    this.gestureUnlocked = true;
    if (!this.ctx) {
      try {
        const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtor) return null;
        this.ctx = new AudioCtor();

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.setValueAtTime(this.muted ? 0 : 1, this.ctx.currentTime);
        this.masterGain.connect(this.ctx.destination);

        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.setValueAtTime((this.musicVolume / 100) * 0.16, this.ctx.currentTime);
        this.musicGain.connect(this.masterGain);

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.setValueAtTime(this.sfxVolume / 100, this.ctx.currentTime);
        this.sfxGain.connect(this.masterGain);
      } catch {
        return null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public getMusicVolume(): number {
    return this.musicVolume;
  }

  public getSfxVolume(): number {
    return this.sfxVolume;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      localStorage.setItem(STORAGE_KEY_MUTED, muted ? '1' : '0');
    } catch {
      // ignore
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.03);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public setMusicVolume(volume: number): void {
    const clamped = Math.max(0, Math.min(100, Math.round(volume)));
    this.musicVolume = clamped;
    try {
      localStorage.setItem(STORAGE_KEY_MUSIC, String(clamped));
    } catch {
      // ignore
    }
    if (this.musicGain && this.ctx) {
      const target = (clamped / 100) * 0.18 * (this.isGamePaused ? 0.25 : 1);
      this.musicGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05);
    }
  }

  public setSfxVolume(volume: number): void {
    const clamped = Math.max(0, Math.min(100, Math.round(volume)));
    this.sfxVolume = clamped;
    try {
      localStorage.setItem(STORAGE_KEY_SFX, String(clamped));
    } catch {
      // ignore
    }
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(clamped / 100, this.ctx.currentTime, 0.05);
    }
  }

  public playPreviewSfx(): void {
    if (this.sfxVolume <= 0 || this.muted) return;
    if (this.previewDebounceTimer !== null) {
      window.clearTimeout(this.previewDebounceTimer);
    }
    this.previewDebounceTimer = window.setTimeout(() => {
      this.playSfx('pickup');
    }, 40);
  }

  private ensureNoiseBuffer(ctx: AudioContext): AudioBuffer | null {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    try {
      const length = Math.floor(ctx.sampleRate * 0.75);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        // Mild brown/pink weighting so explosion roars have warm low-mid body
        lastOut = (lastOut + 0.06 * white) / 1.06;
        data[i] = white * 0.72 + lastOut * 1.35;
      }
      this.noiseBuffer = buffer;
      return buffer;
    } catch {
      return null;
    }
  }

  public playBombPlaceSfx(variant: BombVariantId = 'classic'): void {
    if (this.muted || this.sfxVolume <= 0) return;
    const ctx = this.init();
    if (!ctx || !this.sfxGain) return;

    try {
      const now = ctx.currentTime;
      const baseFreq =
        variant === 'cryo'
          ? 240
          : variant === 'remote'
            ? 320
            : variant === 'pierce'
              ? 135
              : variant === 'cluster'
                ? 185
                : 150;

      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = variant === 'remote' ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(45, baseFreq * 0.48), now + 0.09);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.09, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.11);

      if (variant === 'remote' || variant === 'pierce') {
        const chirp = ctx.createOscillator();
        const cg = ctx.createGain();
        chirp.type = 'square';
        chirp.frequency.setValueAtTime(variant === 'remote' ? 680 : 390, now + 0.015);
        chirp.frequency.exponentialRampToValueAtTime(variant === 'remote' ? 960 : 510, now + 0.07);
        cg.gain.setValueAtTime(0.0001, now + 0.015);
        cg.gain.exponentialRampToValueAtTime(0.032, now + 0.024);
        cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
        chirp.connect(cg);
        cg.connect(this.sfxGain);
        chirp.start(now + 0.015);
        chirp.stop(now + 0.085);
      }
    } catch {
      // ignore Web Audio errors
    }
  }

  public playBombTickSfx(variant: BombVariantId = 'classic', stage = 0): void {
    if (this.muted || this.sfxVolume <= 0) return;
    const ctx = this.init();
    if (!ctx || !this.sfxGain) return;

    try {
      const now = ctx.currentTime;
      const stepPitch = 1 + Math.min(4, stage) * 0.11;
      const baseFreq = (variant === 'cryo' ? 920 : variant === 'remote' ? 1140 : 660) * stepPitch;

      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = variant === 'remote' ? 'sine' : 'square';
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.18, now + 0.032);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.024, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.045);
    } catch {
      // ignore
    }
  }

  public playBombKickSfx(): void {
    if (this.muted || this.sfxVolume <= 0) return;
    const ctx = this.init();
    if (!ctx || !this.sfxGain) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(58, now + 0.085);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.085, now + 0.007);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.1);
    } catch {
      // ignore
    }
  }

  public playRemoteTriggerSfx(): void {
    if (this.muted || this.sfxVolume <= 0) return;
    const ctx = this.init();
    if (!ctx || !this.sfxGain) return;

    try {
      const now = ctx.currentTime;
      const freqs = [880, 1318.5];
      freqs.forEach((f, idx) => {
        const t = now + idx * 0.045;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.06, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
        osc.connect(g);
        g.connect(this.sfxGain!);
        osc.start(t);
        osc.stop(t + 0.07);
      });
    } catch {
      // ignore
    }
  }

  public playBombExplosionSfx(variant: BombVariantId = 'classic', chainDepth = 0, isBoss = false): void {
    if (this.muted || this.sfxVolume <= 0) return;
    const ctx = this.init();
    if (!ctx || !this.sfxGain) return;

    try {
      const now = ctx.currentTime;
      const chainScale = 1 + Math.min(5, chainDepth) * 0.085;
      const dur = isBoss ? 0.42 : variant === 'cryo' ? 0.36 : 0.34;
      const jitter = 0.94 + Math.random() * 0.12;

      // Layer 1: Sub-bass punch
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      const subStart = (isBoss ? 118 : variant === 'cryo' ? 140 : 108) * chainScale * jitter;
      sub.frequency.setValueAtTime(subStart, now);
      sub.frequency.exponentialRampToValueAtTime(28, now + dur * 0.88);
      subGain.gain.setValueAtTime(0.0001, now);
      subGain.gain.exponentialRampToValueAtTime(isBoss ? 0.18 : 0.145, now + 0.012);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      sub.connect(subGain);
      subGain.connect(this.sfxGain);
      sub.start(now);
      sub.stop(now + dur + 0.02);

      // Layer 2: Filtered noise burst (blast crack + roar)
      const nBuf = this.ensureNoiseBuffer(ctx);
      if (nBuf) {
        const src = ctx.createBufferSource();
        src.buffer = nBuf;
        const filter = ctx.createBiquadFilter();
        filter.type = variant === 'cryo' ? 'bandpass' : 'lowpass';
        filter.Q.setValueAtTime(variant === 'cryo' ? 2.2 : 1.1, now);
        const startCut = (variant === 'cryo' ? 2400 : variant === 'pierce' ? 1750 : 1250) * chainScale;
        const endCut = variant === 'cryo' ? 620 : 130;
        filter.frequency.setValueAtTime(startCut, now);
        filter.frequency.exponentialRampToValueAtTime(endCut, now + dur);

        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.0001, now);
        nGain.gain.exponentialRampToValueAtTime(isBoss ? 0.15 : 0.115, now + 0.008);
        nGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        src.connect(filter);
        filter.connect(nGain);
        nGain.connect(this.sfxGain);
        src.start(now);
        src.stop(now + dur + 0.02);
      }

      // Layer 3: Variant signature tone
      if (variant === 'cryo') {
        const shimmer = ctx.createOscillator();
        const sg = ctx.createGain();
        shimmer.type = 'sine';
        shimmer.frequency.setValueAtTime(1320 * chainScale, now);
        shimmer.frequency.exponentialRampToValueAtTime(520, now + 0.24);
        sg.gain.setValueAtTime(0.0001, now);
        sg.gain.exponentialRampToValueAtTime(0.055, now + 0.01);
        sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
        shimmer.connect(sg);
        sg.connect(this.sfxGain);
        shimmer.start(now);
        shimmer.stop(now + 0.26);
      } else if (variant === 'pierce') {
        const lance = ctx.createOscillator();
        const lg = ctx.createGain();
        lance.type = 'sawtooth';
        lance.frequency.setValueAtTime(420 * chainScale, now);
        lance.frequency.exponentialRampToValueAtTime(84, now + 0.2);
        lg.gain.setValueAtTime(0.0001, now);
        lg.gain.exponentialRampToValueAtTime(0.06, now + 0.008);
        lg.gain.exponentialRampToValueAtTime(0.0001, now + 0.21);
        lance.connect(lg);
        lg.connect(this.sfxGain);
        lance.start(now);
        lance.stop(now + 0.22);
      } else if (variant === 'cluster') {
        const pop = ctx.createOscillator();
        const pg = ctx.createGain();
        pop.type = 'triangle';
        pop.frequency.setValueAtTime(310 * chainScale, now + 0.04);
        pop.frequency.exponentialRampToValueAtTime(95, now + 0.22);
        pg.gain.setValueAtTime(0.0001, now + 0.04);
        pg.gain.exponentialRampToValueAtTime(0.05, now + 0.05);
        pg.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
        pop.connect(pg);
        pg.connect(this.sfxGain);
        pop.start(now + 0.04);
        pop.stop(now + 0.24);
      }
    } catch {
      // ignore Web Audio glitches
    }
  }

  private playNoteSequence(
    notes: ReadonlyArray<{ freq: number; endFreq?: number; delay: number; dur: number; amp: number; wave: OscillatorType }>
  ): void {
    const ctx = this.init();
    if (!ctx || !this.sfxGain) return;
    try {
      const now = ctx.currentTime;
      for (const n of notes) {
        const t = now + n.delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = n.wave;
        osc.frequency.setValueAtTime(n.freq, t);
        if (n.endFreq !== undefined) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(28, n.endFreq), t + n.dur);
        }
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(n.amp, t + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + n.dur);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + n.dur + 0.015);
      }
    } catch {
      // ignore Web Audio glitches
    }
  }

  public playWallBumpSfx(isDashing = false): void {
    if (this.muted || this.sfxVolume <= 0) return;
    const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowPerf - this.lastWallBumpSfxMs < 95) return;
    this.lastWallBumpSfxMs = nowPerf;
    const pitch = (isDashing ? 1.12 : 0.96) * (0.94 + Math.random() * 0.12);
    this.playNoteSequence([
      {
        freq: 102 * pitch,
        endFreq: 52,
        delay: 0,
        dur: isDashing ? 0.075 : 0.055,
        amp: isDashing ? 0.058 : 0.042,
        wave: 'triangle',
      },
    ]);
  }

  public playSfx(kind: SfxKind): void {
    if (this.muted || this.sfxVolume <= 0) return;
    if (kind === 'boom') {
      this.playBombExplosionSfx('classic', 0, false);
      return;
    }
    if (kind === 'bomb') {
      this.playBombPlaceSfx('classic');
      return;
    }
    if (kind === 'wallBump') {
      this.playWallBumpSfx(false);
      return;
    }
    if (kind === 'trapCast') {
      const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (nowPerf - this.lastTrapCastSfxMs < 140) return;
      this.lastTrapCastSfxMs = nowPerf;
      const jitter = 0.94 + Math.random() * 0.12;
      this.playNoteSequence([
        { freq: 480 * jitter, endFreq: 660 * jitter, delay: 0, dur: 0.065, amp: 0.042, wave: 'sine' },
        { freq: 720 * jitter, endFreq: 920 * jitter, delay: 0.045, dur: 0.075, amp: 0.036, wave: 'triangle' },
      ]);
      return;
    }
    if (kind === 'trapBreak') {
      const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (nowPerf - this.lastTrapBreakSfxMs < 90) return;
      this.lastTrapBreakSfxMs = nowPerf;
      const jitter = 0.92 + Math.random() * 0.16;
      this.playNoteSequence([
        { freq: 240 * jitter, endFreq: 86, delay: 0, dur: 0.1, amp: 0.052, wave: 'triangle' },
        { freq: 390 * jitter, endFreq: 140, delay: 0.02, dur: 0.075, amp: 0.035, wave: 'square' },
      ]);
      return;
    }
    if (kind === 'flagGrab') {
      this.playNoteSequence([
        { freq: 523.25, delay: 0, dur: 0.075, amp: 0.058, wave: 'triangle' },
        { freq: 659.25, endFreq: 783.99, delay: 0.055, dur: 0.11, amp: 0.062, wave: 'triangle' },
      ]);
      return;
    }
    if (kind === 'flagReturn') {
      this.playNoteSequence([
        { freq: 587.33, delay: 0, dur: 0.07, amp: 0.052, wave: 'triangle' },
        { freq: 880, delay: 0.055, dur: 0.12, amp: 0.058, wave: 'sine' },
      ]);
      return;
    }
    if (kind === 'flagDrop') {
      this.playNoteSequence([
        { freq: 440, endFreq: 349.23, delay: 0, dur: 0.08, amp: 0.052, wave: 'triangle' },
        { freq: 293.66, endFreq: 220, delay: 0.065, dur: 0.12, amp: 0.048, wave: 'triangle' },
      ]);
      return;
    }
    if (kind === 'flagScore') {
      this.playNoteSequence([
        { freq: 523.25, delay: 0, dur: 0.08, amp: 0.06, wave: 'triangle' },
        { freq: 659.25, delay: 0.07, dur: 0.08, amp: 0.062, wave: 'triangle' },
        { freq: 1046.5, endFreq: 1174.66, delay: 0.14, dur: 0.2, amp: 0.07, wave: 'triangle' },
      ]);
      return;
    }

    const ctx = this.init();
    if (!ctx || !this.sfxGain) return;

    const presets: Record<SfxKind, [number, number, OscillatorType, number]> = {
      bomb: [88, 0.08, 'square', 0.06],
      boom: [60, 0.26, 'sawtooth', 0.09],
      pickup: [540, 0.11, 'triangle', 0.06],
      hurt: [115, 0.2, 'sawtooth', 0.08],
      exit: [360, 0.34, 'triangle', 0.07],
      click: [260, 0.05, 'square', 0.04],
      dash: [420, 0.1, 'sine', 0.05],
      wallBump: [96, 0.06, 'triangle', 0.042],
      trapTrigger: [330, 0.075, 'triangle', 0.046],
      trapCast: [540, 0.11, 'sine', 0.042],
      trapBreak: [220, 0.1, 'triangle', 0.05],
      flagGrab: [560, 0.12, 'triangle', 0.06],
      flagReturn: [620, 0.13, 'triangle', 0.06],
      flagDrop: [340, 0.14, 'triangle', 0.05],
      flagScore: [780, 0.2, 'triangle', 0.07],
      enemyKill: [460, 0.09, 'square', 0.06],
      bossHit: [220, 0.12, 'square', 0.07],
      bossRoar: [52, 0.45, 'sawtooth', 0.09],
      bossLunge: [145, 0.16, 'sawtooth', 0.065],
      bossCrush: [92, 0.18, 'triangle', 0.075],
      death: [70, 0.5, 'sawtooth', 0.09],
      reward: [620, 0.18, 'triangle', 0.07],
      minecartJump: [340, 0.16, 'triangle', 0.065],
      minecartLand: [130, 0.14, 'square', 0.065],
      minecartClang: [520, 0.11, 'square', 0.07],
      minecartBrake: [740, 0.09, 'sawtooth', 0.04],
    };

    const [baseFreq, dur, wave, amp] = presets[kind] || presets.click;
    // Slight +-8% pitch variation so repeated SFX never sound robotic
    const jitter = 0.92 + Math.random() * 0.16;
    const freq = baseFreq * jitter;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, now);
      if (kind === 'pickup' || kind === 'reward' || kind === 'exit') {
        osc.frequency.exponentialRampToValueAtTime(freq * 1.45, now + dur);
      } else {
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * 0.52), now + dur);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(amp, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch {
      // ignore Web Audio glitches
    }
  }

  public playBossCrushBlockSfx(): void {
    if (this.muted || this.sfxVolume <= 0) return;
    const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowPerf - this.lastBossCrushSfxMs < 85) return;
    this.lastBossCrushSfxMs = nowPerf;
    const ctx = this.init();
    if (!ctx || !this.sfxGain) return;

    try {
      const now = ctx.currentTime;
      const jitter = 0.88 + Math.random() * 0.24;

      // Deep stomp thud
      const thud = ctx.createOscillator();
      const thudGain = ctx.createGain();
      thud.type = 'triangle';
      thud.frequency.setValueAtTime(118 * jitter, now);
      thud.frequency.exponentialRampToValueAtTime(36, now + 0.16);
      thudGain.gain.setValueAtTime(0.0001, now);
      thudGain.gain.exponentialRampToValueAtTime(0.11, now + 0.008);
      thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);
      thud.connect(thudGain);
      thudGain.connect(this.sfxGain);
      thud.start(now);
      thud.stop(now + 0.19);

      // Crunchy wood/stone shatter burst
      const noiseBuf = this.ensureNoiseBuffer(ctx);
      if (noiseBuf) {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuf;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(950 * jitter, now);
        filter.frequency.exponentialRampToValueAtTime(320, now + 0.15);
        filter.Q.value = 1.6;
        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.0001, now);
        nGain.gain.exponentialRampToValueAtTime(0.13, now + 0.006);
        nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
        src.connect(filter);
        filter.connect(nGain);
        nGain.connect(this.sfxGain);
        src.start(now);
        src.stop(now + 0.18);
      }
    } catch {
      // ignore Web Audio glitches
    }
  }

  public setBiomeTheme(theme: WallThemeId, isBoss = false): void {
    this.currentBiomeTheme = theme;
    this.isBossMusic = isBoss;
  }

  public playChainPopSfx(chainDepth = 1): void {
    if (this.muted || this.sfxVolume <= 0) return;
    const ctx = this.init();
    if (!ctx || !this.sfxGain) return;
    try {
      const now = ctx.currentTime;
      const pitch = Math.min(2.2, 1 + chainDepth * 0.14);
      const freqs = [440 * pitch, 659.25 * pitch];
      freqs.forEach((f, idx) => {
        const t = now + idx * 0.032;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * 1.18, t + 0.075);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.068, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
        osc.connect(g);
        g.connect(this.sfxGain!);
        osc.start(t);
        osc.stop(t + 0.1);
      });
    } catch {
      // ignore Web Audio glitches
    }
  }

  public playThermalSynergySfx(): void {
    if (this.muted || this.sfxVolume <= 0) return;
    const ctx = this.init();
    if (!ctx || !this.sfxGain) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.24);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1600, now);
      filter.frequency.exponentialRampToValueAtTime(480, now + 0.22);
      filter.Q.value = 2.0;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.09, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.26);
    } catch {
      // ignore
    }
  }

  public playTrapBoostSfx(): void {
    if (this.muted || this.sfxVolume <= 0) return;
    const ctx = this.init();
    if (!ctx || !this.sfxGain) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.14);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.085, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.16);
    } catch {
      // ignore
    }
  }

  public playGeyserLaunchSfx(combo = 1): void {
    if (this.muted || this.sfxVolume <= 0) return;
    const ctx = this.init();
    if (!ctx || !this.sfxGain) return;
    try {
      const now = ctx.currentTime;
      const pitch = Math.min(1.75, 1 + Math.max(0, combo - 1) * 0.12);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(280 * pitch, now);
      osc.frequency.exponentialRampToValueAtTime(840 * pitch, now + 0.18);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.08, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.21);
    } catch {
      // ignore
    }
  }

  private startChiptuneLoop(): void {
    this.isMusicPlaying = true;
    if (this.bgmIntervalId !== null) return;
    const ctx = this.init();
    if (!ctx) return;

    this.currentStep = 0;
    this.nextNoteTime = ctx.currentTime + 0.05;

    this.bgmIntervalId = window.setInterval(() => {
      if (!this.isMusicPlaying || this.isGamePaused || !this.ctx || !this.musicGain) return;
      if (this.ctx.state !== 'running') return;
      if (this.musicVolume <= 0 || this.muted) {
        this.nextNoteTime = this.ctx.currentTime + 0.05;
        return;
      }
      const preset = getBiomeMusicPreset(this.currentBiomeTheme);
      const activeTempo = preset.tempo + (this.isBossMusic ? 14 : 0);
      const stepDuration = 60 / activeTempo / 4;
      const now = this.ctx.currentTime;
      if (this.nextNoteTime < now - 0.3) {
        this.nextNoteTime = now + 0.02;
      }
      while (this.nextNoteTime < now + 0.14) {
        const t = this.nextNoteTime;
        const step = this.currentStep;

        const bassFreq = preset.bassNotes[step % preset.bassNotes.length];
        if (bassFreq > 0) {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = preset.bassWave;
          const bossAccent = this.isBossMusic && step % 4 === 0 ? 1.18 : 1;
          osc.frequency.setValueAtTime(bassFreq * (this.isBossMusic ? 0.94 : 1), t);
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(preset.bassGain * bossAccent, t + 0.01);
          g.gain.exponentialRampToValueAtTime(0.001, t + stepDuration * 0.88);
          osc.connect(g);
          g.connect(this.musicGain);
          osc.start(t);
          osc.stop(t + stepDuration);
        }

        const leadFreq = preset.leadMelody[step % preset.leadMelody.length];
        if (leadFreq > 0) {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = preset.leadWave;
          osc.frequency.setValueAtTime(leadFreq, t);
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(preset.leadGain, t + 0.012);
          g.gain.exponentialRampToValueAtTime(0.001, t + stepDuration * 0.82);
          osc.connect(g);
          g.connect(this.musicGain);
          osc.start(t);
          osc.stop(t + stepDuration);
        }

        this.nextNoteTime += stepDuration;
        this.currentStep = (this.currentStep + 1) % 64;
      }
    }, 45);
  }

  private stopChiptuneLoop(): void {
    if (this.bgmIntervalId !== null) {
      window.clearInterval(this.bgmIntervalId);
      this.bgmIntervalId = null;
    }
    this.isMusicPlaying = false;
  }

  public onGameStart(): void {
    this.init();
    this.isGamePaused = false;
    this.setMusicVolume(this.musicVolume);
    this.startChiptuneLoop();
  }

  public onPause(): void {
    this.isGamePaused = true;
    if (this.ctx && this.musicGain) {
      this.musicGain.gain.setTargetAtTime((this.musicVolume / 100) * 0.04, this.ctx.currentTime, 0.08);
    }
  }

  public onResume(): void {
    this.isGamePaused = false;
    if (this.ctx && this.musicGain) {
      this.musicGain.gain.setTargetAtTime((this.musicVolume / 100) * 0.18, this.ctx.currentTime, 0.08);
    }
    if (!this.isMusicPlaying) {
      this.startChiptuneLoop();
    }
  }

  public onGameOver(): void {
    this.stopChiptuneLoop();
  }
}

export const audioController = new RetroAudioEngine();
