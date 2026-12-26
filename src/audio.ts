/**
 * Rich procedural Web Audio synthesizer for crisp, unmistakable tabletop sound effects:
 * ceramic clacks, slide whooshes, playful UI ticks, dancing victory fanfare, and sad wah-wah lose sound.
 * Zero external audio assets keeps the Playables bundle ultra-small.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private userEnabled = true;
  private platformEnabled = true;
  private paused = false;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        try {
          this.ctx = new AudioCtx();
          const compressor = this.ctx.createDynamicsCompressor();
          compressor.threshold.setValueAtTime(-12, this.ctx.currentTime);
          compressor.knee.setValueAtTime(18, this.ctx.currentTime);
          compressor.ratio.setValueAtTime(4, this.ctx.currentTime);
          compressor.attack.setValueAtTime(0.004, this.ctx.currentTime);
          compressor.release.setValueAtTime(0.14, this.ctx.currentTime);

          this.masterGain = this.ctx.createGain();
          this.masterGain.gain.setValueAtTime(0.88, this.ctx.currentTime);
          this.masterGain.connect(compressor);
          compressor.connect(this.ctx.destination);

          this.buildNoiseBuffer();
        } catch {
          this.ctx = null;
          this.masterGain = null;
        }
      }
    }
    if (this.ctx && this.ctx.state === 'suspended' && this.canPlay()) {
      this.ctx.resume().catch(() => {});
    }
  }

  private buildNoiseBuffer(): void {
    if (!this.ctx) return;
    const len = Math.floor(this.ctx.sampleRate * 0.45);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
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

  /**
   * Ensures AudioContext is actively running before scheduling sound envelopes,
   * preventing silent/clipped first-tap sounds on mobile browsers and WebViews.
   */
  private withReadyContext(fn: (ctx: AudioContext, out: AudioNode, now: number) => void): void {
    if (!this.canPlay()) return;
    this.unlock();
    const ctx = this.ctx;
    const out = this.masterGain;
    if (!ctx || !out) return;

    if (ctx.state === 'running') {
      fn(ctx, out, ctx.currentTime);
    } else {
      ctx
        .resume()
        .then(() => {
          if (this.canPlay() && ctx.state === 'running') {
            fn(ctx, out, ctx.currentTime);
          }
        })
        .catch(() => {});
    }
  }

  private scheduleTone(
    ctx: AudioContext,
    out: AudioNode,
    now: number,
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
    vibratoHz = 0,
    vibratoDepth = 0,
  ): void {
    const start = now + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), start + duration);
    }

    if (vibratoHz > 0 && vibratoDepth > 0) {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(vibratoHz, start);
      lfoGain.gain.setValueAtTime(vibratoDepth, start);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(start);
      lfo.stop(start + duration + 0.04);
    }

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(gain);
    gain.connect(out);

    osc.start(start);
    osc.stop(start + duration + 0.03);
  }

  private scheduleNoise(
    ctx: AudioContext,
    out: AudioNode,
    now: number,
    filterType: BiquadFilterType,
    freq: number,
    endFreq: number,
    q: number,
    duration: number,
    volume: number,
    delay = 0,
  ): void {
    if (!this.noiseBuffer) return;
    const start = now + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(q, start);
    filter.frequency.setValueAtTime(freq, start);
    if (endFreq !== freq) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(60, endFreq), start + duration);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);

    src.start(start);
    src.stop(start + duration + 0.02);
  }

  public playPlace(isX: boolean): void {
    const base = isX ? 410 : 330;
    this.withReadyContext((ctx, out, now) => {
      // Crisp ceramic tile clack
      this.scheduleNoise(ctx, out, now, 'bandpass', isX ? 1850 : 1450, 750, 2.2, 0.055, 0.24);
      // Warm woody body thump + harmonic marimba ring
      this.scheduleTone(ctx, out, now, base, base * 0.52, 0.12, 'triangle', 0.34);
      this.scheduleTone(ctx, out, now, base * 2, base * 1.4, 0.08, 'sine', 0.14);
    });
  }

  public playPickUp(): void {
    this.withReadyContext((ctx, out, now) => {
      // Satisfying upward cork/tile lift pop
      this.scheduleTone(ctx, out, now, 340, 620, 0.095, 'sine', 0.26);
      this.scheduleTone(ctx, out, now, 680, 920, 0.06, 'triangle', 0.12, 0.02);
    });
  }

  public playPutDown(): void {
    this.withReadyContext((ctx, out, now) => {
      this.scheduleTone(ctx, out, now, 460, 270, 0.085, 'sine', 0.2);
      this.scheduleNoise(ctx, out, now, 'lowpass', 900, 350, 1, 0.04, 0.1);
    });
  }

  public playRelocate(isX: boolean): void {
    const base = isX ? 440 : 360;
    this.withReadyContext((ctx, out, now) => {
      // Smooth glide whoosh
      this.scheduleNoise(ctx, out, now, 'bandpass', 600, 1900, 1.8, 0.11, 0.16);
      this.scheduleTone(ctx, out, now, base * 0.85, base * 1.25, 0.085, 'sine', 0.18);
      // Solid ceramic snap on landing
      this.scheduleNoise(ctx, out, now, 'bandpass', isX ? 2100 : 1650, 820, 2.4, 0.06, 0.28, 0.075);
      this.scheduleTone(ctx, out, now, base * 1.18, base * 0.56, 0.14, 'triangle', 0.36, 0.075);
    });
  }

  public playInvalid(): void {
    this.withReadyContext((ctx, out, now) => {
      this.scheduleTone(ctx, out, now, 195, 145, 0.09, 'sawtooth', 0.11, 0);
      this.scheduleTone(ctx, out, now, 170, 120, 0.12, 'sawtooth', 0.11, 0.09);
    });
  }

  public playClick(): void {
    this.withReadyContext((ctx, out, now) => {
      this.scheduleTone(ctx, out, now, 620, 480, 0.045, 'triangle', 0.16);
      this.scheduleNoise(ctx, out, now, 'highpass', 2400, 1600, 1, 0.022, 0.08);
    });
  }

  /**
   * Joyful, bouncy dance fanfare with clap pops and shimmering chord finale.
   */
  public playWin(): void {
    this.withReadyContext((ctx, out, now) => {
      // Upbeat dancing melody (C5 E5 G5 E5 C6)
      this.scheduleTone(ctx, out, now, 523.25, 523.25, 0.16, 'triangle', 0.28, 0.0);
      this.scheduleTone(ctx, out, now, 659.25, 659.25, 0.16, 'triangle', 0.28, 0.1);
      this.scheduleTone(ctx, out, now, 783.99, 783.99, 0.16, 'triangle', 0.3, 0.2);
      this.scheduleTone(ctx, out, now, 659.25, 659.25, 0.13, 'triangle', 0.24, 0.31);
      this.scheduleTone(ctx, out, now, 1046.5, 1046.5, 0.48, 'triangle', 0.34, 0.41, 5.5, 8);
      // Warm sparkling harmony chord under the high note
      this.scheduleTone(ctx, out, now, 523.25, 523.25, 0.46, 'sine', 0.18, 0.41);
      this.scheduleTone(ctx, out, now, 659.25, 659.25, 0.46, 'sine', 0.18, 0.41);
      this.scheduleTone(ctx, out, now, 783.99, 783.99, 0.46, 'sine', 0.16, 0.41);
      // Rhythmic celebration claps / confetti pops
      this.scheduleNoise(ctx, out, now, 'bandpass', 1800, 1200, 1.3, 0.07, 0.22, 0.2);
      this.scheduleNoise(ctx, out, now, 'bandpass', 2000, 1300, 1.3, 0.07, 0.25, 0.41);
      this.scheduleNoise(ctx, out, now, 'highpass', 3200, 2600, 0.8, 0.12, 0.14, 0.56);
    });
  }

  /**
   * Classic playful sad "wah-wah-wah-waaaah" descending crying trombone sound.
   */
  public playLose(): void {
    this.withReadyContext((ctx, out, now) => {
      // Bb4 -> A4 -> Ab4 -> G4 wobble cry
      this.scheduleTone(ctx, out, now, 349.23, 336.0, 0.24, 'sawtooth', 0.16, 0.0);
      this.scheduleTone(ctx, out, now, 349.23, 336.0, 0.24, 'triangle', 0.2, 0.0);

      this.scheduleTone(ctx, out, now, 329.63, 315.0, 0.24, 'sawtooth', 0.16, 0.26);
      this.scheduleTone(ctx, out, now, 329.63, 315.0, 0.24, 'triangle', 0.2, 0.26);

      this.scheduleTone(ctx, out, now, 311.13, 294.0, 0.26, 'sawtooth', 0.16, 0.52);
      this.scheduleTone(ctx, out, now, 311.13, 294.0, 0.26, 'triangle', 0.2, 0.52);

      this.scheduleTone(ctx, out, now, 293.66, 250.0, 0.62, 'sawtooth', 0.15, 0.78, 6.2, 12);
      this.scheduleTone(ctx, out, now, 293.66, 250.0, 0.62, 'triangle', 0.22, 0.78, 6.2, 10);

      // Tiny cartoon sniffle noise at the end
      this.scheduleNoise(ctx, out, now, 'bandpass', 1400, 2300, 2.5, 0.11, 0.1, 1.38);
    });
  }

  public playDraw(): void {
    this.withReadyContext((ctx, out, now) => {
      this.scheduleTone(ctx, out, now, 392.0, 392.0, 0.18, 'triangle', 0.22, 0);
      this.scheduleTone(ctx, out, now, 369.99, 349.23, 0.28, 'triangle', 0.22, 0.17);
      this.scheduleTone(ctx, out, now, 293.66, 293.66, 0.28, 'sine', 0.14, 0.17);
    });
  }

  public playHint(): void {
    this.withReadyContext((ctx, out, now) => {
      this.scheduleTone(ctx, out, now, 659.25, 659.25, 0.12, 'sine', 0.22, 0);
      this.scheduleTone(ctx, out, now, 987.77, 987.77, 0.24, 'triangle', 0.22, 0.08);
      this.scheduleTone(ctx, out, now, 1318.5, 1318.5, 0.28, 'sine', 0.1, 0.14);
    });
  }

  public playAchievement(): void {
    this.withReadyContext((ctx, out, now) => {
      this.scheduleTone(ctx, out, now, 587.33, 587.33, 0.14, 'triangle', 0.22, 0);
      this.scheduleTone(ctx, out, now, 739.99, 739.99, 0.14, 'triangle', 0.22, 0.09);
      this.scheduleTone(ctx, out, now, 880.0, 880.0, 0.16, 'triangle', 0.24, 0.18);
      this.scheduleTone(ctx, out, now, 1174.66, 1174.66, 0.42, 'sine', 0.26, 0.27);
      this.scheduleNoise(ctx, out, now, 'highpass', 3000, 2400, 0.9, 0.1, 0.12, 0.27);
    });
  }

  public playTournamentWin(): void {
    this.withReadyContext((ctx, out, now) => {
      // Grand ascending royal fanfare
      this.scheduleTone(ctx, out, now, 523.25, 523.25, 0.15, 'triangle', 0.28, 0.0);
      this.scheduleTone(ctx, out, now, 523.25, 523.25, 0.12, 'triangle', 0.24, 0.14);
      this.scheduleTone(ctx, out, now, 523.25, 523.25, 0.12, 'triangle', 0.24, 0.25);
      this.scheduleTone(ctx, out, now, 659.25, 659.25, 0.22, 'triangle', 0.3, 0.38);
      this.scheduleTone(ctx, out, now, 783.99, 783.99, 0.22, 'triangle', 0.3, 0.56);
      this.scheduleTone(ctx, out, now, 1046.5, 1046.5, 0.65, 'triangle', 0.36, 0.74, 5.5, 9);
      this.scheduleTone(ctx, out, now, 523.25, 523.25, 0.65, 'sine', 0.2, 0.74);
      this.scheduleTone(ctx, out, now, 659.25, 659.25, 0.65, 'sine', 0.2, 0.74);
      this.scheduleTone(ctx, out, now, 783.99, 783.99, 0.65, 'sine', 0.18, 0.74);
      // Celebration claps / sparkle pops
      this.scheduleNoise(ctx, out, now, 'bandpass', 1900, 1200, 1.3, 0.08, 0.24, 0.38);
      this.scheduleNoise(ctx, out, now, 'bandpass', 2100, 1300, 1.3, 0.08, 0.26, 0.56);
      this.scheduleNoise(ctx, out, now, 'bandpass', 2300, 1400, 1.1, 0.12, 0.28, 0.74);
      this.scheduleNoise(ctx, out, now, 'highpass', 3200, 2600, 0.8, 0.2, 0.16, 0.9);
    });
  }
}
