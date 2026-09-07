export const DOWN_DOUBLE_TAP_MS = 250;

// Track physical input edges, including taps shorter than a rendered frame.
// Multiple held sources (S, Down, touch, controller) are one down input.
export class DownDoubleTap {
  private held = new Set<string>();
  private previousPress = -Infinity;
  private pending = false;

  set(source: string, down: boolean, now: number, eligible: boolean) {
    const wasDown = this.held.size > 0;
    if (down) this.held.add(source); else this.held.delete(source);
    if (!down || wasDown) return;
    if (!eligible) { this.cancel(); return; }
    if (now - this.previousPress <= DOWN_DOUBLE_TAP_MS) {
      this.pending = true;
      this.previousPress = -Infinity;
    } else this.previousPress = now;
  }

  consume() { const result = this.pending; this.pending = false; return result; }
  cancel() { this.previousPress = -Infinity; this.pending = false; }
}
