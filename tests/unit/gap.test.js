import assert from "node:assert/strict";
import test from "node:test";
import {
  applyClockOffsets,
  buildGapTrace,
  distanceAtTimeOnGrid,
  dominanceSegments,
  sectorTicks,
  sectorTrackFractions,
  timeAtDistanceOnGrid,
} from "../../src/domain/gap.js";
import { buildTimeIndex } from "../../src/domain/timing.js";

const START = Date.parse("2025-09-06T14:00:00.000Z");

// The circular fixture can vary radius and sample spacing independently of lap progress.
// A clock offset delays every sample timestamp.
function driver({
  slot,
  label,
  lap,
  angleAt = (t) => t / lap,
  radius = 1000,
  offset = 0.1,
  step = 0.27,
  sectors,
  clock = 0,
}) {
  const path = [];
  for (let t = offset; t < lap; t += step) {
    const a = angleAt(t) * Math.PI * 2;
    const r = typeof radius === "function" ? radius(angleAt(t)) : radius;
    path.push({ date: new Date(START + (t + clock) * 1000).toISOString(), x: r * Math.cos(a), y: r * Math.sin(a) });
  }
  const pathTimes = buildTimeIndex(path, new Date(START).toISOString(), lap);
  return { slot, label, path, pathTimes, lapDuration: lap, sectors: sectors || [lap / 3, lap / 3, lap / 3] };
}
const model = (...drivers) => ({ drivers, duration: Math.max(...drivers.map((d) => d.lapDuration)) });

test("Same-point gap grows steadily across different lines", () => {
  const a = driver({ slot: 1, label: "VER", lap: 80 });
  // NOR runs wider in the first half, so distance along its own line would run ahead of VER's.
  const wide = (share) => 1000 + (share < 0.5 ? 40 * Math.sin(share * 2 * Math.PI) : 0);
  const b = driver({ slot: 2, label: "NOR", lap: 80.5, radius: wide, offset: 0.2 });
  const trace = buildGapTrace(model(a, b));
  assert.equal(trace.reliable, true, trace.reason);
  assert.equal(trace.reference, 1);
  const gaps = trace.series[0].gaps;
  assert.equal(gaps[0], 0);
  assert.ok(Math.abs(gaps.at(-1) - 0.5) < 1e-9);
  for (const k of [100, 200, 300]) {
    const expected = 0.5 * trace.d[k];
    assert.ok(Math.abs(gaps[k] - expected) < 0.03, `at ${trace.d[k].toFixed(2)}: ${gaps[k]} vs ${expected}`);
  }
  assert.equal(trace.checks.length, 2);
  assert.ok(Math.abs(timeAtDistanceOnGrid(trace, 1, 0.5) - 40) < 0.05);
  assert.ok(Math.abs(distanceAtTimeOnGrid(trace, 1, 40) - 0.5) < 0.001);
});

test("Sector and position disagreement makes a gap unreliable", () => {
  const a = driver({ slot: 1, label: "VER", lap: 80 });
  // No single clock offset can explain a late first sector crossing and a correct second crossing.
  const b = driver({ slot: 2, label: "NOR", lap: 80.5, sectors: [27.433, 26.233, 26.834] });
  const trace = buildGapTrace(model(a, b));
  assert.equal(trace.reliable, false);
  assert.match(trace.reason, /τομέων \(Τ\d\)/);
  assert.deepEqual(dominanceSegments(trace), []);
});

test("Sector crossings reveal and correct a late location clock", () => {
  const a = driver({ slot: 1, label: "VER", lap: 80 });
  const b = driver({ slot: 2, label: "NOR", lap: 80.5, clock: 0.15 });
  const trace = buildGapTrace(model(a, b));
  assert.equal(trace.reliable, true, trace.reason);
  assert.ok(Math.abs(trace.offsets[2] - 0.15) < 0.02, `offset ${trace.offsets[2]}`);
  const k = 200;
  assert.ok(Math.abs(trace.series[0].gaps[k] - 0.5 * trace.d[k]) < 0.03, `gap ${trace.series[0].gaps[k]}`);
  const replay = applyClockOffsets(model(a, b), trace);
  assert.equal(replay.drivers[0].pathTimes, a.pathTimes);
  assert.ok(Math.abs(b.pathTimes[10] - replay.drivers[1].pathTimes[10] - trace.offsets[2]) < 1e-9);
  const lateModel = model(a, driver({ slot: 2, label: "NOR", lap: 80.5, clock: 0.9, offset: 0.05 }));
  const late = buildGapTrace(lateModel);
  assert.equal(late.reliable, false);
  assert.equal(applyClockOffsets(lateModel, late), lateModel);
});

test("incomplete position data is refused before any calculation", () => {
  const a = driver({ slot: 1, label: "VER", lap: 80 });
  const b = driver({ slot: 2, label: "NOR", lap: 80.5 });
  b.path.splice(100, 12); // ~3 s without samples
  b.pathTimes.splice(100, 12);
  const trace = buildGapTrace(model(a, b));
  assert.equal(trace.reliable, false);
  assert.match(trace.reason, /^NOR: Κενό/);
  assert.equal(buildGapTrace(model(a)), null);
});

test("Dominance marks the faster driver on each stretch", () => {
  const lapB = 81;
  const nor = (t) => (t < 38 ? t / 76 : 0.5 + (t - 38) / ((lapB - 38) * 2));
  const a = driver({ slot: 1, label: "VER", lap: 80 });
  // Its true sector ends (lap shares 1/3 and 2/3): 25.333 s and 52.333 s.
  const b = driver({ slot: 2, label: "NOR", lap: lapB, angleAt: nor, sectors: [76 / 3, 27, lapB - 157 / 3] });
  const trace = buildGapTrace(model(a, b));
  assert.equal(trace.reliable, true, trace.reason);
  const segments = dominanceSegments(trace);
  assert.deepEqual(
    segments.map((segment) => segment.slot),
    [2, 1]
  );
  assert.ok(Math.abs(segments[0].to - 0.5) < 0.05, `handover at ${segments[0].to}`);
  assert.equal(segments[0].from, 0);
  assert.equal(segments.at(-1).to, 1);
});

test("stretches where neither driver is clearly faster have no owner", () => {
  const a = driver({ slot: 1, label: "VER", lap: 80 });
  const b = driver({ slot: 2, label: "NOR", lap: 80.001, offset: 0.2 });
  const trace = buildGapTrace(model(a, b));
  assert.equal(trace.reliable, true, trace.reason);
  assert.deepEqual(dominanceSegments(trace), []);
});

test("Time-axis ticks mark the fastest driver's sector ends", () => {
  const a = driver({ slot: 1, label: "VER", lap: 80, sectors: [26, 28, 26] });
  const b = driver({ slot: 2, label: "NOR", lap: 80.5 });
  assert.deepEqual(sectorTicks(model(a, b)), [26 / 80.5, 54 / 80.5]);
  assert.deepEqual(sectorTicks(model({ ...a, sectors: [null, 28, 26] }, b)), []);
});

test("Trusted sector lines mark the fastest driver's crossings", () => {
  const a = driver({ slot: 1, label: "VER", lap: 80, sectors: [20, 30, 30] });
  const b = driver({ slot: 2, label: "NOR", lap: 80.5, sectors: [20.2, 30.1, 30.2] });
  const drivers = model(a, b);
  const trace = buildGapTrace(drivers);
  assert.equal(trace.reliable, true, trace.reason);
  const [first, second] = sectorTrackFractions(trace, drivers);
  assert.ok(Math.abs(first - 0.25) < 0.02, `${first}`);
  assert.ok(Math.abs(second - 0.625) < 0.02, `${second}`);
  assert.deepEqual(sectorTrackFractions({ ...trace, reliable: false }, drivers), []);
  assert.deepEqual(sectorTrackFractions(null, drivers), []);
});
