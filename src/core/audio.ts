/** Petits sons synthétisés (WebAudio) + boucle d'ambiance. Aucun fichier audio requis. */
const NOTES = [261.63, 329.63, 392.0, 523.25, 659.25];

class AudioManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicTimer: number | null = null;
  musicOn = true;

  constructor() {
    // onglet en arrière-plan : on coupe le son (musique comprise), on le rend au retour
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) void this.ctx.suspend();
      else void this.ctx.resume();
    });
  }

  private ensure(): AudioContext | null {
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.25;
        this.master.connect(this.ctx.destination);
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  tone(freq: number, dur = 0.2, type: OscillatorType = 'square', vol = 0.3, delay = 0): void {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  /** Note du Simon (0..4). */
  simon(i: number, dur = 0.35): void {
    this.tone(NOTES[i % NOTES.length], dur, 'triangle', 0.4);
  }

  sfx(name: 'pickup' | 'success' | 'fail' | 'hit' | 'shoot' | 'door' | 'coin' | 'click' | 'bossHit'): void {
    switch (name) {
      case 'pickup': this.tone(880, 0.1); this.tone(1320, 0.15, 'square', 0.3, 0.08); break;
      case 'success': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.35, i * 0.09)); break;
      case 'fail': [300, 220, 160].forEach((f, i) => this.tone(f, 0.25, 'sawtooth', 0.25, i * 0.15)); break;
      case 'hit': this.tone(120, 0.2, 'sawtooth', 0.4); break;
      case 'shoot': this.tone(700, 0.06, 'square', 0.12); break;
      case 'bossHit': this.tone(200, 0.05, 'square', 0.15); break;
      case 'door': this.tone(180, 0.3, 'triangle', 0.3); this.tone(240, 0.3, 'triangle', 0.2, 0.1); break;
      case 'coin': this.tone(988, 0.08); this.tone(1319, 0.2, 'square', 0.3, 0.07); break;
      case 'click': this.tone(600, 0.04, 'square', 0.15); break;
    }
  }

  /** Boucle d'ambiance douce (arpège). Démarre au premier geste de l'utilisateur. */
  startMusic(): void {
    if (this.musicTimer !== null || !this.musicOn) return;
    if (!this.ensure()) return;
    const chords = [[220, 277, 330], [196, 247, 294], [175, 220, 262], [196, 247, 330]];
    let step = 0;
    const tick = () => {
      const c = chords[Math.floor(step / 8) % chords.length];
      this.tone(c[step % 3] * (step % 8 < 4 ? 1 : 2), 0.5, 'sine', 0.06);
      if (step % 8 === 0) this.tone(c[0] / 2, 1.8, 'sine', 0.05);
      step++;
    };
    this.musicTimer = window.setInterval(tick, 260);
  }

  stopMusic(): void {
    if (this.musicTimer !== null) window.clearInterval(this.musicTimer);
    this.musicTimer = null;
  }

  toggleMusic(): boolean {
    this.musicOn = !this.musicOn;
    if (this.musicOn) this.startMusic();
    else this.stopMusic();
    return this.musicOn;
  }
}

export const audio = new AudioManager();
