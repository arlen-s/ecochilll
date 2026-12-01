import { buildingFloorCount, type CampusBuildingKind } from './campusLayout';
import * as THREE from 'three';
import { createArchitecturalFacade, facadeBays, facadeStyles } from './architecturalFacade';
import { createGroundTexture } from './campusMaterials';

export interface CampusBuildingOptions {
  id: string;
  label: string;
  kind: CampusBuildingKind;
  width: number;
  height: number;
  depth: number;
  position: [number, number, number];
}

const material = (color: string, emissive: string, intensity: number, metalness = 0.28) =>
  new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity: intensity,
    metalness,
    roughness: 0.4,
  });

const block = (
  name: string,
  size: [number, number, number],
  position: [number, number, number],
  surface: THREE.Material,
) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), surface);
  mesh.name = name;
  mesh.position.set(...position);
  return mesh;
};

type FacadeSide = 'front' | 'back' | 'left' | 'right';

interface WindowPlacement {
  x: number;
  y: number;
  z: number;
  rotation: number;
  width: number;
  height: number;
  lit: boolean;
}

const windowFrameGeometry = () => {
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, -0.5);
  shape.lineTo(0.5, -0.5);
  shape.lineTo(0.5, 0.5);
  shape.lineTo(-0.5, 0.5);
  shape.closePath();

  const opening = new THREE.Path();
  opening.moveTo(-0.475, -0.475);
  opening.lineTo(-0.475, 0.475);
  opening.lineTo(0.475, 0.475);
  opening.lineTo(0.475, -0.475);
  opening.closePath();
  shape.holes.push(opening);

  return new THREE.ExtrudeGeometry(shape, { depth: 0.035, bevelEnabled: false });
};

const addWindows = (
  group: THREE.Group,
  options: CampusBuildingOptions,
  darkGlass: THREE.MeshStandardMaterial,
  litGlass: THREE.MeshStandardMaterial,
  frameMaterial: THREE.MeshStandardMaterial,
) => {
  const { width, height, depth, kind } = options;
  const floorCount = buildingFloorCount(height);
  const floorHeight = height / floorCount;
  const style = facadeStyles[kind];
  const windowHeight = floorHeight * style.windowHeightRatio;
  const placements: WindowPlacement[] = [];
  const sides: FacadeSide[] = ['front', 'back', 'left', 'right'];

  sides.forEach((side, sideIndex) => {
    const frontBack = side === 'front' || side === 'back';
    const span = frontBack ? width : depth;
    const { bays } = facadeBays(span, kind, !frontBack);
    const surface = (frontBack ? depth : width) / 2 - .31;
    const rotation = [0, Math.PI, -Math.PI / 2, Math.PI / 2][sideIndex];
    let columnIndex = 0;
    for (let floor = 0; floor < floorCount; floor += 1) {
      bays.forEach((bay, bayIndex) => {
        // The library's central bay is a single tall, recessed reading-hall atrium.
        if (side === 'front' && kind === 'library' && bayIndex === 1) return;
        const bayWidth = bay.end - bay.start;
        const columns = Math.max(1, Math.round(bayWidth / style.windowPitch));
        const cellWidth = bayWidth / columns;
        for (let column = 0; column < columns; column += 1) {
          const along = bay.start + cellWidth * (column + .5);
          if (side === 'front' && floor === 0 && Math.abs(along) < width * .2) continue;
          // Hash each room independently so different bay counts cannot form lit bands.
          const room = floor * 131 + columnIndex++ * 17 + sideIndex * 719;
          const hash = Math.imul(room ^ (room >>> 4), 0x45d9f3b) >>> 0;
          const lit = hash % 19 < 2;
          const nominalCenter = floor * floorHeight + floorHeight * .57;
          const lower = Math.max(nominalCenter - windowHeight / 2, .34);
          const upper = Math.min(nominalCenter + windowHeight / 2, height - .48);
          placements.push({
            x: frontBack ? along : side === 'left' ? -surface : surface,
            y: (lower + upper) / 2,
            z: frontBack ? side === 'front' ? surface : -surface : along,
            rotation,
            width: cellWidth - .055,
            height: upper - lower,
            lit,
          });
        }
      });
    }
  });

  const dummy = new THREE.Object3D();
  const setPlacement = (placement: WindowPlacement, outward = 0) => {
    dummy.position.set(
      placement.x + Math.sin(placement.rotation) * outward,
      placement.y,
      placement.z + Math.cos(placement.rotation) * outward,
    );
    dummy.rotation.y = placement.rotation;
  };

  const paneGeometry = new THREE.BoxGeometry(1, 1, 0.045);
  ([
    ['window-panes-dark', darkGlass, placements.filter((placement) => !placement.lit)],
    ['window-panes-lit', litGlass, placements.filter((placement) => placement.lit)],
  ] as const).forEach(([name, surface, selected]) => {
    const panes = new THREE.InstancedMesh(paneGeometry, surface, selected.length);
    panes.name = name;
    selected.forEach((placement, index) => {
      setPlacement(placement);
      dummy.scale.set(placement.width, placement.height, 1);
      dummy.updateMatrix();
      panes.setMatrixAt(index, dummy.matrix);
      const variation = .82 + ((index * 17 + Math.round(placement.y * 11)) % 7) / 7 * .18;
      panes.setColorAt(index, new THREE.Color().setRGB(variation * .93, variation * .97, variation));
    });
    panes.instanceMatrix.needsUpdate = true;
    group.add(panes);
  });

  const frames = new THREE.InstancedMesh(windowFrameGeometry(), frameMaterial, placements.length);
  frames.name = 'window-frames';
  const mullions = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.018, 1, 0.035),
    frameMaterial,
    placements.length,
  );
  mullions.name = 'window-mullions';
  placements.forEach((placement, index) => {
    setPlacement(placement, 0.012);
    dummy.scale.set(placement.width + 0.035, placement.height + 0.035, 1);
    dummy.updateMatrix();
    frames.setMatrixAt(index, dummy.matrix);

    setPlacement(placement, 0.042);
    dummy.scale.set(1, placement.height, 1);
    dummy.updateMatrix();
    mullions.setMatrixAt(index, dummy.matrix);
  });
  frames.instanceMatrix.needsUpdate = true;
  mullions.instanceMatrix.needsUpdate = true;
  group.add(frames, mullions);
};

const addAtrium = (group: THREE.Group, options: CampusBuildingOptions, trim: THREE.Material) => {
  const atrium = new THREE.Group();
  atrium.name = 'atrium';
  const glass = material('#477f9b', '#3a9bb2', 0.08, 0.36);
  const atriumBase = 1.8;
  const atriumHeight = options.height - atriumBase - .53;
  const atriumWidth = options.width * .38 - .32;
  const front = options.depth / 2 - .305;
  atrium.add(block('atrium-glass', [atriumWidth, atriumHeight, .055], [0, atriumHeight / 2 + atriumBase, front], glass));
  const segments = Math.max(3, Math.round(atriumWidth / .6));
  for (let column = 0; column <= segments; column += 1) {
    const x = (column / segments - .5) * atriumWidth;
    atrium.add(block('atrium-mullion', [.035, atriumHeight, .06], [x, atriumHeight / 2 + atriumBase, front + .045], trim));
  }
  for (let floor = 1; floor < buildingFloorCount(options.height); floor += 1) {
    if (floor * options.height / buildingFloorCount(options.height) <= atriumBase) continue;
    atrium.add(block('atrium-transom', [atriumWidth, .055, .06], [0, floor * options.height / buildingFloorCount(options.height), front + .045], trim));
  }
  atrium.add(block('atrium-header', [atriumWidth + .18, .15, .15], [0, options.height - .40, front], trim));
  group.add(atrium);
};

const addRoofEquipment = (group: THREE.Group, options: CampusBuildingOptions) => {
  const equipment = new THREE.Group();
  equipment.name = 'roof-equipment';
  const casing = material('#718d99', '#1f4b58', 0.08, 0.62);
  const vent = material('#24465a', '#2d8496', 0.12, 0.68);
  const roofY = options.height + 0.18;
  [-0.72, 0.42].forEach((x, index) => {
    equipment.add(block('air-handler', [0.82, 0.42, 0.7], [x, roofY + 0.21, -options.depth / 2 + .65], casing));
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.42, 12), vent);
    exhaust.name = 'exhaust-vent';
    exhaust.position.set(x, roofY + 0.62, -options.depth / 2 + .65 + index * 0.08);
    equipment.add(exhaust);
  });
  group.add(equipment);
};

export const createCampusBuilding = (options: CampusBuildingOptions): THREE.Group => {
  const { width, height, depth, kind } = options;
  const group = new THREE.Group();
  group.position.set(...options.position);
  group.userData = { id: options.id, label: options.label, interactive: true };

  const structure = material('#d2cebc', '#000000', 0, 0.02);
  const trim = material('#d9d5c7', '#000000', 0, 0.06);
  const darkTrim = material('#c6c6bb', '#000000', 0, 0.12);
  const windowDark = material('#4a7896', '#18334f', 0.06, 0.48);
  const windowLit = material('#b5a47d', '#ffa63a', 0.30, 0.05);
  const windowTrim = material('#536c78', '#000000', 0, 0.58);
  const facade = material('#345a74', '#172c46', 0.06, 0.52);
  for (const surface of [structure, trim, darkTrim]) surface.userData.campusSurface = 'stone';
  const stoneTexture = createGroundTexture(true);
  structure.map = stoneTexture; trim.map = stoneTexture; darkTrim.map = stoneTexture;

  group.add(block('opaque-core', [width - 1, height, depth - 1], [0, height / 2, 0], structure));
  group.add(block('ground-plinth', [width, 0.24, depth], [0, 0.12, 0], darkTrim));

  const floorCount = buildingFloorCount(height);
  const floorHeight = height / floorCount;
  for (let floor = 1; floor < floorCount; floor += 1) {
    group.add(block(`floor-band-${floor}`, [width - .66, .07, depth - .66], [0, floor * floorHeight, 0], windowTrim));
  }
  group.add(block(`floor-band-${floorCount}`, [width - .66, 0.17, depth - .66], [0, height - 0.15, 0], trim));

  const facadeHeight = height - 0.54;
  group.add(block('facade-glass-front', [width - 0.33, facadeHeight, 0.045], [0, facadeHeight / 2 + 0.26, depth / 2 - 0.365], facade));
  group.add(block('facade-glass-back', [width - 0.33, facadeHeight, 0.045], [0, facadeHeight / 2 + 0.26, -depth / 2 + 0.365], facade));
  group.add(block('facade-glass-left', [0.045, facadeHeight, depth - 0.33], [-width / 2 + 0.365, facadeHeight / 2 + 0.26, 0], facade));
  group.add(block('facade-glass-right', [0.045, facadeHeight, depth - 0.33], [width / 2 - 0.365, facadeHeight / 2 + 0.26, 0], facade));
  addWindows(group, options, windowDark, windowLit, windowTrim);

  group.add(createArchitecturalFacade(options, trim, windowTrim));

  const front = depth / 2 - 0.022;
  group.add(block('entrance-glass', [width * .40, 1.4, 0.045], [0, .82, depth / 2 - .31], windowLit));
  group.add(block('entrance-lintel', [1.15, 0.11, 0.08], [0, 1.38, front], darkTrim));

  const roof = material('#7e8888', '#000000', 0, 0.15);
  group.add(block('roof-slab', [width - .32, 0.12, depth - .32], [0, height + 0.04, 0], roof));

  if (kind === 'library') addAtrium(group, options, trim);
  if (kind === 'laboratory') addRoofEquipment(group, options);

  return group;
};
