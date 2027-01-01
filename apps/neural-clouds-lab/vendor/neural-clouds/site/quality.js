// Budgets range from software rendering to a 4K viewport. Keep the cost of
// adjacent changes small. A low resolution display can still use finer steps.
// Each entry sets the pixel ceiling and ray-step multiplier.
// Smaller steps provide more detail even after reaching the pixel ceiling.
const levels = [
  [78000, 1.4],
  [120000, 1.4],
  [178000, 1.4],
  [264000, 1.4],
  [390000, 1],
  [590000, 1],
  [805000, 1],
  [1100000, 0.77],
  [1480000, 0.77],
  [1950000, 0.77],
  [2370000, 0.53],
  [2800000, 0.53],
  [3540000, 0.53],
  [4400000, 0.45],
  [5490000, 0.38],
  [6900000, 0.38],
  [8847360, 0.38],
];
const target = 30;
export function adaptiveQuality(coarse, software = false) {
  const max = coarse ? 11 : levels.length - 1;
  const steady = { level: software ? 1 : coarse ? 5 : 11, fast: 0 };
  let sunset = null;
  function state(moving) {
    if (!moving) return steady;
    if (!sunset) sunset = { level: steady.level, fast: 0 };
    return sunset;
  }
  return {
    sample(moving, fps) {
      const s = state(moving);
      // Respond quickly to overload. Require sustained headroom to grow.
      s.fast = fps > target * 1.3 ? s.fast + 1 : 0;
      let change = 0;
      if (fps < target * 0.7) change = -2;
      else if (fps < target * 0.94) change = -1;
      else if (s.fast >= 2) change = fps > target * 2.1 ? 2 : 1;
      if (change) {
        s.level = Math.max(0, Math.min(max, s.level + change));
        s.fast = 0;
      }
    },
    current(moving) {
      const { level } = state(moving);
      const [limit, step] = levels[level];
      return { limit, step, samples: coarse ? 1 : 1.3 };
    },
  };
}
export const high = { limit: 9437184, step: 0.38, samples: 1.6 };
export const eco = { limit: 320000, step: 1.5, samples: 1 };
