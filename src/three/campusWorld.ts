import * as THREE from 'three';
import { createContactShadowMaterial } from './campusMaterials';
import { createCampusBuilding } from './campusBuildings';
import { createAcStation, createGridGateway } from './energyEquipment';
import { createThermalTank, type ThermalTankVisuals } from './thermalTankModel';
import { buildingFloorCount, CAMPUS_BUILDINGS, EQUIPMENT_POSITIONS, type CampusBuildingLayout } from './campusLayout';
import { createCampusEnvironment } from './campusEnvironment';
import type { SceneFrame, SceneSettings } from './sceneState';

interface BuildingVisual {
  group: THREE.Group;
  floors: THREE.Group;
  shell: THREE.Object3D[];
  heat: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>;
  lit: THREE.MeshStandardMaterial[];
}

export interface CampusWorld {
  group: THREE.Group;
  objects: Map<string, THREE.Object3D>;
  tank: ThermalTankVisuals;
  update(delta: number, elapsed: number, state: SceneFrame, settings: SceneSettings, selectedId: string): void;
}

export function createCampusWorld(): CampusWorld {
  const group = new THREE.Group(); group.name = 'campus-world';
  const objects = new Map<string, THREE.Object3D>();
  const environment = createCampusEnvironment(); group.add(environment.group);
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const concrete = new THREE.MeshStandardMaterial({ color: '#b5bbb3', roughness: 0.84 });
  const warmWall = new THREE.MeshStandardMaterial({ color: '#c6bcaa', roughness: 0.86 });
  const metal = new THREE.MeshStandardMaterial({ color: '#6e858c', roughness: 0.5, metalness: 0.65 });
  const glass = new THREE.MeshStandardMaterial({ color: '#6093a0', roughness: 0.22, metalness: 0.38 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: '#344d57', roughness: 0.5, metalness: 0.65 });
  const floorMaterial = new THREE.MeshStandardMaterial({ color: '#c3c9c0', roughness: 0.87, side: THREE.DoubleSide });
  const box = (name: string, size: [number, number, number], at: [number, number, number], surface: THREE.Material, parent: THREE.Object3D) => {
    const mesh = new THREE.Mesh(cube, surface); mesh.name = name; mesh.scale.set(...size); mesh.position.set(...at); parent.add(mesh); return mesh;
  };
  const contactMaterial = createContactShadowMaterial(0.34);
  const contactGeometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const buildingVisuals = new Map<string, BuildingVisual>();
  const entranceLights: THREE.PointLight[] = [];
  const facadePalette = ['#d6d0bc', '#ddd4c0', '#cbd0c7', '#d8d2c2', '#d4c9b5', '#d2cec0'];

  CAMPUS_BUILDINGS.forEach((layout, index) => {
    const building = createCampusBuilding(layout);
    building.name = layout.id;
    building.userData = { ...building.userData, connected: Boolean(layout.zoneId), source: layout.zoneId ? 'business-model' : 'demo-unconnected' };
    const lit: THREE.MeshStandardMaterial[] = [];
    const changedMaterials = new Set<THREE.MeshStandardMaterial>();
    building.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const material = object.material as THREE.MeshStandardMaterial;
      if (!material.isMeshStandardMaterial) return;
      if (!changedMaterials.has(material)) {
        material.emissiveIntensity *= 0.2;
        material.roughness = material.metalness > 0.3 ? 0.28 : 1.05;
        changedMaterials.add(material);
      }
      if (object.name === 'opaque-core') { material.color.set(facadePalette[index]); material.metalness = 0.06; object.castShadow = true; object.receiveShadow = true; }
      if (object.name.startsWith('facade-glass')) { material.color.set('#163954'); material.metalness = 0.48; material.roughness = 0.22; }
      if (object.name === 'window-panes-dark') { material.color.set('#426581'); material.roughness = 0.24; material.metalness = 0.42; }
      if (['window-panes-lit', 'entrance-glass'].includes(object.name)) lit.push(material);
      if (object.name === 'corner-pier') material.color.set(facadePalette[index]);
      if (object.name.startsWith('floor-band') && material.metalness < .3) material.color.set('#ddd7c6');
      if (object.name === 'roof-slab') { material.color.set('#7e9093'); object.receiveShadow = true; }
    });
    const contact = new THREE.Mesh(contactGeometry, contactMaterial); contact.name = 'building-contact-shadow';
    contact.position.y = 0.085; contact.scale.set(layout.width + 1, 1, layout.depth + 0.6); building.add(contact);
    box('building-apron', [layout.width + 0.7, 0.1, layout.depth + 0.8], [0, 0.02, 0], concrete, building).receiveShadow = true;
    box('entrance-steps', [2.5, 0.13, 0.4], [0, 0.09, layout.depth / 2 + 0.16], warmWall, building);
    const entranceLight = new THREE.PointLight('#ffd7a0', .5, 7, 2);
    entranceLight.position.set(0, 1.3, layout.depth / 2 + .55);
    entranceLight.name = 'architectural-entrance-light'; building.add(entranceLight); entranceLights.push(entranceLight);
    // Floor geometry is structural only. No per-floor temperature is fabricated.
    const floors = new THREE.Group(); floors.name = 'interior-floors'; floors.visible = false;
    const count = buildingFloorCount(layout.height);
    for (let floor = 0; floor < count; floor += 1) {
      const level = new THREE.Group(); level.name = `structure-level-${floor + 1}`;
      level.position.y = floor * layout.height / count + 0.2; level.userData.baseY = level.position.y;
      box('floor-slab', [layout.width - 0.3, 0.12, layout.depth - 0.3], [0, 0, 0], floorMaterial, level);
      for (const x of [-layout.width / 2 + 0.45, layout.width / 2 - 0.45]) for (const z of [-layout.depth / 2 + 0.45, layout.depth / 2 - 0.45]) box('internal-column', [0.15, layout.height / count, 0.15], [x, layout.height / count / 2, z], concrete, level);
      box('internal-partition', [0.08, layout.height / count * 0.72, layout.depth - 0.8], [0.7, layout.height / count * 0.36, 0], warmWall, level);
      box('service-core', [0.7, layout.height / count, 0.9], [-layout.width / 2 + 0.8, layout.height / count / 2, -layout.depth / 2 + 0.8], metal, level);
      floors.add(level);
    }
    const heatMaterial = new THREE.MeshStandardMaterial({ color: '#4ba6b9', emissive: '#3b92b1', emissiveIntensity: 0.12, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide });
    const heat = new THREE.Mesh(new THREE.BoxGeometry(layout.width + 0.06, layout.height, layout.depth + 0.06), heatMaterial);
    heat.name = 'building-thermal-overlay'; heat.position.y = layout.height / 2; heat.visible = false;
    // Low rooftop service housings sit in the back strip, outside the PV rows.
    if (layout.kind !== 'laboratory') {
      const services = new THREE.Group(); services.name = 'roof-service-strip';
      box('roof-access-housing', [1.15, 0.48, 0.66], [-layout.width * 0.3, layout.height + 0.4, -layout.depth / 2 + 0.65], concrete, services);
      for (const x of [0.5, 1.45]) {
        box('roof-vent-housing', [0.65, 0.25, 0.5], [x, layout.height + 0.28, -layout.depth / 2 + 0.65], metal, services);
        box('roof-vent-grille', [0.53, 0.025, 0.38], [x, layout.height + 0.42, -layout.depth / 2 + 0.65], darkMetal, services);
      }
      building.add(services);
    }
    const shell = building.children.filter((object) => !['ground-plinth', 'building-apron', 'entrance-steps', 'building-contact-shadow', 'architectural-entrance-light'].includes(object.name));
    building.add(floors, heat);
    buildingVisuals.set(layout.id, { group: building, floors, shell, heat, lit });
    group.add(building); objects.set(layout.id, building);
  });

  const pv = new THREE.Group(); pv.name = 'rooftop-photovoltaics'; pv.userData = { id: 'pv', label: '多屋顶光伏阵列', interactive: true };
  const panelMaterial = new THREE.MeshStandardMaterial({ color: '#093f9c', metalness: 0.02, roughness: 0.68, envMapIntensity: .12, emissive: '#174b9a', emissiveIntensity: 0.08 });
  const panelGeometry = new THREE.BoxGeometry(0.83, 0.055, 1.12);
  const matrixDummy = new THREE.Object3D();
  const pvRoofs: THREE.Group[] = [];
  const addRoofPv = (building: CampusBuildingLayout) => {
    const roof = new THREE.Group(); roof.name = `pv-${building.id}`; roof.userData.buildingId = building.id; roof.position.set(building.position[0], building.height + 0.2, building.position[2]);
    const cols = Math.floor((building.width - 0.9) / 0.96);
    const rows = Math.floor((building.depth - 1) / 1.25);
    const panels = new THREE.InstancedMesh(panelGeometry, panelMaterial, cols * rows); panels.name = 'pv-panel-surface'; panels.castShadow = true;
    const supports = new THREE.InstancedMesh(new THREE.BoxGeometry(0.04, 0.24, 0.04), metal, cols * rows * 2);
    const seams = new THREE.InstancedMesh(new THREE.BoxGeometry(0.012, 0.012, 1.08), new THREE.MeshStandardMaterial({color:'#b6c5dc',roughness:.65,metalness:.1}), cols * rows * 3);
    let panelIndex = 0;
    for (let row = 0; row < rows; row += 1) for (let column = 0; column < cols; column += 1) {
      const x = (column - (cols - 1) / 2) * 0.96; const z = -building.depth / 2 + 1.65 + row * 1.25;
      matrixDummy.position.set(x, 0.27, z); matrixDummy.rotation.set(-0.18, 0, 0); matrixDummy.scale.setScalar(1); matrixDummy.updateMatrix(); panels.setMatrixAt(panelIndex, matrixDummy.matrix);
      for (let line = 0; line < 3; line += 1) {
        matrixDummy.position.set(x + (line - 1) * 0.21, 0.308, z); matrixDummy.updateMatrix(); seams.setMatrixAt(panelIndex * 3 + line, matrixDummy.matrix);
      }
      for (let side = 0; side < 2; side += 1) {
        matrixDummy.position.set(x + (side - 0.5) * 0.65, 0.12, z); matrixDummy.rotation.set(0, 0, 0); matrixDummy.updateMatrix(); supports.setMatrixAt(panelIndex * 2 + side, matrixDummy.matrix);
      }
      panelIndex += 1;
    }
    for (const mesh of [panels, supports, seams]) { mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere(); roof.add(mesh); }
    pv.add(roof); pvRoofs.push(roof);
  };
  CAMPUS_BUILDINGS.forEach(addRoofPv); group.add(pv); objects.set('pv', pv);

  const ac = createAcStation(); ac.position.set(...EQUIPMENT_POSITIONS.ac); ac.name = 'ac';
  const tank = createThermalTank(); tank.group.position.set(...EQUIPMENT_POSITIONS.storage); tank.group.name = 'storage';
  const grid = createGridGateway(); grid.position.set(...EQUIPMENT_POSITIONS.grid); grid.name = 'grid';
  for (const [id, object] of [['ac', ac], ['storage', tank.group], ['grid', grid]] as const) {
    group.add(object); objects.set(id, object);
    object.traverse((child) => { if (child instanceof THREE.Mesh && !(child.material as THREE.Material).transparent) { child.castShadow = true; child.receiveShadow = true; } });
    box('equipment-service-pad', [id === 'storage' ? 6 : id === 'ac' ? 6.4 : 5.5, 0.08, 4.5], [0.5, -0.015, 0], concrete, object).receiveShadow = true;
  }
  const fans: THREE.Object3D[] = [];
  ac.traverse(object => { if(object.name === 'ac-top-fan-rotor') fans.push(object); });
  const exchanger = new THREE.Group(); exchanger.name = 'ac-heat-exchanger'; exchanger.visible = false; ac.add(exchanger);
  for (let i = 0; i < 12; i += 1) box('exchanger-fin', [0.07, 1.35, 2], [-1.8 + i * 0.32, 1.1, 0], metal, exchanger);
  const pumpRotor = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.06, 6, 14), metal); pumpRotor.name = 'pump-rotor'; pumpRotor.position.set(2.25, 0.65, 1.1); tank.group.add(pumpRotor);
  box('pump-shaft-marker', [0.05, 0.38, 0.04], [0, 0, 0], concrete, pumpRotor);
  const acTop = ac.getObjectByName('ac-top')!;
  const acHousing = ac.getObjectByName('ac-housing')! as THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>;
  const tankTop = tank.group.children.find((child) => child instanceof THREE.Mesh && child.position.y === 4.48)!;
  const tankHatch = tank.group.getObjectByName('service-hatch')!;
  const valves = tank.group.children.filter((child) => child.name === 'pipe-valve');
  let fanSpeed = 0;
  return {
    group, objects, tank,
    update(delta, _elapsed, state, settings, selectedId) {
      environment.update(delta, state, settings);
      const animate = !settings.paused && !settings.reducedMotion;
      const night = state.hour < 6 || state.hour >= 18;
      for (const [id, visual] of buildingVisuals) {
        const data = state.buildings.find((building) => building.id === id);
        const exposed = selectedId === id && (settings.cutaway || settings.exploded || settings.focusedFloor > 0);
        visual.shell.forEach((object) => { object.visible = !exposed; });
        visual.floors.visible = exposed;
        visual.floors.children.forEach((floor, index) => {
          floor.visible = !exposed || settings.focusedFloor === 0 || index + 1 === settings.focusedFloor;
          floor.position.y = Number(floor.userData.baseY) + (exposed && settings.exploded ? index * 0.65 : 0); });
        visual.heat.visible = settings.buildings && Boolean(data?.connected) && !exposed;
        if (data?.connected) {
          const load = Math.max(0, Math.min(1, data.thermalKw / 250));
          visual.heat.material.color.setHSL(0.55 - load * 0.48, 0.63, 0.55);
          visual.heat.material.emissive.copy(visual.heat.material.color);
          visual.heat.material.opacity = 0.1 + load * 0.18;
        }
        visual.lit.forEach((material) => { material.emissiveIntensity = night ? 0.55 + Math.max(0, Math.min(1, (data?.occupancy ?? 30) / 100)) * 1.6 : 1.05; });
      }
      pvRoofs.forEach((roof) => { roof.visible = !(roof.userData.buildingId === selectedId && (settings.cutaway || settings.exploded || settings.focusedFloor > 0)); });
      entranceLights.forEach(light => { light.intensity = night ? 6 : 2.4; });
      panelMaterial.emissiveIntensity = Math.min(0.3, Math.max(0, state.pvKw) / 2000);
      const targetFanSpeed = state.plantKw > 0 ? Math.min(14, 3 + state.plantKw / 100) : 0;
      if (animate) {
        fanSpeed = targetFanSpeed === 0 ? 0 : THREE.MathUtils.lerp(fanSpeed, targetFanSpeed, Math.min(1, delta * 3));
        fans.forEach((fan) => { fan.rotation.y -= Math.max(0, delta) * fanSpeed; });
        if (state.pumpKw > 0) pumpRotor.rotation.z -= delta * Math.min(10, state.pumpKw);
      }
      const exposeAc = selectedId === 'ac' && (settings.cutaway || settings.exploded || settings.focusedFloor > 0);
      acHousing.visible = !exposeAc;
      exchanger.visible = exposeAc;
      acTop.position.y = Number(acTop.userData.baseY) + (selectedId === 'ac' && settings.exploded ? 1.4 : 0);
      acTop.visible = !exposeAc || settings.exploded;
      const roofDetails = ac.getObjectByName('ac-roof-details');
      if (roofDetails) { roofDetails.visible = acTop.visible; roofDetails.position.y = acTop.position.y - Number(acTop.userData.baseY); }
      const exposeTank = selectedId === 'storage' && (settings.cutaway || settings.exploded || settings.focusedFloor > 0);
      tank.shellMaterial.opacity = exposeTank ? 0.08 : 0.15;
      tank.group.getObjectByName('tank-metal-jacket')!.visible = !exposeTank;
      tankTop.position.y = 4.48 + (selectedId === 'storage' && settings.exploded ? 1.2 : 0);
      tankHatch.position.y = 4.62 + (selectedId === 'storage' && settings.exploded ? 1.2 : 0);
      const valveAngle = state.chargeKw > 0 || state.dischargeKw > 0 ? Math.PI / 2 : 0;
      valves.forEach((valve) => { valve.rotation.y = valveAngle; });
    },
  };
}
