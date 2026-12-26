/**
 * Procedural Web Audio synthesizer for crisp, tactile ceramic/wood sounds.
 * Zero external audio assets keeps the Playables bundle ultra-small.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private userEnabled = true;
  private platformEnabled = true;
  private paused = false;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        try {
          this.ctx = new AudioCtx();
        } catch {
          this.ctx = null;
        }
      }
    }
    if (this.ctx && this.ctx.state === 'suspended' && this.canPlay()) {
      this.ctx.resume().catch(() => {});
    }
  }

  public setUserEnabled(enabled: boolean): void {
    this.userEnabled = enabled;
    this.syncContextState();
  }

  public setPlatformEnabled(enabled: boolean): void {
    this.platformEnabled = enabled;
    this.syncContextState();
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    this.syncContextState();
  }

  public isEffectiveEnabled(): boolean {
    return this.userEnabled && this.platformEnabled;
  }

  private canPlay(): boolean {
    return this.userEnabled && this.platformEnabled && !this.paused;
  }

  private syncContextState(): void {
    if (!this.ctx) return;
    if (!this.canPlay() && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    } else if (this.canPlay() && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
  ): void {
    if (!this.canPlay()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playPlace(isX: boolean): void {
    const base = isX ? 340 : 290;
    this.tone(base, base * 0.55, 0.085, 'triangle', 0.16);
    this.tone(base * 1.9, base * 1.3, 0.045, 'sine', 0.05);
  }

  public playPickUp(): void {
    this.tone(360, 560, 0.065, 'sine', 0.09);
  }

  public playPutDown(): void {
    this.tone(420, 300, 0.055, 'sine', 0.07);
  }

  public playRelocate(isX: boolean): void {
    const base = isX ? 390 : 330;
    this.tone(base * 0.85, base * 1.15, 0.06, 'sine', 0.08);
    this.tone(base * 1.2, base * 0.62, 0.095, 'triangle', 0.16, 0.055);
  }

  public playInvalid(): void {
    this.tone(175, 130, 0.09, 'sine', 0.08);
  }

  public playClick(): void {
    this.tone(520, 440, 0.035, 'sine', 0.055);
  }

  public playWin(): void {
    this.tone(523.25, 523.25, 0.22, 'triangle', 0.11, 0);
    this.tone(659.25, 659.25, 0.24, 'triangle', 0.11, 0.09);
    this.tone(783.99, 783.99, 0.32, 'triangle', 0.12, 0.18);
    this.tone(1046.5, 1046.5, 0.42, 'sine', 0.09, 0.27);
  }

  public playLose(): void {
    this.tone(392, 349.23, 0.2, 'triangle', 0.09, 0);
    this.tone(329.63, 261.63, 0.32, 'sine', 0.09, 0.15);
  }

  public playDraw(): void {
    this.tone(440, 440, 0.18, 'sine', 0.08, 0);
    this.tone(440, 415, 0.24, 'sine', 0.07, 0.14);
  }
}
