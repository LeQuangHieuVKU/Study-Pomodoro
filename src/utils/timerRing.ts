export interface RingStrokeState {
  remainingRatio: number;
  strokeDashoffset: number;
  strokeOpacity: number;
}

/**
 * Clamp remaining / total strictly to [0, 1].
 * 1 = full session remaining (100%), 0 = timer finished (0%).
 */
export function getRemainingRatio(remaining: number, total: number): number {
  if (!Number.isFinite(remaining) || !Number.isFinite(total) || total <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(1, remaining / total));
}

/**
 * Rotate SVG circle start slightly clockwise from -90deg (12 o'clock)
 * so rounded caps begin cleanly at 12 o'clock and hit exact 6/3/9 o'clock marks.
 */
export function getRingStartRotation(circumference: number, strokeWidth: number): number {
  if (circumference <= 0) return -90;
  return -90 + ((strokeWidth / 2) / circumference) * 360;
}

/**
 * Compute SVG strokeDashoffset & strokeOpacity for a draining circular progress ring (100% -> 0%).
 * Compensates for round linecap overhang so the gap opens smoothly without hiding the initial drain,
 * aligns 50% exactly at half-circle, and fades out to 0% with no lingering dot at 0:00.
 */
export function getRingStrokeState(
  rawRatio: number,
  circumference: number,
  strokeWidth: number
): RingStrokeState {
  const remainingRatio = Number.isFinite(rawRatio) ? Math.max(0, Math.min(1, rawRatio)) : 0;

  if (circumference <= 0 || remainingRatio <= 0) {
    return {
      remainingRatio: 0,
      strokeDashoffset: circumference,
      strokeOpacity: 0,
    };
  }

  if (remainingRatio >= 1) {
    return {
      remainingRatio: 1,
      strokeDashoffset: 0,
      strokeOpacity: 1,
    };
  }

  // Smoothly ramp cap compensation over the first 0.5% drain so there is no visual pop at t=0,
  // yet the draining gap becomes visible within a few seconds even on 25-minute sessions.
  const capRamp = Math.min(1, (1 - remainingRatio) / 0.005);
  const capCompensation = strokeWidth * capRamp;
  const dashLength = Math.max(0, remainingRatio * circumference - capCompensation);
  const minCapRatio = strokeWidth / circumference;
  const strokeOpacity =
    remainingRatio < minCapRatio ? Math.max(0, remainingRatio / minCapRatio) : 1;

  return {
    remainingRatio,
    strokeDashoffset: circumference - dashLength,
    strokeOpacity,
  };
}
