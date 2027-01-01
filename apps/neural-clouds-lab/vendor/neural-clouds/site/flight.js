// Durations in seconds. Each shot has its own camera path in the same volume.
export const shots = [
  { name: 'First light', start: 0, end: 5, image: 'dawn' },
  { name: 'Cloud passage', start: 5, end: 10, image: 'passage' },
  { name: 'Light scattering', start: 10, end: 15, image: 'scatter' },
  { name: 'Open water', start: 15, end: 20, image: 'water' },
  { name: 'Sunset', start: 20, end: 24, image: 'silver' },
  { name: 'Last light', start: 24, end: 30, image: 'crest' },
];
export const duration = shots.at(-1).end;
export const clamp = (v, l = 0, h = 1) => Math.min(h, Math.max(l, v));
export const shotAt = (t) =>
  Math.max(
    0,
    shots.findLastIndex((s) => s.start <= t)
  );
const smooth = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;
export function divider(t) {
  if (t < 10 || t >= 15) return 0;
  return 1 - smooth(clamp((t - 11.15) / 2.65));
}
export function pathAt(t, aspect) {
  const shot = shots[shotAt(t)];
  const u = (t - shot.start) / (shot.end - shot.start);
  const phone = 1 - smooth(clamp((aspect - 0.55) / 0.82));
  let x, y, z, yaw, pitch, fov;
  const { image } = shot;
  if (image === 'dawn') {
    // Move left as well as panning. Rotation alone cannot uncover the sun.
    x = mix(5540, 4376, u);
    y = mix(1600, 1795, u);
    z = mix(80, 250, u);
    yaw = mix(18.37, 16.75, u);
    pitch = 8.25;
    fov = 50;
  } else if (image === 'passage') {
    // Follow the opening between the two banks just above the cloud bases.
    x = mix(4150, 4378, u);
    y = mix(1180, 1330, u);
    z = mix(920, 3440, u);
    yaw = mix(-1.5, -2.4, u);
    pitch = 8;
    fov = 58;
  } else if (image === 'scatter') {
    x = mix(4460, 4930, u);
    y = 1810 + 100 * u;
    z = 1070 + 410 * u;
    yaw = mix(23, 20, u);
    pitch = 6;
    fov = 56;
  } else if (image === 'water') {
    x = mix(5200, 3980, u);
    y = 2580 + 200 * u;
    z = mix(10460, 10980, u);
    yaw = -63 + 3 * u;
    pitch = -28 + 19 * u;
    fov = 55;
  } else if (image === 'silver') {
    // Lock the camera. Parallax would disguise the travel of the shadows.
    x = 4430;
    y = 1770 + 95 * phone;
    z = -1540;
    yaw = 3 + 1.7 * phone;
    pitch = 2 + 2.6 * phone;
    fov = 47 + 10 * phone;
  } else {
    x = 6440 - 87 * u;
    y = 2910 + 1090 * u;
    z = 3590 + 405 * u;
    yaw = 9;
    pitch = 19 - 14 * u;
    fov = 55;
  }
  const pose = {
    origin: [x, y, z],
    yaw,
    pitch,
    fov: fov + phone * 15,
    dusk: image === 'dawn' || image === 'crest' ? 1 : 0,
  };
  if (image === 'dawn' || image === 'silver') {
    const dawn = image === 'dawn';
    // The low morning sun stays fixed. Parallax reveals the disk through
    // the cloud's left edge and carries the ocean glints into shadow.
    const elevation = ((dawn ? 7.7 : mix(46, 11, u)) * Math.PI) / 180;
    const azimuth = ((dawn ? 15.45 : mix(-116, -97, u)) * Math.PI) / 180;
    pose.sun = [
      Math.sin(azimuth) * Math.cos(elevation),
      Math.sin(elevation),
      Math.cos(azimuth) * Math.cos(elevation),
    ];
    pose.warmth = dawn ? 0.45 : u ** 2.55;
    pose.movingSun = !dawn;
  }
  return pose;
}
