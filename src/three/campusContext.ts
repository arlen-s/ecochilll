import * as THREE from 'three';
import { createGroundTexture } from './campusMaterials';

/** Static district context. No part of its ground or furniture enters the campus. */
export function createCampusContext() {
  const group = new THREE.Group(); group.name = 'city-context';
  const terrain = new THREE.Group(); terrain.name = 'surrounding-terrain'; group.add(terrain);
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const earth = new THREE.MeshStandardMaterial({ color: '#3d4c3a', roughness: 1, map: createGroundTexture() });
  const road = new THREE.MeshStandardMaterial({ color: '#38464b', roughness: .93 });
  const paving = new THREE.MeshStandardMaterial({ color: '#89928c', roughness: .95 });
  earth.userData.campusSurface = 'grass'; paving.userData.campusSurface = 'paving';
  const walls = ['#929a95', '#a5aaa0', '#7a898a', '#b0ada0'].map(color => new THREE.MeshStandardMaterial({ color, roughness: .88 }));
  const glass = new THREE.MeshStandardMaterial({ color: '#344f5d', roughness: .43, metalness: .16 });
  const warmGlass = new THREE.MeshStandardMaterial({ color: '#a69773', emissive: '#d5a65f', emissiveIntensity: .04, roughness: .5 });
  const roof = new THREE.MeshStandardMaterial({ color: '#697675', roughness: .91 });
  const foliageMaterial = new THREE.MeshStandardMaterial({ color: '#46573f', roughness: 1, envMapIntensity: .15 });
  const random = (n: number) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  // Broken, overlapping silhouettes put the compact district against distant hills.
  for (let layer = 0; layer < 3; layer++) {
    const positions: number[] = [], indices: number[] = [];
    const radius = 145 + layer * 24;
    for (let i = 0; i <= 160; i++) {
      const angle = i / 160 * Math.PI * 2;
      const height = 8 + layer * 3 + Math.sin(angle * 7 + layer) * 3 + Math.sin(angle * 19) * 1.8 + Math.sin(angle * 31) * .8;
      positions.push(Math.cos(angle) * radius, -2, Math.sin(angle) * radius, Math.cos(angle) * radius, height, Math.sin(angle) * radius);
      if (i < 160) { const k = i * 2; indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geometry.setIndex(indices); geometry.computeVertexNormals();
    const ridge = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: ['#293e4b', '#354b60', '#435a70'][layer], side: THREE.DoubleSide }));
    ridge.name = 'distant-ridge'; group.add(ridge);
  }
  type Placement = { position: [number, number, number]; size: [number, number, number] };
  const batches = new Map<THREE.Material, Placement[]>();
  const box = (material: THREE.Material, size: Placement['size'], position: Placement['position']) => {
    const list = batches.get(material) ?? []; list.push({ size, position }); batches.set(material, list);
  };
  // Four disconnected patches leave the full inspection corridor physically open.
  for (const [size, at] of [
    [[400, .2, 181], [3, -.18, -109.5]], [[400, .2, 180], [3, -.18, 110]],
    [[174, .2, 39], [-113, -.18, .5]], [[174, .2, 39], [119, -.18, .5]],
  ] as Array<[Placement['size'], Placement['position']]>) {
    const patch = new THREE.Mesh(cube, earth); patch.scale.set(...size); patch.position.set(...at); patch.receiveShadow = true; terrain.add(patch);
  }
  for (const z of [-28, -51, 29, 54]) {
    box(paving, [190, .08, 7.2], [3, -.035, z]);
    box(road, [190, .09, 5.4], [3, -.025, z]);
  }
  for (const x of [-38, -65, 43, 70]) {
    box(paving, [7.2, .08, 180], [x, -.035, -8]);
    box(road, [5.4, .09, 180], [x, -.025, -8]);
  }
  for (const x of [-21, 27]) box(road, [2.5, .08, 11], [x, -.025, 23]);
  const trees: Array<[number, number]> = [];
  const groves: Array<[number, number, number]> = [];
  const footprints: Array<{ x: number; z: number; w: number; d: number }> = [];
  const building = (x: number, z: number, w: number, d: number, h: number, index: number) => {
    const wall = walls[index % walls.length];
    footprints.push({ x, z, w: w + 1, d: d + 1 });
    box(paving, [w + 1.2, .08, d + 1.2], [x, -.015, z]);
    box(wall, [w, h, d], [x, h / 2, z]);
    box(roof, [w - .12, .15, d - .12], [x, h + .02, z]);
    // Edge parapets, a stepped service penthouse and paired condenser cabinets.
    for (const sign of [-1, 1]) {
      box(wall, [w + .1, .3, .16], [x, h + .15, z + sign * (d / 2 - .04)]);
      box(wall, [.16, .3, d], [x + sign * (w / 2 - .04), h + .15, z]);
    }
    box(wall, [w * .36, .6, d * .3], [x - w * .18, h + .3, z - d * .18]);
    for (let unit = 0; unit < 2; unit++) box(roof, [.7, .38, .8], [x + w * .22, h + .23, z - .8 + unit * 1.1]);
    const floors = Math.floor(h / 1.1), cols = Math.floor(w / 1.05), sides = Math.floor(d / 1.1);
    for (let floor = 0; floor < floors; floor++) {
      const y = .63 + floor * 1.1;
      for (let col = 0; col < cols; col++) for (const sign of [-1, 1]) {
        const material = random(index * 73 + floor * 11 + col * 3 + sign) > .89 ? warmGlass : glass;
        box(material, [.62, .62, .035], [x + (col - (cols - 1) / 2) * 1.02, y, z + sign * (d / 2 + .025)]);
      }
      for (let col = 0; col < sides; col++) for (const sign of [-1, 1]) box(glass, [.035, .6, .57], [x + sign * (w / 2 + .025), y, z + (col - (sides - 1) / 2) * 1.03]);
      // Alternate a few horizontal ledges with quiet punched-window facades.
      if (index % 3 === 0) box(wall, [w + .18, .09, d + .18], [x, y + .43, z]);
    }
    if (index % 4 === 0) {
      // A low attached wing breaks the repeated rectangular skyline.
      const wingW = w * .42, wingD = d * .58, wingH = h * .48;
      const wingX = x + w * .52;
      footprints.push({ x: wingX, z, w: wingW + 1, d: wingD + 1 });
      box(wall, [wingW, wingH, wingD], [wingX, wingH / 2, z]);
      box(roof, [wingW + .12, .15, wingD + .12], [wingX, wingH, z]);
    }
    for (let j = 0; j < 4; j++) groves.push([x + (random(index * 9 + j) - .5) * (w + 4), z + d / 2 + 1.7 + random(index + j) * 1.2, .8 + random(index * 2 + j) * .6]);
  };
  let index = 0;
  // Varied setbacks, heights and widths replace the identical rows of strip windows.
  for (const z of [-39, -64, -82, -103, -121, 41, 66]) {
    for (const x of [-91, -78, -53, -24, -10, 5, 20, 55, 83, 97]) {
      const w = 5.4 + random(index * 3) * 3.7, d = 4.8 + random(index * 5) * 3.4;
      const h = z > 20 ? 2.5 + random(index) * 2 : z === -39 ? 3 + random(index) * 3.5 : 3.2 + random(index) * 9.5;
      building(x + (random(index + 8) - .5) * 2, z + (random(index + 17) - .5) * 3, w, d, h, index++);
    }
  }
  for (const x of [-30, 35]) for (const z of [-13, -4, 13]) building(x, z, 4.4, 5.6, 2.5 + random(index) * 1.5, index++);
  // High-detail trees stay in the near field. Far groves use a compact solid canopy
  // with six small lobes, adding density without thousands of animated leaf instances.
  for (const z of [-22, -33, -46]) for (let x = -84; x < 88; x += 3.2) {
    if ([-65, -38, 43, 70].some(roadX => Math.abs(x - roadX) < 4.5)) continue;
    trees.push([x + Math.sin(x * 3.7) * .6, z + Math.cos(x * 2.3) * .45]);
  }
  for (let z = -126; z < 80; z += 3.8) for (let x = -108; x < 112; x += 4.1) {
    const tx = x + (random(x + z) - .5) * 2, tz = z + (random(x * 3 - z) - .5) * 2;
    if (tx > -26 && tx < 32 && tz > -20 && tz < 23) continue;
    if ([-28, -51, 29, 54].some(v => Math.abs(tz - v) < 3.6)) continue;
    if ([-38, -65, 43, 70].some(v => Math.abs(tx - v) < 3.6)) continue;
    if (footprints.some(b => Math.abs(tx - b.x) < b.w / 2 + .7 && Math.abs(tz - b.z) < b.d / 2 + .7)) continue;
    if (random(x * 5 + z) < .27) continue;
    groves.push([tx, tz, .75 + random(x - z) * .85]);
  }
  const marker = new THREE.MeshStandardMaterial({ color: '#b7b9a4', roughness: .9 });
  for (let x = -88; x < 98; x += 4) for (const z of [-28, 29]) box(marker, [1.7, .015, .07], [x, .025, z]);
  for (let z = -83; z < 80; z += 4) for (const x of [-38, 43]) {
    box(marker, [.07, .015, 1.7], [x, .025, z]);
    if (z > -35 && z < 24) trees.push([x - 4.8, z + .4], [x + 4.8, z - .4]);
  }
  const dummy = new THREE.Object3D();
  for (const [material, placements] of batches) {
    const batch = new THREE.InstancedMesh(cube, material, placements.length);
    batch.name = 'city-context-batch'; batch.castShadow = walls.includes(material as THREE.MeshStandardMaterial); batch.receiveShadow = true;
    placements.forEach(({ position, size }, i) => { dummy.position.set(...position); dummy.scale.set(...size); dummy.updateMatrix(); batch.setMatrixAt(i, dummy.matrix); });
    batch.computeBoundingSphere(); group.add(batch);
  }
  // Smooth normal interpolation hides bright triangular facets without adding
  // subdivisions. The irregular six-lobe silhouette and triangle budget stay fixed.
  const groveGeometry = new THREE.IcosahedronGeometry(1, 0);
  const grovePositions = groveGeometry.getAttribute('position');
  const groveNormals = groveGeometry.getAttribute('normal');
  const normal = new THREE.Vector3();
  for (let vertex = 0; vertex < grovePositions.count; vertex++) {
    normal.fromBufferAttribute(grovePositions, vertex).normalize();
    groveNormals.setXYZ(vertex, normal.x, normal.y, normal.z);
  }
  const distantCrowns = new THREE.InstancedMesh(groveGeometry, foliageMaterial, groves.length * 6);
  distantCrowns.name = 'district-grove-canopies'; distantCrowns.receiveShadow = true;
  // Distant trees do not cast map shadows: the near field provides those details.
  groves.forEach(([x, z, size], i) => {
    for (let lobe = 0; lobe < 6; lobe++) {
      const angle = lobe * 2.4 + i;
      const spread = lobe < 4 ? .48 : .24;
      dummy.position.set(x + Math.cos(angle) * spread * size, (1.35 + lobe * .17) * size, z + Math.sin(angle) * spread * size);
      const radius = (.39 + random(i * 7 + lobe) * .19) * size;
      dummy.rotation.set(.2 * lobe, angle, .1); dummy.scale.set(radius, radius * (1.1 + random(i + lobe) * .25), radius * .85); dummy.updateMatrix();
      distantCrowns.setMatrixAt(i * 6 + lobe, dummy.matrix);
      distantCrowns.setColorAt(i * 6 + lobe, new THREE.Color().setHSL(.21 + random(i + lobe) * .05, .08 + random(i * 2) * .08, .55 + random(i * 3 + lobe) * .13));
    }
  });
  distantCrowns.computeBoundingSphere(); group.add(distantCrowns);
  return { group, trees, groundMaterial: earth, foliageMaterial, warmGlass };
}
