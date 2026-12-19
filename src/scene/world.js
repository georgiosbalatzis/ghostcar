// OpenF1 gives x and y in decimetres on the ground plane and z as elevation. Convert the track, cars and start line to one frame in metres.
// World x and z match the 2D map axes and flip. World y is elevation above the lowest road point, scaled by relief.
const DECIMETRES_PER_METRE = 10;
export const GROUND_DROP = 1; // the ground sits this far below the lowest road point

export function createWorldFrame(reference, { flip = false, relief = 1 } = {}) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const p of reference || []) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
    minZ = Math.min(minZ, p.z);
    maxZ = Math.max(maxZ, p.z);
  }
  if (!(maxX >= minX)) [minX, maxX, minY, maxY, minZ, maxZ] = [0, 0, 0, 0, 0, 0];
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const sign = flip ? -1 : 1;
  const width = (maxX - minX) / DECIMETRES_PER_METRE;
  const depth = (maxY - minY) / DECIMETRES_PER_METRE;
  const height = (relief * (maxZ - minZ)) / DECIMETRES_PER_METRE;
  return {
    toWorld: (p) => ({
      x: (sign * (p.x - cx)) / DECIMETRES_PER_METRE,
      y: (relief * (p.z - minZ)) / DECIMETRES_PER_METRE,
      z: (p.y - cy) / DECIMETRES_PER_METRE,
    }),
    bounds: { width, depth, height, diagonal: Math.hypot(width, depth, height) || 1 },
    groundY: -GROUND_DROP,
  };
}
