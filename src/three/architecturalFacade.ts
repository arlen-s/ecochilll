import { buildingFloorCount, type CampusBuildingKind } from './campusLayout';
import * as THREE from 'three';
import type { CampusBuildingOptions } from './campusBuildings';

type Placement = { at: [number, number, number]; size: [number, number, number] };

interface FacadeStyle {
  pierWidth: number;
  divisions: readonly number[];
  endDivisions?: readonly number[];
  roomBayPitch?: number;
  windowPitch: number;
  windowHeightRatio: number;
  portalWidthRatio: number;
  portalHeightLimit: number;
  portalHeightRatio: number;
  entranceColumns: number;
}

/** Window modules, masonry and entry proportions share one program definition. */
export const facadeStyles: Record<CampusBuildingKind, FacadeStyle> = {
  teaching: {
    pierWidth: .34, divisions: [-.235, .235], windowPitch: .82, windowHeightRatio: .72,
    portalWidthRatio: .47, portalHeightLimit: 1.85, portalHeightRatio: .32, entranceColumns: 6,
  },
  library: {
    pierWidth: .32, divisions: [-.19, .19], windowPitch: .82, windowHeightRatio: .75,
    portalWidthRatio: .42, portalHeightLimit: 1.85, portalHeightRatio: .32, entranceColumns: 4,
  },
  laboratory: {
    pierWidth: .26, divisions: [-.31, 0, .31], endDivisions: [-.3, -.1, .1, .3],
    windowPitch: .70, windowHeightRatio: .72,
    portalWidthRatio: .38, portalHeightLimit: 1.85, portalHeightRatio: .32, entranceColumns: 6,
  },
  administration: {
    pierWidth: .42, divisions: [-.32, -.12, .12, .32], windowPitch: .9, windowHeightRatio: .70,
    portalWidthRatio: .52, portalHeightLimit: 1.95, portalHeightRatio: .32, entranceColumns: 8,
  },
  activity: {
    pierWidth: .28, divisions: [-.37, .37], windowPitch: 1.65, windowHeightRatio: .77,
    portalWidthRatio: .66, portalHeightLimit: 1.35, portalHeightRatio: .28, entranceColumns: 2,
  },
  dormitory: {
    pierWidth: .18, divisions: [], roomBayPitch: .8, windowPitch: .8, windowHeightRatio: .68,
    portalWidthRatio: .30, portalHeightLimit: 1.55, portalHeightRatio: .30, entranceColumns: 4,
  },
};

/** Shared opening layout keeps curtain panes out of the projecting limestone piers. */
export function facadeBays(span: number, kind: CampusBuildingKind, endElevation: boolean) {
  const edge = Math.min(.52, span * .095);
  const style = facadeStyles[kind];
  const { pierWidth } = style;
  const divisions = endElevation && style.endDivisions ? style.endDivisions : style.divisions;
  let piers = divisions.map((division) => division * span);
  if (style.roomBayPitch) {
    // Every dorm room gets one opening between full-height piers, on all four elevations.
    const usableSpan = span - edge * 2;
    const roomCount = Math.max(2, Math.ceil(usableSpan / style.roomBayPitch));
    const roomWidth = (usableSpan - pierWidth * (roomCount - 1)) / roomCount;
    piers = Array.from({ length: roomCount - 1 }, (_, index) =>
      -span / 2 + edge + (index + 1) * roomWidth + (index + .5) * pierWidth);
  }
  const boundaries = [-span / 2 + edge / 2, ...piers, span / 2 - edge / 2];
  const widths = [edge, ...piers.map(() => pierWidth), edge];
  const bays = boundaries.slice(0, -1).map((left, index) => ({
    start: left + widths[index] / 2,
    end: boundaries[index + 1] - widths[index + 1] / 2,
  }));
  return { edge, pierWidth, piers, bays };
}

/** Recessed pavilions, porticoes and stepped cornices all belong to the cutaway shell. */
export function createArchitecturalFacade(options: CampusBuildingOptions, stone: THREE.Material, metal: THREE.Material) {
  const { width, depth, height, kind } = options;
  const group = new THREE.Group();
  group.name = 'architectural-envelope';
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const masonry: Placement[] = [], joints: Placement[] = [], spandrels: Placement[] = [], cornices: Placement[] = [];
  const floors = buildingFloorCount(height), floorHeight = height / floors;
  const addBatch = (name: string, placements: Placement[], material: THREE.Material, parent = group) => {
    if (!placements.length) return;
    const mesh = new THREE.InstancedMesh(cube, material, placements.length);
    mesh.name = name;
    const dummy = new THREE.Object3D();
    placements.forEach(({ at, size }, index) => {
      dummy.position.set(...at); dummy.scale.set(...size); dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
    });
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.computeBoundingSphere(); parent.add(mesh);
  };

  for (const endElevation of [false, true]) {
    const span = endElevation ? depth : width;
    const halfDepth = (endElevation ? width : depth) / 2;
    const { edge, pierWidth, piers, bays } = facadeBays(span, kind, endElevation);
    for (const side of [-1, 1]) {
      const place = (target: Placement[], along: number, y: number, inset: number, w: number, h: number, d: number) => {
        target.push(endElevation
          ? { at: [side * (halfDepth - inset), y, along], size: [d, h, w] }
          : { at: [along, y, side * (halfDepth - inset)], size: [w, h, d] });
      };
      // Thick piers, shallow glass and pronounced top/bottom rails read as an actual pavilion.
      const uprights = [
        { x: -span / 2 + edge / 2, w: edge },
        ...piers.map((x) => ({ x, w: pierWidth })),
        { x: span / 2 - edge / 2, w: edge },
      ];
      for (const { x, w } of uprights) {
        place(masonry, x, height / 2, .14, w, height, .28);
        for (let level = 1; level < floors * 2; level += 1) {
          place(joints, x, level * floorHeight / 2, .004, w, .012, .006);
        }
      }
      for (const bay of bays) {
        const center = (bay.start + bay.end) / 2;
        const bayWidth = bay.end - bay.start;
        for (let floor = 1; floor < floors; floor += 1) {
          // Blue horizontal spandrels join the window grid instead of a solid black centre.
          place(spandrels, center, floor * floorHeight + .015, .282, bayWidth, .16, .05);
          place(cornices, center, floor * floorHeight - .065, .255, bayWidth, .035, .07);
        }
        place(masonry, center, .23, .17, bayWidth, .18, .30);
      }
      // Two stepped stone rims conceal the roof thickness; their inner edges stay clear of PV.
      place(masonry, 0, height - .22, .13, span, .31, .26);
      place(cornices, 0, height - .435, .10, span, .09, .20);
      place(masonry, 0, height + .045, .14, span, .23, .28);
      place(cornices, 0, height + .17, .11, span, .06, .22);
      // Narrow recessed upper gallery glazing supplies clerestory detail below the roof plane.
      for (const bay of bays) {
        const segments = Math.max(1, Math.round((bay.end - bay.start) / .7));
        for (let segment = 0; segment <= segments; segment += 1) {
          place(cornices, bay.start + (bay.end - bay.start) * segment / segments, height - .52, .245, .035, .16, .045);
        }
      }
    }
  }
  const stoneJoint = new THREE.MeshStandardMaterial({ color: '#9b9e94', roughness: .94 });
  const spandrel = new THREE.MeshStandardMaterial({ color: '#477087', roughness: .36, metalness: .48 });
  addBatch('architectural-stone-wings', masonry, stone);
  addBatch('stone-panel-joints', joints, stoneJoint);
  addBatch('curtain-wall-spandrels', spandrels, spandrel);
  addBatch('stepped-cornices', cornices, stone);

  const entrance = new THREE.Group(); entrance.name = 'entrance-colonnade';
  const style = facadeStyles[kind];
  const portalWidth = width * style.portalWidthRatio;
  const portalHeight = Math.min(style.portalHeightLimit, height * style.portalHeightRatio);
  const columns: Placement[] = [];
  const columnCount = style.entranceColumns;
  for (let index = 0; index < columnCount; index += 1) {
    const x = (index / (columnCount - 1) - .5) * portalWidth;
    // Paired limestone columns and a deep canopy make a shaded entry at overview scale.
    columns.push({ at: [x, portalHeight / 2 + .12, depth / 2 - .10], size: [.11, portalHeight, .20] });
  }
  columns.push({ at: [0, portalHeight + .17, depth / 2 - .28], size: [portalWidth + .3, .20, .56] });
  addBatch('entrance-column-stone', columns, stone, entrance);
  const soffit: Placement[] = [{ at: [0, portalHeight + .055, depth / 2 - .28], size: [portalWidth + .12, .035, .46] }];
  addBatch('entrance-recessed-soffit', soffit, metal, entrance);
  const steps: Placement[] = [];
  for (let index = 0; index < 3; index += 1) {
    steps.push({ at: [0, .035 + index * .045, depth / 2 - .12 - index * .17], size: [portalWidth + .45 - index * .12, .07, .22] });
  }
  addBatch('entrance-stair-stone', steps, stone, entrance);
  group.add(entrance);
  return group;
}
