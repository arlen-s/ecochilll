import * as THREE from 'three';
import { createContactShadowMaterial, createGroundTexture, createLeafClusterGeometry } from './campusMaterials';
import { CAMPUS_BUILDINGS } from './campusLayout';
import { createCampusContext } from './campusContext';
import { crownProfileAt, TREE_CROWN_CLUSTERS } from './treeProfiles';
import { inspectionOpening } from './sceneInspection';
import type { SceneFrame, SceneSettings } from './sceneState';

/** All trajectories and weather geometry here are illustrative, never energy inputs. */
export function createCampusEnvironment() {
  const group = new THREE.Group();
  group.name = 'campus-environment-demo';
  group.userData.source = 'environment-demo';
  const cube = new THREE.BoxGeometry(1, 1, 1);

  const trunkGeometry = new THREE.CylinderGeometry(0.1, 0.15, 1.5, 6);
  const groundMaterial = new THREE.MeshStandardMaterial({ color: '#3d4c3a', roughness: 0.96, map: createGroundTexture() });
  const paving = new THREE.MeshStandardMaterial({ color: '#8c928b', roughness: 0.9, map: createGroundTexture(true) });
  groundMaterial.userData.campusSurface = 'grass'; paving.userData.campusSurface = 'paving';
  const roadMaterial = new THREE.MeshStandardMaterial({ color: '#414d53', roughness: 0.88 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: '#3e5158', metalness: 0.6, roughness: 0.5 });
  const foliage = new THREE.MeshStandardMaterial({ color: '#64724c', roughness: .95 });
  const leafMaterial = new THREE.MeshStandardMaterial({ color: '#87976c', roughness: .92, envMapIntensity:.3, vertexColors: true, side: THREE.DoubleSide });
  const leafGeometry = createLeafClusterGeometry();
  const trunkMaterial = new THREE.MeshStandardMaterial({ color: '#726351', roughness: 0.9 });
  const plantingSoil = new THREE.MeshStandardMaterial({ color: '#555443', roughness: 1 });
  const flowers = new THREE.MeshStandardMaterial({ color: '#cbbf9c', roughness: .95 });
  const white = new THREE.MeshStandardMaterial({ color: '#d7d6c8', roughness: 0.8 });
  const lampMaterial = new THREE.MeshStandardMaterial({ color: '#fff0c9', emissive: '#ffd090', emissiveIntensity: 0.1 });
  const addBox = (name: string, size: [number, number, number], at: [number, number, number], material: THREE.Material, parent: THREE.Object3D = group) => {
    const mesh = new THREE.Mesh(cube, material); mesh.name = name; mesh.scale.set(...size); mesh.position.set(...at); mesh.receiveShadow = true; parent.add(mesh); return mesh;
  };
  const context = createCampusContext(); group.add(context.group);
  const ground = new THREE.Group(); ground.name = 'campus-ground'; group.add(ground);
  // Four solid patches surround a removable utility corridor. The basement stays opaque.
  addBox('north-lawn', [58, 0.3, 25], [3, -0.23, -6.5], groundMaterial, ground);
  addBox('south-lawn', [58, 0.3, 11], [3, -0.23, 14.5], groundMaterial, ground);
  addBox('west-lawn', [8, 0.3, 3], [-22, -0.23, 7.5], groundMaterial, ground);
  addBox('east-lawn', [7, 0.3, 3], [28.5, -0.23, 7.5], groundMaterial, ground);
  addBox('campus-foundation', [58, 0.7, 39], [3, -1.25, 0.5], new THREE.MeshStandardMaterial({ color: '#394e50', roughness: 0.95 }));
  addBox('underground-soil', [43, 0.08, 3], [3.5, -0.87, 7.5], new THREE.MeshStandardMaterial({ color: '#756b59', roughness: 1 }));
  const cover = addBox('underground-cover', [43, 0.18, 3], [3.5, -0.04, 7.5], roadMaterial);
  const inspectionCovers = new THREE.Group(); inspectionCovers.name = 'inspection-covers'; group.add(inspectionCovers);
  const westCover = addBox('inspection-cover-west', [1, .18, 3], [0, -.04, 7.5], roadMaterial, inspectionCovers);
  const eastCover = addBox('inspection-cover-east', [1, .18, 3], [0, -.04, 7.5], roadMaterial, inspectionCovers);
  const openingFrame = new THREE.Box3Helper(new THREE.Box3(), new THREE.Color('#76d8cb'));
  openingFrame.name = 'inspection-opening-frame'; group.add(openingFrame);
  const undergroundEdges = new THREE.Group(); undergroundEdges.name = 'underground-retaining-walls'; group.add(undergroundEdges);
  for (const z of [6, 9]) addBox('concrete-trench-wall', [43, 0.7, 0.12], [3.5, -0.5, z], paving, undergroundEdges);
  // Campus perimeter loop and service road use straight, level surfaces.
  for (const z of [-17, 17]) addBox('ring-road', [51, 0.05, 2.5], [3, -0.035, z], roadMaterial);
  for (const x of [-21, 27]) addBox('ring-road', [2.5, 0.05, 34], [x, -0.035, 0], roadMaterial);
  for (let x = -20; x < 28; x += 2.5) for (const z of [-17, 17]) addBox('road-dash', [1.15, 0.012, 0.045], [x, 0.002, z], white);
  for (let z = -14; z < 16; z += 2.5) for (const x of [-21, 27]) addBox('road-dash', [0.045, 0.012, 1.15], [x, 0.002, z], white);
  for (const z of [-15.3, 15.3]) addBox('perimeter-sidewalk', [46, 0.06, 0.7], [3, 0.005, z], paving);
  for (const z of [-18.35, -15.65, 15.65, 18.35]) addBox('road-curb', [48.4, 0.09, 0.12], [3, 0.025, z], white);
  for (const x of [-22.35, -19.65, 25.65, 28.35]) addBox('road-curb', [0.12, 0.09, 31.5], [x, 0.025, 0], white);
  addBox('parking-surface', [6.2, 0.05, 3.2], [20.5, -0.025, 2.2], roadMaterial);
  for (const [x, z, length] of [[-11, -3.75, 2.6], [12, -3.6, 2.4], [-12, -0.7, 1.6], [12, -0.6, 1.5]] as const) addBox('entrance-walkway', [1.7, 0.06, length], [x, 0.005, z], paving);
  addBox('central-promenade-north', [3.2, 0.07, 17], [0, -0.005, -2.5], paving);
  addBox('central-promenade-south', [3.2, 0.07, 5], [0, -0.005, 11.5], paving);
  addBox('cross-promenade', [35, 0.07, 1.4], [0, 0.01, -2.1], paving);
  addBox('courtyard-plaza', [10.5, 0.09, 8], [0, 0.015, 0], paving);
  // Shallow forecourts tie each rear entrance to its pedestrian approach. The
  // foreground buildings stop at z=6, leaving the inspection corridor open.
  for (const building of CAMPUS_BUILDINGS.filter(b => b.position[2] < 0)) {
    const front = building.position[2] + building.depth / 2;
    addBox('entrance-forecourt', [building.width - .7, .055, 1.25], [building.position[0], .035, front + .67], paving);
    for (const side of [-1, 1]) {
      const x = building.position[0] + side * (building.width / 2 - .8);
      addBox('entrance-bollard', [.1, .48, .1], [x, .26, front + 1.1], darkMetal);
      addBox('entrance-bollard-lens', [.115, .08, .115], [x, .48, front + 1.1], lampMaterial);
    }
  }
  // Inset paving strips and planted square beds make the courtyard legible at a distance.
  for (const x of [-4.6, 4.6]) addBox('courtyard-border', [0.1, 0.025, 7.7], [x, 0.075, 0], white);
  const poolMaterial = new THREE.MeshStandardMaterial({ color: '#3c8589', metalness: 0.35, roughness: 0.18, transparent: true, opacity: 0.85 });
  const pool = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.12, 36), poolMaterial); pool.name = 'courtyard-water'; pool.position.set(0, 0.13, -0.25); group.add(pool);
  const poolRim = new THREE.Mesh(new THREE.TorusGeometry(1.53, 0.14, 6, 36), white); poolRim.rotation.x = Math.PI / 2; poolRim.position.copy(pool.position); group.add(poolRim);
  const sculpture = new THREE.Mesh(new THREE.TorusKnotGeometry(0.35, 0.055, 40, 5), darkMetal); sculpture.position.set(0, 0.8, -0.25); group.add(sculpture);
  for (const x of [-3.5, 3.7]) for (const z of [-2.7, 2.7]) {
    const width = x > 0 ? 1.45 : 2.1; // Keep the library supply/return at x=2.3/2.6 clear.
    addBox('courtyard-planter', [width, 0.25, 1.45], [x, 0.15, z], white);
    addBox('planter-soil', [width - .16, .04, 1.29], [x, .29, z], plantingSoil);
  }
  // Two inset lawn parterres leave a continuous walking route around the water.
  // Their east edge stops before the seating and the library's utility branches.
  for (const [x, width] of [[-3.1, 1.7], [3.45, 1.05]] as const) {
    addBox('courtyard-lawn-border', [width + .14, .045, 2.7], [x, .085, 0], white);
    addBox('courtyard-lawn-inset', [width, .045, 2.56], [x, .112, 0], groundMaterial);
  }
  // Paving joints and timber seating establish human scale in the central court.
  for (let x = -5; x <= 5; x += .9) addBox('plaza-paving-joint', [.009, .008, 7.8], [x, .065, 0], plantingSoil);
  for (let z = -3.8; z <= 3.8; z += .9) addBox('plaza-paving-joint', [10.3, .008, .009], [0, .066, z], plantingSoil);
  for (const x of [-3.5, 3.7]) for (const z of [-2.7, 2.7]) {
    const count = x > 0 ? 6 : 9;
    for (let slat = 0; slat < count; slat++) addBox('planter-timber-seat', [.19, .055, .32], [x - (count - 1) * .105 + slat * .21, .3, z + .59], trunkMaterial);
  }
  for (const x of [-4.3, 4.3]) for (const z of [-1.2, 1.2]) {
    addBox('bench-seat', [0.45, 0.09, 1.1], [x, 0.46, z], trunkMaterial);
    for (const dz of [-0.4, 0.4]) addBox('bench-leg', [0.4, 0.42, 0.08], [x, 0.22, z + dz], darkMetal);
  }
  // Low planting borders frame the energy court, with gaps for the live utility routes.
  for (const [x,z,w,d] of [[-13,12,5.4,2.1],[-1.8,14.5,4.2,.7],[12.8,12,2.3,2.3],[20.5,-2,5.5,.8]] as const) {
    addBox('energy-court-bed', [w,.17,d], [x,.085,z], white);
    addBox('energy-court-plants', [w-.18,.12,d-.18], [x,.19,z], foliage);
    for (let i=0;i<Math.floor(w/.3);i++) addBox('energy-court-seat-slat', [.23,.055,.33], [x-w/2+.22+i*.3,.29,z+d/2-.1], trunkMaterial);
  }
  for (const x of [-9.5, -4.2, 4.3, 10]) {
    addBox('equipment-access-path',[.8,.055,3.3],[x,.025,13.5],paving);
  }
  // Fine, irregular foliage clusters produce a porous silhouette at overview scale.
  // All trunks, branches and foliage across the neighborhood use three draw calls.
  const treePositions: Array<[number, number]> = [...context.trees];
  for (let x = -23; x < 31; x += 2.7) { treePositions.push([x, -19.6]); treePositions.push([x, 20]); }
  for (let z = -14; z < 17; z += 2.8) { treePositions.push([-24, z]); treePositions.push([30, z]); }
  for (const x of [-18, 18]) for (const z of [-12.8, -6.1, -0.8, 3.3]) treePositions.push([x, z]);
  treePositions.push([-5.4, -5.8], [6, -4.3], [-5.8, 3.7], [6, 3.7], [-17, 12], [15, 12], [-3.6, -6], [3.6, -6], [-3.5, 4.5], [3.5, 4.5], [-16, 15], [-11, 15], [-3, 15], [12.8, 15]);
  // Small groves occupy the residual lawns, with clear entrance axes and utility routes.
  for (let x = -18; x <= 24; x += 2.8) for (let z = -13.5; z <= 4.8; z += 2.8) {
    if (CAMPUS_BUILDINGS.some(b => Math.abs(x - b.position[0]) < b.width / 2 + .9 && Math.abs(z - b.position[2]) < b.depth / 2 + 1)) continue;
    if (Math.abs(x) < 2.8 || Math.abs(z + 2.1) < .9 || Math.abs(x + 6.8) < .85 || Math.abs(x - 17.2) < .9) continue;
    if (Math.abs(x) < 5.5 && Math.abs(z) < 4.3) continue;
    if (treePositions.some(([tx,tz]) => Math.hypot(tx-x,tz-z) < 1.7)) continue;
    treePositions.push([x,z]);
    addBox('landscape-tree-bed', [1.65, .045, 1.65], [x, .07, z], paving);
    addBox('landscape-tree-soil', [1.43, .05, 1.43], [x, .095, z], groundMaterial);
  }
  // Reject legacy candidates inside a building or its mature crown clearance.
  // This also leaves headroom for the maximum .112 m wind sway.
  for (let i = treePositions.length - 1; i >= 0; i--) {
    const [x, z] = treePositions[i];
    if (CAMPUS_BUILDINGS.some(b => Math.abs(x-b.position[0]) < b.width/2+2.1
      && Math.abs(z-b.position[2]) < b.depth/2+2.1)) treePositions.splice(i,1);
  }
  const trunks = new THREE.InstancedMesh(trunkGeometry, trunkMaterial, treePositions.length);
  const branches = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.07, 1, 5), trunkMaterial, treePositions.length * 3);
  const crowns = new THREE.InstancedMesh(leafGeometry, leafMaterial, treePositions.length * TREE_CROWN_CLUSTERS);
  trunks.name = 'tree-trunks'; branches.name = 'tree-branches'; crowns.name = 'tree-canopies';
  crowns.castShadow = true; crowns.receiveShadow = true; trunks.castShadow = true;
  const matrixDummy = new THREE.Object3D();
  const seeded = (i: number) => { const n = Math.sin(i * 127.1 + 311.7) * 43758.5453; return n - Math.floor(n); };
  const profiles = treePositions.map(([x, z]) => crownProfileAt(x, z));
  treePositions.forEach(([x, z], index) => {
    const size = 0.78 + seeded(index) * 0.62;
    const trunkHeight = profiles[index].trunkHeight * size;
    matrixDummy.position.set(x, trunkHeight / 2, z); matrixDummy.scale.set(size * 0.7, trunkHeight / 1.5, size * 0.7); matrixDummy.rotation.set(0, 0, 0); matrixDummy.updateMatrix(); trunks.setMatrixAt(index, matrixDummy.matrix);
    for (let branch = 0; branch < 3; branch += 1) {
      const angle = branch * Math.PI * 2 / 3 + index;
      matrixDummy.position.set(x + Math.cos(angle) * 0.25, trunkHeight * .94, z + Math.sin(angle) * 0.25);
      matrixDummy.rotation.set(Math.cos(angle) * 0.6, angle, Math.sin(angle) * 0.6); matrixDummy.scale.setScalar(size); matrixDummy.updateMatrix(); branches.setMatrixAt(index * 3 + branch, matrixDummy.matrix);
    }
    for (let lobe = 0; lobe < TREE_CROWN_CLUSTERS; lobe += 1) crowns.setColorAt(index * TREE_CROWN_CLUSTERS + lobe, new THREE.Color().setHSL(.23, .10, .77 + seeded(index * TREE_CROWN_CLUSTERS + lobe) * .18));
  });
  const updateTrees = (time: number, wind: number) => {
    treePositions.forEach(([x, z], index) => {
      const size = 0.78 + seeded(index) * 0.62;
      profiles[index].clusters.forEach(({center: [dx, dy, dz], radius: clusterRadius, stretch}, lobe) => {
        const sway = Math.sin(time * 0.65 + index) * Math.min(wind, 8) * 0.014;
        matrixDummy.position.set(x + dx * size + sway, dy * size, z + dz * size);
        const radius = clusterRadius * size;
        matrixDummy.rotation.set(seeded(index + lobe), seeded(index * 5 + lobe) * 6, seeded(index * 3 + lobe));
        matrixDummy.scale.set(radius, radius * stretch, radius * 0.9); matrixDummy.updateMatrix(); crowns.setMatrixAt(index * TREE_CROWN_CLUSTERS + lobe, matrixDummy.matrix);
      });
    });
    crowns.instanceMatrix.needsUpdate = true;
  };
  const contacts = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), createContactShadowMaterial(0.38), treePositions.length);
  contacts.name = 'tree-contact-shadows';
  treePositions.forEach(([x, z], index) => {
    matrixDummy.position.set(x, 0.035, z); matrixDummy.rotation.set(0, 0, 0); matrixDummy.scale.set(2.6, 1, 2.6); matrixDummy.updateMatrix(); contacts.setMatrixAt(index, matrixDummy.matrix);
  });
  contacts.computeBoundingSphere(); group.add(contacts);
  updateTrees(0, 0); crowns.computeBoundingSphere(); trunks.computeBoundingSphere(); branches.computeBoundingSphere(); group.add(trunks, branches, crowns);
  // Wind only changes instance translation; preserve precomputed scale/rotation.
  // This avoids rebuilding thousands of crown transforms every animation frame.
  const restingCrownMatrices = new Float32Array(crowns.instanceMatrix.array);
  const swayTrees = (time: number, wind: number) => {
    const matrices = crowns.instanceMatrix.array;
    for (let tree = 0; tree < treePositions.length; tree += 1) {
      const sway = Math.sin(time * 0.65 + tree) * Math.min(wind, 8) * 0.014;
      for (let lobe = 0; lobe < TREE_CROWN_CLUSTERS; lobe += 1) {
        const offset = (tree * TREE_CROWN_CLUSTERS + lobe) * 16 + 12;
        matrices[offset] = restingCrownMatrices[offset] + sway;
      }
    }
    crowns.instanceMatrix.needsUpdate = true;
  };
  // Shrubs and ornamental grasses soften paved edges without covering the trench.
  const shrubs = new THREE.InstancedMesh(leafGeometry, leafMaterial, 120);
  shrubs.name = 'landscape-shrubs'; shrubs.castShadow = true; shrubs.receiveShadow = true;
  for (let i = 0; i < 120; i += 1) {
    const row = Math.floor(i / 30); const along = i % 30;
    matrixDummy.position.set(-18 + along * 1.43, 0.22, [-15.25, 14.7, -20.6, 21.1][row]);
    matrixDummy.rotation.set(0, seeded(i) * 5, 0); matrixDummy.scale.set(0.4 + seeded(i) * 0.18, 0.24 + seeded(i * 2) * 0.15, 0.4); matrixDummy.updateMatrix(); shrubs.setMatrixAt(i, matrixDummy.matrix);
  }
  shrubs.computeBoundingSphere(); group.add(shrubs);
  const courtPlants = new THREE.InstancedMesh(leafGeometry, leafMaterial, 96);
  courtPlants.name = 'courtyard-layered-planting'; courtPlants.castShadow = true;
  for (let i = 0; i < 96; i++) {
    const bed = Math.floor(i / 24), local = i % 24;
    const x = (bed < 2 ? -3.5 : 3.7) + (local % 6 - 2.5) * (bed < 2 ? .29 : .16);
    const z = (bed % 2 ? 2.7 : -2.7) + (Math.floor(local / 6) - 1.5) * .27;
    matrixDummy.position.set(x, .51 + seeded(i) * .16, z);
    matrixDummy.rotation.set(.2, seeded(i) * 6, .1); matrixDummy.scale.set(.32, .25 + seeded(i) * .2, .3);
    matrixDummy.updateMatrix(); courtPlants.setMatrixAt(i, matrixDummy.matrix);
  }
  courtPlants.computeBoundingSphere(); group.add(courtPlants);
  // Mixed low planting has separate soil, leaf and flower layers rather than
  // solid green boxes. These beds stay clear of entrances and all utility axes.
  const mixedBeds = [
    [-3.5, -2.7, 1.85, 1.1, .31], [3.7, -2.7, 1.05, 1.1, .31],
    [-3.5, 2.7, 1.85, 1.1, .31], [3.7, 2.7, 1.05, 1.1, .31],
    [-4.1, -6.1, 1.6, 1.8, .08], [4.1, -6.1, 1.6, 1.8, .08],
    [-5.8, .6, .75, 2.6, .08], [6.0, .6, .75, 2.6, .08],
    [-13, 12, 5.1, 1.7, .24], [12.8, 12, 2, 1.9, .24],
  ] as const;
  const bedPlants = new THREE.InstancedMesh(leafGeometry, leafMaterial, mixedBeds.length * 28);
  bedPlants.name = 'mixed-border-shrubs'; bedPlants.receiveShadow = true;
  const blossoms = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), flowers, mixedBeds.length * 18);
  blossoms.name = 'courtyard-flower-heads';
  mixedBeds.forEach(([x, z, w, d, height], bed) => {
    if (bed >= 4 && bed < 8) {
      addBox('inset-border-edge', [w + .16, .05, d + .16], [x, .065, z], white);
      addBox('inset-border-soil', [w, .05, d], [x, .09, z], plantingSoil);
    }
    for (let plant = 0; plant < 28; plant++) {
      const n = bed * 28 + plant;
      matrixDummy.position.set(x + (seeded(n * 3) - .5) * w, height + .18 + seeded(n) * .16, z + (seeded(n * 7) - .5) * d);
      matrixDummy.rotation.set(.15, seeded(n) * 6, .1);
      matrixDummy.scale.set(.22 + seeded(n) * .12, .25 + seeded(n * 2) * .2, .21);
      matrixDummy.updateMatrix(); bedPlants.setMatrixAt(n, matrixDummy.matrix);
      bedPlants.setColorAt(n, new THREE.Color().setHSL(.18 + seeded(n) * .09, .12, .78 + seeded(n + 3) * .2));
    }
    for (let flower = 0; flower < 18; flower++) {
      const n = bed * 18 + flower;
      matrixDummy.position.set(x + (seeded(n * 5 + 2) - .5) * w * .9, height + .35 + seeded(n) * .13, z + (seeded(n * 9 + 3) - .5) * d * .9);
      matrixDummy.scale.set(.065, .04, .065); matrixDummy.updateMatrix(); blossoms.setMatrixAt(n, matrixDummy.matrix);
      blossoms.setColorAt(n, new THREE.Color(['#e6d7aa', '#a99bac', '#d6c2a3'][n % 3]));
    }
  });
  bedPlants.computeBoundingSphere(); blossoms.computeBoundingSphere(); group.add(bedPlants, blossoms);
  // Small courtyard lights and waste bins give the walkways a readable scale.
  for (const x of [-4.75, 4.75]) for (const z of [-3.5, 3.5]) {
    addBox('court-bollard', [.12, .52, .12], [x, .3, z], darkMetal);
    addBox('court-bollard-lens', [.14, .1, .14], [x, .57, z], lampMaterial);
  }
  for (const [x, z] of [[-5.1, -2.7], [5.1, 2.7], [-8.8, 14.7]] as const) {
    addBox('litter-bin', [.3, .5, .3], [x, .28, z], darkMetal);
    addBox('litter-bin-lid', [.34, .055, .34], [x, .56, z], white);
  }
  for (const x of [-19, -7, 7, 19, 25]) for (const z of [-15.1, 15.1]) {
    addBox('street-lamp-post', [0.065, 2.7, 0.065], [x, 1.35, z], darkMetal);
    addBox('street-lamp-arm', [0.6, 0.06, 0.065], [x + 0.27, 2.7, z], darkMetal);
    addBox('street-lamp-light', [0.32, 0.06, 0.16], [x + 0.48, 2.66, z], lampMaterial);
  }
  // Entrance monument, zebra crossing, bus shelter and two compact parking bays.
  addBox('entrance-monument', [4.4, 0.75, 0.45], [-13, 0.4, 18.5], white);
  addBox('entrance-monument-inset', [3.8, 0.08, 0.02], [-13, 0.55, 18.74], darkMetal);
  for (let i = 0; i < 7; i += 1) addBox('crossing-stripe', [0.38, 0.015, 2.1], [-1.8 + i * 0.6, 0.012, 17], white);
  addBox('bus-shelter-roof', [3.4, 0.12, 1.1], [-7, 2.1, 15.05], darkMetal);
  for (const x of [-8.5, -5.5]) addBox('bus-shelter-pillar', [0.07, 2, 0.07], [x, 1, 14.65], darkMetal);
  for (let i = 0; i < 5; i += 1) addBox('parking-bay-line', [0.04, 0.012, 2.3], [18 + i * 1.25, 0.01, 2.2], white);
  const barrier = new THREE.Group(); barrier.name = 'entrance-barrier'; barrier.position.set(3, 0.8, 16.1); group.add(barrier);
  addBox('barrier-arm', [2.2, 0.08, 0.1], [1.1, 0, 0], white, barrier);
  addBox('barrier-motor', [0.28, 0.8, 0.3], [3, 0.4, 16.1], darkMetal);

  const life = new THREE.Group(); life.name = 'campus-life-demo'; life.userData.source = 'environment-demo'; group.add(life);
  const bus = new THREE.Group(); bus.name = 'campus-shuttle'; bus.position.set(-21, 0, 17); life.add(bus);
  const busPaint = new THREE.MeshStandardMaterial({ color: '#d4dfcf', metalness: 0.3, roughness: 0.4 });
  const busGlass = new THREE.MeshStandardMaterial({ color: '#294c58', metalness: 0.35, roughness: 0.25 });
  addBox('bus-body', [2.5, 0.75, 0.94], [0, 0.7, 0], busPaint, bus);
  addBox('bus-window-band', [2.2, 0.35, 0.96], [0, 0.9, 0], busGlass, bus);
  addBox('bus-roof', [2.45, 0.08, 0.98], [0, 1.12, 0], white, bus);
  for (const z of [-0.52, 0.52]) for (const x of [-0.8, 0.8]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 12), darkMetal); wheel.rotation.x = Math.PI / 2; wheel.position.set(x, 0.28, z); wheel.name = 'bus-wheel'; bus.add(wheel);
  }
  for (const z of [-0.32, 0.32]) addBox('bus-headlight', [0.03, 0.16, 0.16], [1.27, 0.58, z], lampMaterial, bus);
  const people: THREE.Group[] = [];
  const bodyGeometry = new THREE.CylinderGeometry(0.09, 0.12, 0.34, 6);
  const headGeometry = new THREE.SphereGeometry(0.085, 6, 4);
  const skin = new THREE.MeshStandardMaterial({ color: '#c5a38b', roughness: 0.9 });
  const clothing = ['#c29e69', '#7198a4', '#a87360', '#748c73'].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.9 }));
  for (let i = 0; i < 12; i += 1) {
    const person = new THREE.Group(); person.name = 'pedestrian-demo'; person.position.set(-8 + i * 1.4, 0, -2.1);
    const body = new THREE.Mesh(bodyGeometry, clothing[i % clothing.length]); body.position.y = 0.42;
    const head = new THREE.Mesh(headGeometry, skin); head.position.y = 0.67;
    person.add(body, head); addBox('pedestrian-legs', [0.15, 0.25, 0.1], [0, 0.14, 0], darkMetal, person); people.push(person); life.add(person);
  }
  const rainGeometry = new THREE.BufferGeometry(); const rainPositions = new Float32Array(600 * 6);
  const rain = new THREE.LineSegments(rainGeometry, new THREE.LineBasicMaterial({ color: '#b6d2df', transparent: true, opacity: 0.35, depthWrite: false }));
  rain.name = 'rain-demo'; rain.visible = false; rain.frustumCulled = false; group.add(rain);
  rainGeometry.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const cloudMaterial = new THREE.MeshBasicMaterial({ color: '#233840', transparent: true, opacity: 0, depthWrite: false });
  const clouds = new THREE.Group(); clouds.name = 'cloud-shadows-demo'; group.add(clouds);
  for (let i = 0; i < 5; i += 1) {
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(4, 16), cloudMaterial); shadow.rotation.x = -Math.PI / 2; shadow.scale.set(1.5, 0.7, 1); shadow.position.set(-16 + i * 9, 0.075, -5 + (i % 2) * 7); clouds.add(shadow);
  }
  // Collapse static paving, street furniture and context blocks by shared material.
  // Keep the removable trench cover and its retaining walls separate for layer control.
  group.updateMatrixWorld(true);
  const staticBatches = new Map<THREE.Material, THREE.Mesh[]>();
  for (const object of [...group.children, ...ground.children]) {
    if (!(object instanceof THREE.Mesh) || object.geometry !== cube || object === cover) continue;
    const material = object.material as THREE.Material;
    const batch = staticBatches.get(material) ?? []; batch.push(object); staticBatches.set(material, batch);
  }
  for (const [material, meshes] of staticBatches) {
    const instances = new THREE.InstancedMesh(cube, material, meshes.length);
    instances.name = 'static-campus-furniture'; instances.receiveShadow = true;
    instances.userData.sourceNames = meshes.map((mesh) => mesh.name);
    meshes.forEach((mesh, index) => { instances.setMatrixAt(index, mesh.matrixWorld); mesh.removeFromParent(); });
    instances.instanceMatrix.needsUpdate = true; instances.computeBoundingSphere(); group.add(instances);
  }
  let localTime = 0;
  return {
    group,
    update(delta: number, state: SceneFrame, settings: SceneSettings) {
      const animate = !settings.paused && !settings.reducedMotion;
      if (animate) localTime += Math.max(0, delta);
      const activeLife = settings.life && settings.quality !== 'basic';
      life.visible = activeLife;
      const night = state.hour < 6 || state.hour >= 18;
      lampMaterial.emissiveIntensity = night ? 2.6 : 0.08;
      context.warmGlass.emissiveIntensity = night ? .65 : .04;
      foliage.color.set(settings.season === 'winter' ? '#7f8373' : '#566548');
      leafMaterial.color.set(settings.season === 'winter' ? '#a6997d' : '#87976c');
      groundMaterial.color.set(groundMaterial.userData.surfaceLoaded ? (settings.season === 'winter' ? '#c3bda0' : '#b5c5a1') : (settings.season === 'winter' ? '#686f5e' : '#3d4c3a'));
      context.groundMaterial.color.copy(groundMaterial.color);
      context.foliageMaterial.color.set(settings.season === 'winter' ? '#676753' : '#46573f');
      cover.visible = !settings.underground;
      undergroundEdges.visible = settings.underground;
      const inspecting = settings.underground && settings.inspectionMode === 'window';
      const opening = inspectionOpening(settings.inspectionPosition);
      westCover.scale.x = opening.left + 18;
      westCover.position.x = (-18 + opening.left) / 2;
      eastCover.scale.x = 25 - opening.right;
      eastCover.position.x = (25 + opening.right) / 2;
      westCover.visible = inspecting && westCover.scale.x > .001;
      eastCover.visible = inspecting && eastCover.scale.x > .001;
      openingFrame.visible = inspecting;
      openingFrame.box.min.set(opening.left, -.8, 6);
      openingFrame.box.max.set(opening.right, .08, 9);
      const raining = settings.weather === 'rain';
      roadMaterial.roughness = raining ? 0.28 : 0.88;
      rain.visible = raining && settings.quality !== 'basic';
      clouds.visible = settings.quality !== 'basic' && state.cloud > 0;
      cloudMaterial.opacity = Math.min(1, Math.max(0, state.cloud)) * 0.09;
      if (animate) {
        if (settings.quality !== 'basic') swayTrees(localTime, state.wind);
        clouds.position.x = Math.sin(localTime * 0.025) * 7;
        // Clockwise perimeter; brief pauses are encoded at the stop by the phase dwell.
        const phase = localTime * 1.8 % 172;
        if (phase < 48) { bus.position.set(-21 + phase, 0, 17); bus.rotation.y = 0; }
        else if (phase < 82) { bus.position.set(27, 0, 17 - (phase - 48)); bus.rotation.y = Math.PI / 2; }
        else if (phase < 130) { bus.position.set(27 - (phase - 82), 0, -17); bus.rotation.y = Math.PI; }
        else if (phase < 164) { bus.position.set(-21, 0, -17 + (phase - 130)); bus.rotation.y = -Math.PI / 2; }
        bus.children.filter((object) => object.name === 'bus-wheel').forEach((wheel) => { wheel.rotation.y = localTime * 6; });
        barrier.rotation.z = bus.position.z > 16 && Math.abs(bus.position.x - 4) < 5 ? Math.PI * 0.43 : 0;
        people.forEach((person, index) => {
          const walk = (localTime * (0.3 + index % 3 * 0.06) + index * 2.8) % 24;
          if (index % 2) person.position.set((index % 3 - 1) * 0.65, 0, -9 + walk * 0.7);
          else person.position.set(-11 + walk, 0, -2.1 + (index % 3 - 1) * 0.35);
        });
      }
      if (rain.visible) {
        for (let i = 0; i < 600; i += 1) {
          const x = -24 + ((i * 13.391) % 54); const z = -18 + ((i * 7.873) % 36);
          const y = 13 - ((i * 1.371 + localTime * 7) % 13);
          rainPositions.set([x, y, z, x + 0.12, y - 0.55, z + 0.04], i * 6);
        }
        rainGeometry.attributes.position.needsUpdate = true;
      }
    },
  };
}
