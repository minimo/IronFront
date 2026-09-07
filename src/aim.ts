// Horizontal + four in-betweens + vertical. Angles follow the drawn barrels.
export const AIM_ANGLES = [0, 26, 40, 52, 58, 90] as const;
export const AIM_FRAME_MS = 40;

export function advanceAim(position: number, up: boolean, delta: number) {
  const step = Math.max(0, delta) / AIM_FRAME_MS;
  return Math.max(0, Math.min(AIM_ANGLES.length - 1, position + (up ? step : -step)));
}

export function aimFrame(position: number) {
  return Math.round(Math.max(0, Math.min(AIM_ANGLES.length - 1, position)));
}

export function aimDirection(frame: number, facing: number) {
  if (frame === AIM_ANGLES.length - 1) return { x: 0, y: -1 };
  const angle = AIM_ANGLES[frame] * Math.PI / 180;
  return { x: Math.cos(angle) * facing, y: -Math.sin(angle) };
}
