import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CAMPUS_BUILDINGS, EQUIPMENT_POSITIONS } from './campusLayout';
import { createCampusWorld } from './campusWorld';
import type { SceneFrame, SceneSettings } from './sceneState';

const settings = (extra: Partial<SceneSettings> = {}): SceneSettings => ({ quality: 'balanced', energy: true, buildings: false, underground: false, life: true, weather: 'auto', season: 'summer', reducedMotion: false, cutaway: false, exploded: false, tour: false, paused: false, comparison: false, focusedFloor: 0, inspectionMode: 'full', inspectionPosition: 50, ...extra });
const frame = { hour: 12, mode: 'cooling', pvKw: 300, plantKw: 100, pumpKw: 8, chargeKw: 0, dischargeKw: 50, directKw: 150, gridImportKw: 30, gridExportKw: 0, cloud: 0.3, wind: 2, temperature: 30, buildings: [] } as unknown as SceneFrame;

describe('campus world', () => {
  it('provides six distinct selectable buildings and non-overlapping footprints', () => {
    const world = createCampusWorld();
    expect(CAMPUS_BUILDINGS).toHaveLength(6);
    expect(new Set(CAMPUS_BUILDINGS.map((building) => building.id)).size).toBe(6);
    CAMPUS_BUILDINGS.forEach((a, index) => {
      expect(world.objects.get(a.id)?.userData.interactive).toBe(true);
      CAMPUS_BUILDINGS.slice(index + 1).forEach((b) => {
        const separateX = Math.abs(a.position[0] - b.position[0]) > (a.width + b.width) / 2;
        const separateZ = Math.abs(a.position[2] - b.position[2]) > (a.depth + b.depth) / 2;
        expect(separateX || separateZ).toBe(true);
      });
    });
    for (const id of ['ac', 'storage', 'grid'] as const) expect(world.objects.get(id)?.position.toArray()).toEqual(EQUIPMENT_POSITIONS[id]);
  });

  it('mounts each PV array within its associated roof footprint and above the roof', () => {
    const world = createCampusWorld();
    world.group.updateMatrixWorld(true);
    const roofs = world.objects.get('pv')!.children;
    expect(roofs.length).toBeGreaterThanOrEqual(3);
    roofs.forEach((roof) => {
      const building = CAMPUS_BUILDINGS.find((item) => item.id === roof.userData.buildingId)!;
      expect(building).toBeDefined();
      const bounds = new THREE.Box3().setFromObject(roof);
      expect(bounds.min.y).toBeGreaterThan(building.height);
      expect(bounds.min.x).toBeGreaterThanOrEqual(building.position[0] - building.width / 2);
      expect(bounds.max.x).toBeLessThanOrEqual(building.position[0] + building.width / 2);
      expect(bounds.min.z).toBeGreaterThanOrEqual(building.position[2] - building.depth / 2);
      expect(bounds.max.z).toBeLessThanOrEqual(building.position[2] + building.depth / 2);
    });
  });

  it('stops mechanical and environment motion when paused or reduced motion is enabled', () => {
    const world = createCampusWorld();
    const fan = world.group.getObjectByName('ac-top-fan-rotor')!;
    world.update(0.1, 1, frame, settings(), '');
    expect(fan.rotation.y).not.toBe(0);
    const rotation = fan.rotation.y;
    const bus = world.group.getObjectByName('campus-shuttle')!;
    const position = bus.position.clone();
    world.update(1, 2, frame, settings({ paused: true }), '');
    expect(fan.rotation.y).toBe(rotation);
    expect(bus.position.equals(position)).toBe(true);
    world.update(1, 3, frame, settings({ reducedMotion: true }), '');
    expect(fan.rotation.y).toBe(rotation);
    expect(bus.position.equals(position)).toBe(true);
    world.update(1, 4, { ...frame, plantKw: 0 }, settings(), '');
    expect(fan.rotation.y).toBe(rotation);
  });

  it('limits cutaway to the selected building and restores its shell after selection changes', () => {
    const world = createCampusWorld();
    const a = world.objects.get('building-a')!;
    const b = world.objects.get('building-b')!;
    world.update(0, 0, frame, settings({ cutaway: true }), 'building-a');
    expect(a.getObjectByName('opaque-core')!.visible).toBe(false);
    expect(a.getObjectByName('interior-floors')!.visible).toBe(true);
    expect(b.getObjectByName('opaque-core')!.visible).toBe(true);
    world.update(0, 0, frame, settings({ cutaway: true }), 'building-b');
    expect(a.getObjectByName('opaque-core')!.visible).toBe(true);
    expect(a.getObjectByName('interior-floors')!.visible).toBe(false);
    expect(b.getObjectByName('opaque-core')!.visible).toBe(false);
  });

  it('exposes an underground strip only on request without hiding the entire landscape', () => {
    const world = createCampusWorld();
    world.update(0, 0, frame, settings({ underground: true }), '');
    expect(world.group.getObjectByName('underground-cover')!.visible).toBe(false);
    expect(world.group.getObjectByName('campus-ground')!.visible).toBe(true);
    world.update(0, 0, frame, settings(), '');
    expect(world.group.getObjectByName('underground-cover')!.visible).toBe(true);
  });

  it('keeps laboratory roof PV clear of the air handling equipment', () => {
    const world = createCampusWorld();
    world.group.updateMatrixWorld(true);
    const array = world.objects.get('pv')!.children.find((roof) => roof.userData.buildingId === 'building-c')!;
    const equipment = world.objects.get('building-c')!.getObjectByName('roof-equipment')!;
    expect(new THREE.Box3().setFromObject(array).intersectsBox(new THREE.Box3().setFromObject(equipment))).toBe(false);
  });

  it('uses occupancy percentages to vary night window intensity', () => {
    const world = createCampusWorld();
    const windows = world.objects.get('building-a')!.getObjectByName('window-panes-lit') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
    const building = { id: 'building-a', label: 'A', thermalKw: 50, temperature: 25, occupancy: 25, comfort: 95, connected: true };
    world.update(0, 0, { ...frame, hour: 20, buildings: [building] }, settings(), '');
    const low = windows.material.emissiveIntensity;
    world.update(0, 0, { ...frame, hour: 20, buildings: [{ ...building, occupancy: 75 }] }, settings(), '');
    expect(windows.material.emissiveIntensity).toBeGreaterThan(low);
  });

});

it('isolates the requested floor and restores all floors on deselection', () => {
  const world=createCampusWorld();
  const building=world.objects.get('building-a')!;
  const floors=building.getObjectByName('interior-floors')!;
  world.update(0,0,frame,settings({focusedFloor:2}), 'building-a');
  expect(floors.visible).toBe(true);
  expect(floors.children.filter(f=>f.visible).map(f=>f.name)).toEqual(['structure-level-2']);
  expect(building.getObjectByName('opaque-core')!.visible).toBe(false);
  world.update(0,0,frame,settings({cutaway:true,focusedFloor:0}), 'building-a');
  expect(floors.children.every(f=>f.visible)).toBe(true);
  world.update(0,0,frame,settings({focusedFloor:2}), 'building-b');
  expect(building.getObjectByName('opaque-core')!.visible).toBe(true);
});

it('opens a movable inspection window while retaining the remainder of the road', () => {
  const world=createCampusWorld();
  world.update(0,0,frame,settings({underground:true,inspectionMode:'window',inspectionPosition:0}), '');
  const left=world.group.getObjectByName('inspection-cover-west')!;
  const right=world.group.getObjectByName('inspection-cover-east')!;
  expect(left.visible).toBe(true);
  expect(right.visible).toBe(true);
  expect(right.position.x-right.scale.x/2).toBeCloseTo(-7);
  world.update(0,0,frame,settings({underground:true,inspectionMode:'window',inspectionPosition:100}), '');
  expect(right.visible).toBe(true);
  expect(left.position.x+left.scale.x/2).toBeCloseTo(9);
  world.update(0,0,frame,settings({underground:false,inspectionMode:'window'}), '');
  expect(left.visible||right.visible).toBe(false);
  expect(world.group.getObjectByName('underground-cover')!.visible).toBe(true);
});

it('continues city terrain outside the campus without sealing the inspection trench', () => {
  const world = createCampusWorld();
  const terrain = world.group.getObjectByName('surrounding-terrain')!;
  expect(terrain).toBeDefined();
  world.group.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(terrain);
  expect(bounds.min.x).toBeLessThan(-80);
  expect(bounds.max.x).toBeGreaterThan(80);
  const ray = new THREE.Raycaster(new THREE.Vector3(3, 15, 7.5), new THREE.Vector3(0, -1, 0));
  expect(ray.intersectObject(terrain, true)).toHaveLength(0);
  expect(world.group.getObjectByName('city-context')).toBeDefined();
});

it('uses varied clustered tree crowns and roof arrays for all six architectural volumes', () => {
  const world = createCampusWorld();
  const trunks = world.group.getObjectByName('tree-trunks') as THREE.InstancedMesh;
  const crowns = world.group.getObjectByName('tree-canopies') as THREE.InstancedMesh;
  expect(crowns.count).toBeGreaterThanOrEqual(trunks.count * 6);
  expect(world.objects.get('pv')!.children).toHaveLength(6);
});

it('keeps visible architectural glazing in front of the opaque shell', () => {
  const world = createCampusWorld();
  for (const layout of CAMPUS_BUILDINGS) {
    const building = world.objects.get(layout.id)!;
    const core = new THREE.Box3().setFromObject(building.getObjectByName('opaque-core')!);
    const front = new THREE.Box3().setFromObject(building.getObjectByName('facade-glass-front')!);
    expect(front.min.z).toBeGreaterThan(core.max.z);
  }
});


it('keeps all roof services outside their photovoltaic arrays and foreground shells clear of the trench', () => {
  const world = createCampusWorld(); world.group.updateMatrixWorld(true);
  for (const layout of CAMPUS_BUILDINGS) {
    const building = world.objects.get(layout.id)!;
    const services = building.getObjectByName('roof-equipment') ?? building.getObjectByName('roof-service-strip')!;
    const pv = world.objects.get('pv')!.children.find((roof) => roof.userData.buildingId === layout.id)!;
    expect(new THREE.Box3().setFromObject(pv).intersectsBox(new THREE.Box3().setFromObject(services))).toBe(false);
    if (layout.position[2] === 3) {
      expect(new THREE.Box3().setFromObject(building).max.z).toBeLessThanOrEqual(6.001);
    }
  }
});

it('opens and restores the opaque tank jacket without hiding the full thermal layers', () => {
  const world = createCampusWorld();
  const jacket = world.objects.get('storage')!.getObjectByName('tank-metal-jacket');
  expect(jacket).toBeDefined();
  world.update(0, 0, frame, settings({ cutaway: true }), 'storage');
  expect(jacket!.visible).toBe(false);
  expect(world.tank.storedLayer.parent).toBe(world.tank.group);
  world.update(0, 0, frame, settings(), 'building-a');
  expect(jacket!.visible).toBe(true);
});

it('keeps the refined facade storeys aligned with selectable structural floors', () => {
  const world = createCampusWorld();
  const teaching = world.objects.get('building-a')!;
  expect(teaching.getObjectByName('interior-floors')!.children).toHaveLength(6);
  expect(teaching.children.filter(child => child.name.startsWith('floor-band-'))).toHaveLength(6);
});

it('drives top-mounted plant fans and stops them at zero power or reduced motion', () => {
  const world=createCampusWorld();
  const rotor=world.objects.get('ac')!.getObjectByName('ac-top-fan-rotor')!;
  expect(rotor).toBeDefined();
  world.update(.1,1,frame,settings(),'');
  const running=rotor.rotation.y;
  expect(running).not.toBe(0);
  world.update(1,2,{...frame,plantKw:0},settings(),'');
  expect(rotor.rotation.y).toBe(running);
  world.update(1,3,frame,settings({reducedMotion:true}),'');
  expect(rotor.rotation.y).toBe(running);
});

it('keeps detailed plant shell and roof hardware attached during cutaway and explosion', () => {
  const world = createCampusWorld();
  const plant = world.objects.get('ac')!;
  const housing = plant.getObjectByName('ac-housing')!;
  const cabinets = plant.getObjectByName('plant-service-cabinets')!;
  const guard = plant.getObjectByName('plant-fan-safety-mesh')!;
  expect(cabinets).toBeDefined(); expect(guard).toBeDefined();
  expect(housing.getObjectByName('plant-service-cabinets')).toBe(cabinets);
  world.group.updateMatrixWorld(true);
  const y = guard.getWorldPosition(new THREE.Vector3()).y;
  world.update(0,0,frame,settings({cutaway:true,exploded:true}),'ac');
  world.group.updateMatrixWorld(true);
  expect(housing.visible).toBe(false);
  expect(guard.getWorldPosition(new THREE.Vector3()).y - y).toBeCloseTo(1.4);
  world.update(0,0,frame,settings(),'');
  expect(housing.visible).toBe(true);
});


it('keeps plant service hardware within its platform and the walkway clear of thermal ports', () => {
  const world = createCampusWorld();
  const plant = world.objects.get('ac')!;
  world.group.updateMatrixWorld(true);
  const pad = new THREE.Box3().setFromObject(plant.getObjectByName('equipment-service-pad')!);
  for (const name of ['plant-service-cabinets', 'plant-service-walkway']) {
    const detail = plant.getObjectByName(name);
    expect(detail).toBeDefined();
    const bounds = new THREE.Box3().setFromObject(detail!);
    expect(bounds.min.x).toBeGreaterThanOrEqual(pad.min.x);
    expect(bounds.max.x).toBeLessThanOrEqual(pad.max.x);
    expect(bounds.min.z).toBeGreaterThanOrEqual(pad.min.z);
    expect(bounds.max.z).toBeLessThanOrEqual(pad.max.z);
    for (const port of ['ac-supply-pipe', 'ac-return-pipe']) {
      expect(bounds.intersectsBox(new THREE.Box3().setFromObject(plant.getObjectByName(port)!))).toBe(false);
    }
  }
});


it('freezes new tree crowns under pause/reduced motion while allowing a season change', () => {
  const world = createCampusWorld();
  const crowns = world.group.getObjectByName('tree-canopies') as THREE.InstancedMesh;
  world.update(.4,.4,{...frame,wind:5},settings(),'');
  const moving = Array.from(crowns.instanceMatrix.array);
  world.update(1,1.4,{...frame,wind:5},settings(),'');
  expect(Array.from(crowns.instanceMatrix.array)).not.toEqual(moving);
  const stopped = Array.from(crowns.instanceMatrix.array);
  const summer = (crowns.material as THREE.MeshStandardMaterial).color.clone();
  world.update(1,2.4,{...frame,wind:5},settings({paused:true,season:'winter'}),'');
  expect(Array.from(crowns.instanceMatrix.array)).toEqual(stopped);
  expect((crowns.material as THREE.MeshStandardMaterial).color.equals(summer)).toBe(false);
  world.update(1,3.4,{...frame,wind:5},settings({reducedMotion:true}),'');
  expect(Array.from(crowns.instanceMatrix.array)).toEqual(stopped);
});

it('uses each program facade in the campus and preserves demo identity through cutaway', () => {
  const world = createCampusWorld();
  const pierCount = (id:string) => (world.objects.get(id)!.getObjectByName('architectural-stone-wings') as THREE.InstancedMesh).count;
  expect(pierCount('building-d')).toBeGreaterThan(pierCount('building-a'));
  expect(pierCount('building-f')).toBeGreaterThan(pierCount('building-a'));
  const e = world.objects.get('building-e')!;
  const matrix = new THREE.Matrix4(), scale = new THREE.Vector3();
  const activity = e.getObjectByName('window-panes-dark') as THREE.InstancedMesh;
  activity.getMatrixAt(0,matrix);scale.setFromMatrixScale(matrix);
  expect(scale.x).toBeGreaterThan(1);
  for (const id of ['building-d','building-e','building-f']) {
    const object=world.objects.get(id)!;
    world.update(0,0,frame,settings({cutaway:true}),id);
    expect(object.getObjectByName('architectural-envelope')!.visible).toBe(false);
    expect(object.getObjectByName('interior-floors')!.visible).toBe(true);
    expect(object.userData.connected).toBe(id==='building-d');
  }
});

it('keeps tree trunks and complete canopy bounds outside all six building shells', () => {
  const world = createCampusWorld();
  const bounds = CAMPUS_BUILDINGS.map(b => new THREE.Box3(
    new THREE.Vector3(b.position[0]-b.width/2,0,b.position[2]-b.depth/2),
    new THREE.Vector3(b.position[0]+b.width/2,b.height,b.position[2]+b.depth/2)));
  const matrix=new THREE.Matrix4();
  for(const name of ['tree-trunks','tree-canopies']) {
    const trees=world.group.getObjectByName(name) as THREE.InstancedMesh;
    trees.geometry.computeBoundingBox();
    for(let i=0;i<trees.count;i++) {
      trees.getMatrixAt(i,matrix);
      const tree=trees.geometry.boundingBox!.clone().applyMatrix4(matrix).expandByScalar(.12);
      expect(bounds.some(building=>building.intersectsBox(tree)), `${name} instance ${i}`).toBe(false);
    }
  }
});
