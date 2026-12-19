// Arc-length coordinates. Integrate unit tangents once at 1 m intervals.
export function createTrack(level) {
  const { length, bend, period } = level;
  const heading = (s) =>
    s < 35 ? 0 : bend * (Math.sin((s - 35) / period) + 0.22 * Math.sin(((s - 35) / period) * 2.13));
  const x = new Float64Array(length + 1201),
    z = x.slice();
  for (let i = 1; i < x.length; i++) {
    const a = heading(i - 0.5);
    x[i] = x[i - 1] + Math.sin(a);
    z[i] = z[i - 1] - Math.cos(a);
  }
  function place(obj, s, lateral = 0, y = 0, yaw = 0) {
    const i = Math.max(0, Math.floor(s)),
      a = heading(s);
    obj.position.set(
      x[i] + (s - i) * Math.sin(a) + lateral * Math.cos(a),
      y,
      z[i] - (s - i) * Math.cos(a) + lateral * Math.sin(a),
    );
    obj.rotation.y = -a - yaw;
    return obj;
  }
  return { level, heading, place, curvature: (s) => heading(s + 0.5) - heading(s - 0.5) };
}
