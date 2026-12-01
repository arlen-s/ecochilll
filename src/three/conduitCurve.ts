import * as THREE from 'three';

/** Straight conduit runs with bounded elbows; corners never bulge outside their route. */
export function createConduitCurve(points: THREE.Vector3[], radius = .35): THREE.CurvePath<THREE.Vector3> {
  const path = new THREE.CurvePath<THREE.Vector3>();
  const vertices = points.filter((point, index) => index === 0 || point.distanceToSquared(points[index - 1]) > 1e-8);
  if (vertices.length < 2) throw new Error('A conduit requires two distinct points');
  let start = vertices[0];
  for (let i = 1; i < vertices.length - 1; i++) {
    const corner = vertices[i], previous = vertices[i - 1], next = vertices[i + 1];
    const inset = Math.max(0, Math.min(radius, corner.distanceTo(previous) * .4, corner.distanceTo(next) * .4));
    const entry = corner.clone().lerp(previous, inset / corner.distanceTo(previous));
    const exit = corner.clone().lerp(next, inset / corner.distanceTo(next));
    path.add(new THREE.LineCurve3(start.clone(), entry));
    path.add(new THREE.QuadraticBezierCurve3(entry, corner.clone(), exit));
    start = exit;
  }
  path.add(new THREE.LineCurve3(start.clone(), vertices[vertices.length - 1].clone()));
  return path;
}
