export const THROW_FRAME_COUNT = 8;
export const THROW_FRAME_MS = 80;
export const THROW_RELEASE_FRAME = 4;
export const THROW_DURATION_MS = THROW_FRAME_COUNT * THROW_FRAME_MS;

// Driven by gameplay time: pause freezes both the pose and the release event.
export class GrenadeThrow {
  private elapsed = THROW_DURATION_MS;

  get active() { return this.elapsed < THROW_DURATION_MS; }
  get frame(): number | null {
    return this.active ? Math.floor(this.elapsed / THROW_FRAME_MS) : null;
  }

  start() {
    if (this.active) return false;
    this.elapsed = 0;
    return true;
  }

  // Return true exactly once, when the hand opens in the fifth frame.
  advance(delta: number) {
    const before = this.elapsed;
    this.elapsed = Math.min(THROW_DURATION_MS, before + Math.max(0, delta));
    const releaseAt = THROW_RELEASE_FRAME * THROW_FRAME_MS;
    return before < releaseAt && this.elapsed >= releaseAt;
  }

  reset() { this.elapsed = THROW_DURATION_MS; }
}
