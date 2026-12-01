import { describe, expect, it } from 'vitest';
import { createLeafClusterGeometry } from './campusMaterials';
import { crownProfileAt, TREE_CROWN_CLUSTERS } from './treeProfiles';

describe('deterministic landscape tree profiles', () => {
  it('keeps the same tree shape when other tree positions are inserted', () => {
    const original = crownProfileAt(-18, -6.1);
    crownProfileAt(30, 20);
    expect(crownProfileAt(-18, -6.1)).toEqual(original);
  });

  it('varies silhouettes within a bounded near-field geometry budget', () => {
    const profiles = Array.from({length:30}, (_,i) => crownProfileAt(-23+i*2.7,20));
    expect(new Set(profiles.map(p=>p.kind)).size).toBe(3);
    for (const profile of profiles) {
      expect(profile.clusters).toHaveLength(TREE_CROWN_CLUSTERS);
      // 18 clusters × 24 leaves × 4 triangles = 1728 triangles/tree,
      // close to the previous 23 × 36 × 2 = 1656 triangles/tree.
      const leaves = createLeafClusterGeometry();
      expect(profile.clusters.length * leaves.getAttribute('position').count / 3).toBeLessThanOrEqual(1800);
      leaves.dispose();
      expect(profile.trunkHeight).toBeGreaterThan(1);
      for (const cluster of profile.clusters) {
        expect(cluster.center.every(Number.isFinite)).toBe(true);
        expect(cluster.radius).toBeGreaterThan(.2);
        expect(Math.hypot(cluster.center[0],cluster.center[2])+cluster.radius).toBeLessThan(1.45);
        expect(cluster.center[1]-cluster.radius).toBeGreaterThan(.7);
        expect(cluster.center[1]+cluster.radius).toBeLessThan(4.4);
      }
    }
  });
});
