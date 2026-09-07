/** Browser-standard layout: also used for DUALSHOCK 4 over USB/Bluetooth. */
export interface PadSnapshot {
  index: number;
  id: string;
  connected: boolean;
  mapping: string;
  axes: readonly number[];
  buttons: readonly { pressed: boolean; value: number }[];
}
export interface ControllerControls {
  left: boolean; right: boolean; up: boolean; down: boolean;
  jump: boolean; fire: boolean; grenade: boolean;
}
export interface ControllerFrame {
  controls: ControllerControls;
  name: string | null;
  unsupported: boolean;
  disconnected: boolean;
  confirm: boolean;
  pause: boolean;
  menuLeft: boolean;
  menuRight: boolean;
}
const neutral = (): ControllerControls => ({ left: false, right: false, up: false, down: false, jump: false, fire: false, grenade: false });
const DEADZONE = 0.25;

export function readGamepads(): readonly (PadSnapshot | null)[] {
  try { return typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : []; }
  catch { return []; } // Unsupported API or a browser permissions policy.
}

export class ControllerInput {
  private active: string | null = null;
  private previous = { confirm: false, pause: false, left: false, right: false };
  private focused = true;
  blur() { this.focused = false; }
  private blockedJump = false;
  private blockedGrenade = false;

  sample(pads: readonly (PadSnapshot | null)[], playing: boolean, focused = true): ControllerFrame {
    const supported = pads.filter((pad): pad is PadSnapshot => Boolean(pad?.connected && pad.mapping === 'standard'));
    const key = (pad: PadSnapshot) => `${pad.index}:${pad.id}`;
    const pad = supported.find(pad => key(pad) === this.active) ?? supported[0];
    const identity = pad ? key(pad) : null;
    const changed = identity !== this.active;
    const disconnected = this.active !== null && changed;
    this.active = identity;
    const down = (index: number) => Boolean(pad?.buttons[index]?.pressed || (pad?.buttons[index]?.value ?? 0) > 0.5);
    const raw: ControllerControls = {
      left: down(14) || (pad?.axes[0] ?? 0) < -DEADZONE,
      right: down(15) || (pad?.axes[0] ?? 0) > DEADZONE,
      up: down(12) || (pad?.axes[1] ?? 0) < -DEADZONE,
      down: down(13) || (pad?.axes[1] ?? 0) > DEADZONE,
      jump: down(0), fire: down(2) || down(7), grenade: down(1) || down(5),
    };
    const buttons = { confirm: down(0), pause: down(9), left: raw.left, right: raw.right };
    // A held button on connect/focus return must not deploy or unpause the game.
    const edge = (action: keyof typeof buttons) => focused && this.focused && !changed && buttons[action] && !this.previous[action];
    const frame: ControllerFrame = {
      controls: neutral(), name: pad?.id ?? null,
      unsupported: !pad && pads.some(pad => pad?.connected), disconnected,
      confirm: edge('confirm'), pause: edge('pause'), menuLeft: edge('left'), menuRight: edge('right'),
    };
    this.previous = buttons;
    this.focused = focused;
    this.blockedJump = raw.jump && (this.blockedJump || !playing || !focused || changed);
    this.blockedGrenade = raw.grenade && (this.blockedGrenade || !playing || !focused || changed);
    if (playing && focused && !disconnected) {
      frame.controls = { ...raw, jump: raw.jump && !this.blockedJump, grenade: raw.grenade && !this.blockedGrenade };
    }
    return frame;
  }
}
