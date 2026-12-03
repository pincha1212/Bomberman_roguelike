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
  | 'enemyKill'
  | 'bossHit'
  | 'bossRoar'
  | 'bossLunge'
  | 'death'
  | 'reward';

class RetroAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private musicVolume = 65;
  private sfxVolume = 80;
  private muted = false;

  private isMusicPlaying = false;
  private isGamePaused = false;
  private bgmIntervalId: number | null = null;
  private currentStep = 0;
  private nextNoteTime = 0;
  private previewDebounceTimer: number | null = null;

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

  public playSfx(kind: SfxKind): void {
    if (this.muted || this.sfxVolume <= 0) return;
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
      enemyKill: [460, 0.09, 'square', 0.06],
      bossHit: [220, 0.12, 'square', 0.07],
      bossRoar: [52, 0.45, 'sawtooth', 0.09],
      bossLunge: [145, 0.16, 'sawtooth', 0.065],
      death: [70, 0.5, 'sawtooth', 0.09],
      reward: [620, 0.18, 'triangle', 0.07],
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

  private startChiptuneLoop(): void {
    this.isMusicPlaying = true;
    if (this.bgmIntervalId !== null) return;
    const ctx = this.init();
    if (!ctx) return;

    this.currentStep = 0;
    this.nextNoteTime = ctx.currentTime + 0.05;

    const tempo = 128;
    const stepDuration = 60 / tempo / 4;
    const bassNotes = [
      110.0, 110.0, 164.81, 110.0, 87.31, 87.31, 130.81, 87.31,
      130.81, 130.81, 196.0, 130.81, 98.0, 98.0, 146.83, 98.0,
    ];
    const leadMelody = [
      440.0, 0, 523.25, 659.25, 698.46, 659.25, 523.25, 0,
      523.25, 587.33, 659.25, 0, 587.33, 523.25, 493.88, 523.25,
      659.25, 0, 698.46, 783.99, 880.0, 783.99, 659.25, 0,
      587.33, 659.25, 698.46, 587.33, 523.25, 493.88, 440.0, 0,
    ];

    this.bgmIntervalId = window.setInterval(() => {
      if (!this.isMusicPlaying || this.isGamePaused || !this.ctx || !this.musicGain) return;
      if (this.ctx.state !== 'running') return;
      if (this.musicVolume <= 0 || this.muted) {
        this.nextNoteTime = this.ctx.currentTime + 0.05;
        return;
      }
      const now = this.ctx.currentTime;
      if (this.nextNoteTime < now - 0.3) {
        this.nextNoteTime = now + 0.02;
      }
      while (this.nextNoteTime < now + 0.14) {
        const t = this.nextNoteTime;
        const step = this.currentStep;

        const bassFreq = bassNotes[step % bassNotes.length];
        if (bassFreq > 0) {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(bassFreq, t);
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(0.22, t + 0.01);
          g.gain.exponentialRampToValueAtTime(0.001, t + stepDuration * 0.88);
          osc.connect(g);
          g.connect(this.musicGain);
          osc.start(t);
          osc.stop(t + stepDuration);
        }

        const leadFreq = leadMelody[step % leadMelody.length];
        if (leadFreq > 0) {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime(leadFreq, t);
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(0.11, t + 0.012);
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
