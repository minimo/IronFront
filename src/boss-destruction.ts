export const BOSS_BURST_TIMES = [0, 300, 580, 840, 1080, 1300, 1500, 1680, 1840, 2000, 2150, 2300];
export const BOSS_FINAL_BLAST_AT = 2600;
export const BOSS_CLEAR_DELAY = 3000;

export type DestructionEvent = { kind: 'burst'; index: number } | { kind: 'final' | 'clear' };

// Gameplay time keeps the sequence paused with the battle. Events fire once,
// including when a frame crosses more than one explosion boundary.
export class BossDestruction {
  private elapsed: number | null = null;
  private burst = 0;
  private vanished = false;
  private cleared = false;

  get active() { return this.elapsed !== null; }

  start() {
    if (this.active) return false;
    this.elapsed = 0;
    return true;
  }

  advance(delta: number): DestructionEvent[] {
    if (this.elapsed === null || this.cleared) return [];
    this.elapsed += Math.max(0, delta);
    const events: DestructionEvent[] = [];
    while (this.burst < BOSS_BURST_TIMES.length && this.elapsed >= BOSS_BURST_TIMES[this.burst]) {
      events.push({ kind: 'burst', index: this.burst++ });
    }
    if (!this.vanished && this.elapsed >= BOSS_FINAL_BLAST_AT) {
      this.vanished = true;
      events.push({ kind: 'final' });
    }
    if (this.elapsed >= BOSS_FINAL_BLAST_AT + BOSS_CLEAR_DELAY) {
      this.cleared = true;
      events.push({ kind: 'clear' });
    }
    return events;
  }

  reset() {
    this.elapsed = null;
    this.burst = 0;
    this.vanished = false;
    this.cleared = false;
  }
}
