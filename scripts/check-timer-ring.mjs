import assert from 'node:assert/strict';
import {
  getRemainingRatio,
  getRingStartRotation,
  getRingStrokeState,
} from '../src/utils/timerRing.ts';

const C = 2 * Math.PI * 130;
const W = 9;

// 1. Ratio clamping & edge cases
assert.equal(getRemainingRatio(1500, 1500), 1);
assert.equal(getRemainingRatio(750, 1500), 0.5);
assert.equal(getRemainingRatio(0, 1500), 0);
assert.equal(getRemainingRatio(2000, 1500), 1);
assert.equal(getRemainingRatio(-10, 1500), 0);
assert.equal(getRemainingRatio(10, 0), 0);

// 2. 100% remaining -> full closed ring
const full = getRingStrokeState(1, C, W);
assert.equal(full.strokeDashoffset, 0);
assert.equal(full.strokeOpacity, 1);

// 3. 50% remaining -> exact visual half circle (dash + cap compensation == C/2)
const half = getRingStrokeState(0.5, C, W);
const visibleHalfArc = (C - half.strokeDashoffset) + W;
assert.ok(Math.abs(visibleHalfArc - C / 2) < 1e-6, `Expected half arc ${C / 2}, got ${visibleHalfArc}`);
assert.equal(half.strokeOpacity, 1);

// 4. Strictly monotonic draining from 1.0 -> 0.0 (offset only increases as remaining drops)
let prevOffset = -1;
for (let pct = 100; pct >= 0; pct--) {
  const s = getRingStrokeState(pct / 100, C, W);
  assert.ok(s.strokeDashoffset >= prevOffset - 1e-9, `Non-monotonic offset at ${pct}%`);
  prevOffset = s.strokeDashoffset;
}

// 5. 0:00 -> completely empty (0% opacity, full offset, no leftover round cap dot)
const empty = getRingStrokeState(0, C, W);
assert.equal(empty.strokeDashoffset, C);
assert.equal(empty.strokeOpacity, 0);

// 6. Rotation aligns start cap tip cleanly at 12 o'clock (-90deg + half-cap angle)
const rot = getRingStartRotation(C, W);
assert.ok(rot > -90 && rot < -87, `Unexpected start rotation: ${rot}`);

console.log('timerRing self-check passed (6/6 assertions)');
