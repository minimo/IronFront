export const WALK_FRAMES = 12;
export const WALK_HALF_STEP = 76;
export const WALK_STRIDE = WALK_HALF_STEP * 4;
export type Joint = { x: number; y: number };

/** A grounded stance followed by a low swing; the other leg is half a cycle ahead. */
export function walkFoot(phase: number, ground: number): Joint {
  const p = ((phase % 1) + 1) % 1;
  if (p < 0.5) return { x: -WALK_HALF_STEP + WALK_STRIDE * p, y: ground };
  const t = (p - 0.5) * 2;
  return {
    x: WALK_HALF_STEP * Math.cos(Math.PI * t),
    y: ground - Math.sin(Math.PI * t) * 26,
  };
}

/** Solve a two-segment leg with its knee bending toward the left-facing toe. */
export function walkKnee(hip: Joint, ankle: Joint, thigh: number, shin: number): Joint {
  const dx = ankle.x - hip.x, dy = ankle.y - hip.y;
  const distance = Math.max(0.001, Math.hypot(dx, dy));
  const reach = Math.min(distance, thigh + shin - 0.001);
  const along = (thigh * thigh - shin * shin + reach * reach) / (2 * reach);
  const across = Math.sqrt(Math.max(0, thigh * thigh - along * along));
  return { x: hip.x + dx / distance * along - dy / distance * across,
    y: hip.y + dy / distance * along + dx / distance * across };
}

/** Retain phase on stopping, then finish the current step into double support. */
export class EnemyGait {
  phase = 0;
  update(delta: number, distance: number, walking: boolean, grounded: boolean) {
    if (!grounded) return;
    if (walking) this.phase = (this.phase + Math.abs(distance) / WALK_STRIDE) % 1;
    else {
      const contact = Math.max(0, Math.ceil((this.phase - 1e-9) * 2) / 2);
      this.phase = Math.min(contact, this.phase + Math.max(0, delta) / 500) % 1;
    }
  }
  get frame() { return Math.floor(this.phase * WALK_FRAMES + 1e-8) % WALK_FRAMES; }
}
