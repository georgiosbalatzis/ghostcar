import test from "node:test";
import assert from "node:assert/strict";
import { smoothPath } from "../../src/domain/trackPath.js";
import { createDriverPath, placeOnRoad, poseAt } from "../../src/scene/carPose.js";
import { buildCentreline } from "../../src/scene/trackGeometry.js";

const RADIUS = 500;
const ring = (samples) =>
  Array.from({ length: samples }, (_, i) => {
    const a = (i / samples) * Math.PI * 2;
    return { x: Math.cos(a) * RADIUS, y: 0, z: Math.sin(a) * RADIUS };
  });

const path = createDriverPath(smoothPath(ring(200), 2400));

test("A car on a circle follows the path and its tangent", () => {
  for (const fraction of [0.1, 0.25, 0.5, 0.73, 0.9]) {
    const pose = poseAt(path, fraction);
    // The samples stop one step short of a full circle.
    const a = fraction * (199 / 200) * Math.PI * 2;
    assert.ok(
      Math.hypot(pose.x - Math.cos(a) * RADIUS, pose.z - Math.sin(a) * RADIUS) < 0.05,
      `position at ${fraction}`
    );
    // The tangent is (-sin a, cos a), and heading uses atan2(dx, dz).
    const expected = Math.atan2(-Math.sin(a), Math.cos(a));
    const error = Math.abs(Math.atan2(Math.sin(pose.heading - expected), Math.cos(pose.heading - expected)));
    assert.ok((error * 180) / Math.PI < 1, `heading at ${fraction}: ${error}`);
  }
});

test("A stopped car keeps its heading", () => {
  const still = createDriverPath(Array.from({ length: 50 }, () => ({ x: 1, y: 0, z: 1 })));
  const pose = { heading: 1.25 };
  poseAt(still, 0.5, pose);
  assert.equal(pose.heading, 1.25);
});

test("Road height is found again after a scrub jump", () => {
  // The driver's samples are 3 m too high to check that the road sets the height.
  const climbing = ring(200).map((p, i) => ({ ...p, y: (i / 200) * 10 }));
  const c = buildCentreline(
    climbing,
    climbing.map((_, i) => i),
    { sigma: 4 }
  );
  const state = {};
  const driver = createDriverPath(
    smoothPath(
      climbing.map((p) => ({ ...p, y: p.y + 3 })),
      2400
    )
  );
  const early = poseAt(driver, 0.2);
  placeOnRoad(c, early, state);
  const roadY = state.y;
  assert.ok(Math.abs(roadY - (early.y - 3)) < 0.6, `road ${roadY} vs driver ${early.y}`);
  assert.ok(state.pitch > 0, "climbing");
  // A jump across the lap forces a search beyond the cursor window.
  const late = poseAt(driver, 0.75);
  placeOnRoad(c, late, state);
  assert.ok(Math.abs(state.y - (late.y - 3)) < 0.6, `after jump ${state.y} vs ${late.y - 3}`);
});
