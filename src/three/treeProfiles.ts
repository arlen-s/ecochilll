/** Stable, illustrative tree forms: no live ecological or sensor data. */
export const TREE_CROWN_CLUSTERS = 18;
export type TreeCrownKind = 'spreading' | 'upright' | 'open';
export interface TreeCrownProfile {
  kind: TreeCrownKind;
  trunkHeight: number;
  clusters: Array<{ center: [number, number, number]; radius: number; stretch: number }>;
}

export function crownProfileAt(x: number, z: number): TreeCrownProfile {
  const seed = Math.imul(Math.round(x * 100), 73856093) ^ Math.imul(Math.round(z * 100), 19349663);
  const random = (index: number) => {
    let hash = seed ^ Math.imul(index + 1, 0x45d9f3b);
    hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
    return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
  };
  const kind = (['spreading', 'upright', 'open'] as const)[Math.floor(random(0) * 3)];
  const spread = kind === 'spreading' ? .76 : kind === 'upright' ? .43 : .66;
  const height = kind === 'upright' ? 2.05 : kind === 'spreading' ? 1.15 : 1.6;
  const bottom = kind === 'upright' ? 1.5 : 1.65;
  const rotation = random(1) * Math.PI * 2;
  const clusters = Array.from({ length: TREE_CROWN_CLUSTERS }, (_, index) => {
    const fraction = index / (TREE_CROWN_CLUSTERS - 1);
    const angle = index * 2.39996 + rotation + (random(index + 9) - .5) * .5;
    const radial = Math.sin(Math.PI * (.12 + fraction * .82)) * spread * (.7 + random(index + 31) * .3);
    return {
      center: [Math.cos(angle) * radial, bottom + fraction * height, Math.sin(angle) * radial] as [number, number, number],
      radius: .34 + random(index + 53) * .17,
      stretch: kind === 'upright' ? 1.12 : .82 + random(index + 79) * .25,
    };
  });
  return { kind, trunkHeight: bottom + .25, clusters };
}
