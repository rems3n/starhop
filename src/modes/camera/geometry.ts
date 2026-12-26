import { altAzToHorVec, DEG, horVecToAltAz, norm360, RAD, type Vec3 } from '@/astro/frames';

export type Pose = { forward: Vec3; right: Vec3; up: Vec3 };
export type Point = { x: number; y: number };
export type Reading = Pick<DeviceOrientationEvent, 'alpha' | 'beta' | 'gamma' | 'absolute'> & {
  webkitCompassHeading?: number;
  webkitCompassAccuracy?: number;
};

const mix = (a: Vec3, b: Vec3, c: number, s: number): Vec3 => [a[0] * c + b[0] * s, a[1] * c + b[1] * s, a[2] * c + b[2] * s];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export function level(az: number, alt: number): Pose {
  return { forward: altAzToHorVec(az, alt), right: altAzToHorVec(az + 90, 0), up: altAzToHorVec(az, alt + 90) };
}

// W3C intrinsic Z-X'-Y'' rotation. Convert east/north/up to Starhop's
// north/west/up. The rear lens looks along -Z. Keep roll, even at zenith.
export function orientation(alpha: number, beta: number, gamma: number, screenAngle: number): Pose {
  const a = alpha * DEG,
    b = beta * DEG,
    g = gamma * DEG,
    t = screenAngle * DEG;
  const x: Vec3 = [Math.sin(a), -Math.cos(a), 0];
  const y: Vec3 = [Math.cos(a), Math.sin(a), 0];
  const z: Vec3 = [0, 0, 1];
  const top = mix(y, z, Math.cos(b), Math.sin(b));
  const back = mix(y, z, Math.sin(b), -Math.cos(b));
  const side = mix(x, back, Math.cos(g), Math.sin(g));
  return {
    forward: mix(back, x, Math.cos(g), -Math.sin(g)),
    right: mix(side, top, Math.cos(t), -Math.sin(t)),
    up: mix(top, side, Math.cos(t), Math.sin(t)),
  };
}

// Safari reports relative alpha and a separate heading. Anchor yaw once
// per session so rolling the phone doesn't turn into a compass reversal.
export function reader() {
  let north: number | undefined;
  let absolute = false;
  return (e: Reading, angle: number) => {
    const { alpha, beta, gamma, webkitCompassHeading: heading } = e;
    if (alpha == null || beta == null || gamma == null || ![alpha, beta, gamma].every(Number.isFinite)) return;
    if (e.absolute) absolute = true;
    if (absolute && !e.absolute) return;
    if (north == null && heading != null && Number.isFinite(heading) && heading >= 0 && (e.webkitCompassAccuracy ?? 0) >= 0)
      north = norm360(-heading - alpha);
    return { pose: orientation(alpha + (absolute ? 0 : (north ?? 0)), beta, gamma, angle), relative: !absolute && north == null };
  };
}

export function correct(p: Pose, yaw: number, pitch: number): Pose {
  const c = Math.cos(yaw * DEG),
    s = Math.sin(yaw * DEG);
  const turn = ([n, w, u]: Vec3): Vec3 => [c * n + s * w, c * w - s * n, u];
  const a = Math.cos(pitch * DEG),
    b = Math.sin(pitch * DEG);
  return { forward: turn(mix(p.forward, p.up, a, b)), up: turn(mix(p.up, p.forward, a, -b)), right: turn(p.right) };
}

// Match object-fit:cover. FOV is the angle along the longer sensor edge.
export function focal(w: number, h: number, vw: number, vh: number, fov: number) {
  const edge = vw && vh ? Math.max(vw, vh) * Math.max(w / vw, h / vh) : Math.max(w, h);
  return edge / (2 * Math.tan((fov * DEG) / 2));
}

export function lens(p: Pose, w: number, h: number, f: number) {
  function project(v: Vec3): Point | null {
    const depth = dot(v, p.forward);
    if (depth <= 0.01) return null;
    return { x: w / 2 + (f * dot(v, p.right)) / depth, y: h / 2 - (f * dot(v, p.up)) / depth };
  }
  function guide(v: Vec3) {
    return {
      distance: RAD * Math.acos(Math.min(1, Math.max(-1, dot(v, p.forward)))),
      angle: RAD * Math.atan2(dot(v, p.right), dot(v, p.up)),
    };
  }
  return { project, guide, ...horVecToAltAz(p.forward) };
}
