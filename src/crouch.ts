export const CROUCH_FRAME_MS = 55;
export const PRONE_HOLD_MS = 650;
export const PRONE_FRAME_MS = 70;
export const CRAWL_SPEED = 52;
// Waist lowering in normalized sprite pixels; feet remain at the same baseline.
export const CROUCH_DROP = [0, 7, 45, 57, 91] as const;

export function crouchBody(frame: number) {
  const height = frame <= 4 ? 420 - CROUCH_DROP[frame] : [260, 205, 165, 150][frame - 5];
  return { height, offsetY: 485 - height };
}

export class Crouch {
  private position = 0;
  private held = 0;
  get frame() { return Math.round(this.position); }
  get active() { return this.position > 0; }
  get prone() { return this.frame === 8; }
  get locksFacing() { return this.position > 4; }
  reset() { this.position = 0; this.held = 0; }

  advance(delta: number, down: boolean, grounded: boolean, canFit: (frame: number) => boolean = () => true, quickProne = false) {
    if (!grounded) { this.reset(); return; }
    if (down && quickProne) {
      // Skip the hold delay, then play the same prone poses as a long hold.
      this.position = Math.max(4, this.position); this.held = PRONE_HOLD_MS;
    }
    let remaining = Math.max(0, delta), next = this.position;
    if (down) {
      if (next > 4) this.held = Math.max(this.held, PRONE_HOLD_MS);
      const crouchTime = Math.min(remaining, Math.max(0, PRONE_HOLD_MS - this.held));
      next = Math.min(4, next + crouchTime / CROUCH_FRAME_MS);
      // When already lying down, do not reset the transition to crouch.
      if (this.position > 4) next = this.position;
      remaining -= crouchTime;
      this.held += Math.max(0, delta);
      next = Math.min(8, next + remaining / PRONE_FRAME_MS);
    } else {
      this.held = 0;
      const riseTime = Math.min(remaining, Math.max(0, next - 4) * PRONE_FRAME_MS);
      next -= riseTime / PRONE_FRAME_MS; remaining -= riseTime;
      next = Math.max(0, next - remaining / CROUCH_FRAME_MS);
    }
    // Do not expand the collision body into a platform when standing back up.
    if (next >= this.position || canFit(Math.round(next))) this.position = next;
  }
}
