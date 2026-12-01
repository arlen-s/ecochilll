import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createCampusBuilding } from './campusBuildings';
import { buildingFloorCount, CAMPUS_BUILDINGS, type CampusBuildingKind } from './campusLayout';

const buildingKinds: CampusBuildingKind[] = ['teaching', 'library', 'laboratory', 'administration', 'activity', 'dormitory'];

const teachingBuilding = () => createCampusBuilding({
  id: 'building-a',
  label: '教学楼 A',
  kind: 'teaching',
  width: 4.6,
  height: 6,
  depth: 4.2,
  position: [-6.2, 0, -0.8],
});

describe('campus building factory', () => {
  it('preserves interaction metadata, footprint, and the PV roof elevation', () => {
    const building = teachingBuilding();
    const bounds = new THREE.Box3().setFromObject(building);

    expect(building.userData).toMatchObject({ id: 'building-a', label: '教学楼 A', interactive: true });
    expect(building.position.toArray()).toEqual([-6.2, 0, -0.8]);
    expect(bounds.min.y).toBeCloseTo(0);
    expect(bounds.max.y).toBeCloseTo(6.2, 1);
    expect(bounds.max.x - bounds.min.x).toBeCloseTo(4.6, 1);
    expect(bounds.max.z - bounds.min.z).toBeCloseTo(4.2, 1);
  });

  it('uses visible floor bands and batches dark and sparse lit panes across facades', () => {
    const building = teachingBuilding();
    const bands = building.children.filter((child) => child.name.startsWith('floor-band'));
    const panes: THREE.InstancedMesh[] = [];
    building.traverse((child) => {
      if (child instanceof THREE.InstancedMesh && child.name.startsWith('window-panes-')) panes.push(child);
    });

    expect(bands.length).toBeGreaterThanOrEqual(3);
    expect(panes.map((mesh) => mesh.name).sort()).toEqual(['window-panes-dark', 'window-panes-lit']);
    expect(panes.reduce((count, mesh) => count + mesh.count, 0)).toBeGreaterThanOrEqual(24);
    expect(panes.find((mesh) => mesh.name === 'window-panes-lit')!.count).toBeLessThan(
      panes.find((mesh) => mesh.name === 'window-panes-dark')!.count / 4,
    );

    for (const paneSet of panes) {
      const matrix = new THREE.Matrix4();
      const position = new THREE.Vector3();
      const rotation = new THREE.Quaternion();
      const scale = new THREE.Vector3();
      const faceDirections: number[] = [];
      for (let index = 0; index < paneSet.count; index += 1) {
        paneSet.getMatrixAt(index, matrix);
        matrix.decompose(position, rotation, scale);
        faceDirections.push(Math.abs(new THREE.Vector3(0, 0, 1).applyQuaternion(rotation).z));
      }
      expect(faceDirections.some((direction) => direction > 0.9)).toBe(true);
      expect(faceDirections.some((direction) => direction < 0.1)).toBe(true);
    }
  });

  it('frames each window with batched surrounds and mullions', () => {
    const building = teachingBuilding();
    const frame = building.getObjectByName('window-frames');
    const mullions = building.getObjectByName('window-mullions');
    const panes = ['window-panes-dark', 'window-panes-lit'].map((name) =>
      building.getObjectByName(name) as THREE.InstancedMesh,
    );
    const paneCount = panes.reduce((count, mesh) => count + (mesh?.count ?? 0), 0);

    expect(frame).toBeInstanceOf(THREE.InstancedMesh);
    expect(mullions).toBeInstanceOf(THREE.InstancedMesh);
    expect((frame as THREE.InstancedMesh).count).toBe(paneCount);
    expect((mullions as THREE.InstancedMesh).count).toBe(paneCount);
  });

  it('gives the library a vertical glass atrium', () => {
    const building = createCampusBuilding({
      id: 'building-b', label: '图书馆', kind: 'library', width: 4.8, height: 7.4,
      depth: 4.6, position: [0.2, 0, 1.1],
    });

    expect(building.getObjectByName('atrium')).toBeInstanceOf(THREE.Group);
    expect(building.getObjectByName('atrium-glass')).toBeInstanceOf(THREE.Mesh);
  });

  it('gives the laboratory separate rooftop equipment', () => {
    const building = createCampusBuilding({
      id: 'building-c', label: '实验楼', kind: 'laboratory', width: 3.8, height: 4.8,
      depth: 3.8, position: [6.2, 0, -1.6],
    });
    const equipment = building.getObjectByName('roof-equipment');

    expect(equipment).toBeInstanceOf(THREE.Group);
    expect(equipment?.children.length).toBeGreaterThanOrEqual(2);
  });
});

it('recesses curtain glazing behind stone wings while keeping it in front of the solid core', () => {
  const building = teachingBuilding();
  building.updateMatrixWorld(true);
  const core = new THREE.Box3().setFromObject(building.getObjectByName('opaque-core')!);
  const glass = new THREE.Box3().setFromObject(building.getObjectByName('facade-glass-front')!);
  const wings = building.getObjectByName('architectural-stone-wings');
  expect(wings).toBeDefined();
  const wingBounds = new THREE.Box3().setFromObject(wings!);
  expect(glass.min.z).toBeGreaterThan(core.max.z);
  expect(wingBounds.max.z - glass.max.z).toBeGreaterThan(.2);
});

it('uses readable curtain-wall panes rather than narrow slit windows on the main elevation', () => {
  const building = createCampusBuilding({ id: 'wide', label: 'Teaching', kind: 'teaching', width: 10, height: 6.3, depth: 6, position: [0, 0, 0] });
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const ratios: number[] = [];
  for (const name of ['window-panes-dark', 'window-panes-lit']) {
    const panes = building.getObjectByName(name) as THREE.InstancedMesh;
    for (let index = 0; index < panes.count; index += 1) {
      panes.getMatrixAt(index, matrix);
      matrix.decompose(position, rotation, scale);
      if (position.z > 2.5 && Math.abs(position.x) < 4) ratios.push(scale.x / scale.y);
    }
  }
  ratios.sort((a, b) => a - b);
  expect(ratios[Math.floor(ratios.length / 2)]).toBeGreaterThan(.7);
});

it.each(buildingKinds)('keeps %s curtain panes clear of masonry and raised roof rims below the PV supports', (kind) => {
  const height = 6.3;
  const building = createCampusBuilding({ id: kind, label: kind, kind, width: 10, height, depth: 6, position: [0, 0, 0] });
  building.updateMatrixWorld(true);
  const masonry = building.getObjectByName('architectural-stone-wings') as THREE.InstancedMesh;
  const matrix = new THREE.Matrix4();
  masonry.geometry.computeBoundingBox();
  const pierBounds = Array.from({ length: masonry.count }, (_, index) => {
    masonry.getMatrixAt(index, matrix);
    return masonry.geometry.boundingBox!.clone().applyMatrix4(matrix);
  });
  for (const name of ['window-panes-dark', 'window-panes-lit']) {
    const panes = building.getObjectByName(name) as THREE.InstancedMesh;
    panes.geometry.computeBoundingBox();
    for (let index = 0; index < panes.count; index += 1) {
      panes.getMatrixAt(index, matrix);
      const bounds = panes.geometry.boundingBox!.clone().applyMatrix4(matrix);
      expect(pierBounds.some((pier) => pier.intersectsBox(bounds))).toBe(false);
    }
  }
  const envelope = building.getObjectByName('architectural-envelope')!;
  const bounds = new THREE.Box3().setFromObject(envelope);
  // PV support feet begin at height + .24; leave a visible air gap at the highest rim.
  expect(bounds.max.y).toBeLessThanOrEqual(height + .201);
  expect(bounds.min.x).toBeGreaterThanOrEqual(-5.001);
  expect(bounds.max.x).toBeLessThanOrEqual(5.001);
  expect(bounds.min.z).toBeGreaterThanOrEqual(-3.001);
  expect(bounds.max.z).toBeLessThanOrEqual(3.001);
});

it('distributes warm windows across rooms instead of illuminating complete storeys', () => {
  const building=createCampusBuilding({id:'a',label:'A',kind:'teaching',width:10,height:6.3,depth:6,position:[0,0,0]});
  const rows=new Map<number,{lit:number;total:number}>();
  const matrix=new THREE.Matrix4(), position=new THREE.Vector3();
  for (const name of ['window-panes-dark','window-panes-lit']) {
    const panes=building.getObjectByName(name) as THREE.InstancedMesh;
    for(let i=0;i<panes.count;i++) {
      panes.getMatrixAt(i,matrix);position.setFromMatrixPosition(matrix);
      if(position.z<2.6)continue;
      const y=Math.round(position.y*100), row=rows.get(y)??{lit:0,total:0};
      row.total++;if(name==='window-panes-lit')row.lit++;rows.set(y,row);
    }
  }
  const litRows=[...rows.values()].filter(row=>row.lit>0);
  expect(litRows.length).toBeGreaterThan(1);
  expect(litRows.every(row=>row.lit<row.total)).toBe(true);
});

it.each(buildingKinds)('avoids coplanar legacy stone surfaces on %s', (kind) => {
  const building = createCampusBuilding({ id:'a', label:'A', kind, width:10, height:6.3, depth:6, position:[0,0,0] });
  building.updateMatrixWorld(true);
  const masonry = building.getObjectByName('architectural-stone-wings') as THREE.InstancedMesh;
  masonry.geometry.computeBoundingBox();
  const matrix = new THREE.Matrix4();
  const faces = Array.from({length:masonry.count}, (_, i) => {
    masonry.getMatrixAt(i,matrix);
    return masonry.geometry.boundingBox!.clone().applyMatrix4(matrix);
  });
  for (const child of building.children) {
    if (!(child instanceof THREE.Mesh) || child instanceof THREE.InstancedMesh) continue;
    if (!(child.material as THREE.Material).userData.campusSurface) continue;
    const bounds = new THREE.Box3().setFromObject(child);
    if (bounds.max.y < .3) continue;
    const duplicate = faces.some(face => Math.abs(face.max.z-bounds.max.z)<1e-5
      && Math.min(face.max.x,bounds.max.x)-Math.max(face.min.x,bounds.min.x)>.02
      && Math.min(face.max.y,bounds.max.y)-Math.max(face.min.y,bounds.min.y)>.02);
    expect(duplicate, child.name).toBe(false);
  }
});


const instanceBounds = (building: THREE.Group, name: string) => {
  const mesh = building.getObjectByName(name) as THREE.InstancedMesh;
  mesh.geometry.computeBoundingBox();
  const matrix = new THREE.Matrix4();
  return Array.from({ length: mesh.count }, (_, index) => {
    mesh.getMatrixAt(index, matrix);
    return mesh.geometry.boundingBox!.clone().applyMatrix4(matrix);
  });
};

const comparableBuilding = (kind: CampusBuildingKind) => createCampusBuilding({
  id: kind, label: kind, kind, width: 10, height: 6.3, depth: 6, position: [0, 0, 0],
});

const frontPiers = (building: THREE.Group) => instanceBounds(building, 'architectural-stone-wings')
  .filter(bounds => bounds.max.y - bounds.min.y > 6 && bounds.min.z > 2.5)
  .sort((a, b) => a.min.x - b.min.x);

it('gives administration symmetrical office divisions and a broader columned entrance', () => {
  const administration = comparableBuilding('administration');
  const piers = frontPiers(administration);
  expect(piers).toHaveLength(6);
  piers.forEach((pier, index) => expect(pier.min.x).toBeCloseTo(-piers[piers.length - index - 1].max.x));
  const columns = instanceBounds(administration, 'entrance-column-stone');
  const teachingColumns = instanceBounds(comparableBuilding('teaching'), 'entrance-column-stone');
  expect(columns.length).toBeGreaterThan(teachingColumns.length);
  expect(columns.slice(-1)[0].getSize(new THREE.Vector3()).x).toBeGreaterThan(teachingColumns.slice(-1)[0].getSize(new THREE.Vector3()).x);
});

it('gives the activity centre broad horizontal glazing and a low wide canopy', () => {
  const activity = comparableBuilding('activity');
  const teaching = comparableBuilding('teaching');
  const paneWidths = (building: THREE.Group) => ['window-panes-dark', 'window-panes-lit']
    .flatMap(name => instanceBounds(building, name))
    .filter(bounds => bounds.min.z > 2.5)
    .map(bounds => bounds.getSize(new THREE.Vector3()).x);
  const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  expect(average(paneWidths(activity))).toBeGreaterThan(average(paneWidths(teaching)) * 1.35);
  const canopy = instanceBounds(activity, 'entrance-column-stone').slice(-1)[0];
  const teachingCanopy = instanceBounds(teaching, 'entrance-column-stone').slice(-1)[0];
  expect(canopy.max.y).toBeLessThan(teachingCanopy.max.y - .3);
  expect(canopy.getSize(new THREE.Vector3()).x).toBeGreaterThan(6);
  const piers = frontPiers(activity);
  expect(piers[2].min.x - piers[1].max.x).toBeGreaterThan(6);
});

it('gives dormitories denser room windows and a repeated vertical masonry rhythm', () => {
  const dormitory = comparableBuilding('dormitory');
  const teaching = comparableBuilding('teaching');
  expect(frontPiers(dormitory).length).toBeGreaterThan(frontPiers(teaching).length * 2);
  const frontTopPanes = (building: THREE.Group) => ['window-panes-dark', 'window-panes-lit']
    .flatMap(name => instanceBounds(building, name))
    .filter(bounds => bounds.min.z > 2.5 && bounds.min.y > 5);
  const dormPanes = frontTopPanes(dormitory);
  expect(dormPanes.length).toBeGreaterThan(frontTopPanes(teaching).length);
  expect(dormPanes.every(pane => pane.getSize(new THREE.Vector3()).x < .7)).toBe(true);
});

it.each(CAMPUS_BUILDINGS)('preserves $kind storeys, footprint, roof surface and interaction metadata at campus dimensions', layout => {
  const building = createCampusBuilding({ ...layout, position: [0, 0, 0] });
  expect(building.userData).toMatchObject({ id: layout.id, label: layout.label, interactive: true });
  expect(building.children.filter(child => child.name.startsWith('floor-band-'))).toHaveLength(buildingFloorCount(layout.height));
  const roof = new THREE.Box3().setFromObject(building.getObjectByName('roof-slab')!);
  expect(roof.max.y).toBeCloseTo(layout.height + .1);
  const envelope = new THREE.Box3().setFromObject(building.getObjectByName('architectural-envelope')!);
  expect(envelope.min.x).toBeCloseTo(-layout.width / 2);
  expect(envelope.max.x).toBeCloseTo(layout.width / 2);
  expect(envelope.min.z).toBeCloseTo(-layout.depth / 2);
  expect(envelope.max.z).toBeCloseTo(layout.depth / 2);
  expect(envelope.max.y).toBeLessThan(layout.height + .24);
});
