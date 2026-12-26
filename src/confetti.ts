interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vr: number;
  color: string;
  alpha: number;
  shape: 'rect' | 'circle';
}

const COLORS = ['#d95a38', '#1c7f77', '#d49428', '#e68c6e', '#56a8a1'];

export class ConfettiBurst {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private particles: Particle[] = [];
  private rafId: number | null = null;
  private paused = false;
  private lastTime = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.handleResize();
    window.addEventListener('resize', this.handleResize);
  }

  private handleResize = (): void => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.canvas.width = Math.max(1, Math.floor(width * dpr));
    this.canvas.height = Math.max(1, Math.floor(height * dpr));
    this.ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused && this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    } else if (!paused && this.particles.length > 0 && this.rafId === null) {
      this.lastTime = performance.now();
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  public burst(originX: number, originY: number, accentColor?: string): void {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const palette = accentColor ? [accentColor, accentColor, ...COLORS] : COLORS;
    const count = 42;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const speed = 2.4 + Math.random() * 5.2;
      this.particles.push({
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2.6 - Math.random() * 1.8,
        size: 5 + Math.random() * 5,
        rotation: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.28,
        color: palette[Math.floor(Math.random() * palette.length)],
        alpha: 1,
        shape: Math.random() > 0.35 ? 'rect' : 'circle',
      });
    }
    if (!this.paused && this.rafId === null) {
      this.lastTime = performance.now();
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  public clear(): void {
    this.particles = [];
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.ctx?.clearRect(0, 0, window.innerWidth, window.innerHeight);
  }

  private tick = (now: number): void => {
    if (this.paused || !this.ctx) {
      this.rafId = null;
      return;
    }
    const dt = Math.min(2.2, Math.max(0.5, (now - this.lastTime) / 16.67));
    this.lastTime = now;

    this.ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    const alive: Particle[] = [];
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 0.16 * dt;
      p.vx *= Math.pow(0.985, dt);
      p.rotation += p.vr * dt;
      p.alpha -= 0.015 * dt;

      if (p.alpha > 0.02 && p.y < window.innerHeight + 30) {
        alive.push(p);
        this.ctx.save();
        this.ctx.globalAlpha = Math.max(0, p.alpha);
        this.ctx.translate(p.x, p.y);
        this.ctx.rotate(p.rotation);
        this.ctx.fillStyle = p.color;
        if (p.shape === 'rect') {
          this.ctx.fillRect(-p.size / 2, -p.size * 0.35, p.size, p.size * 0.7);
        } else {
          this.ctx.beginPath();
          this.ctx.arc(0, 0, p.size * 0.42, 0, Math.PI * 2);
          this.ctx.fill();
        }
        this.ctx.restore();
      }
    }

    this.particles = alive;
    if (this.particles.length > 0) {
      this.rafId = requestAnimationFrame(this.tick);
    } else {
      this.rafId = null;
      this.ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    }
  };
}
