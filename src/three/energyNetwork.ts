import * as THREE from 'three';
import { CAMPUS_BUILDINGS, EQUIPMENT_POSITIONS } from './campusLayout';
import { createConduitCurve } from './conduitCurve';
import { PLANT_OUTLETS } from './plantLayout';
import { createFlowVisual } from './flowVisuals';
import { advanceFlowPhase, type SceneFrame, type SceneSettings } from './sceneState';

type Point = [number, number, number];
export interface NetworkRoute { id: string; kind: 'electric' | 'thermal'; source: string; target: string; points: Point[]; }
const y = .36;
const ac = EQUIPMENT_POSITIONS.ac;
const tank = EQUIPMENT_POSITIONS.storage;
const grid = EQUIPMENT_POSITIONS.grid;
const plantSupply: Point = [ac[0]+PLANT_OUTLETS.supply[0],PLANT_OUTLETS.supply[1],ac[2]+PLANT_OUTLETS.supply[2]];
const plantReturn: Point = [ac[0]+PLANT_OUTLETS.return[0],PLANT_OUTLETS.return[1],ac[2]+PLANT_OUTLETS.return[2]];
const route = (id: string, source: string, target: string, points: Point[], kind: NetworkRoute['kind'] = 'thermal'): NetworkRoute => ({id,source,target,points,kind});
export const networkRoutes: NetworkRoute[] = [
  route('pv-bus','pv','bus',[[0,8,-12],[5.8,8,-12],[5.8,y,-12],[17,y,-12],[17,y,9],[18,y,11]],'electric'),
  route('grid-campus','grid','bus',[[grid[0],y,grid[2]],[19.5,y,11],[18,y,11]],'electric'),
  route('bus-plant','bus','ac',[[18,y,11],[18,y,14],[ac[0]+3,y,14],[ac[0]+2,y,ac[2]]],'electric'),
  route('bus-load','bus','campus',[[18,y,11],[19,y,8],[19,y,3],[17.5,y,0]],'electric'),
  route('plant-direct','ac','main',[plantSupply,[10.5,.7,12.63],[10.5,y,9.5],[2,y,9.5],[2,y,7.5]]),
  route('plant-storage','ac','storage',[plantSupply,[10.5,.7,12.63],[10.5,.7,14.3],[-2,.7,14.3],[-2,.7,12],[tank[0]+2.4,3.45,tank[2]]]),
  route('storage-main','storage','main',[[tank[0]+2.4,1.05,tank[2]],[-3,y,11],[2,y,11],[2,y,7.5]]),
  route('return-plant','main','ac',[[2.3,y,7.9],[2.3,y,10],[10.8,y,10],[10.8,.42,11.37],plantReturn]),
  route('main-storage-return','main','storage',[[2.3,y,7.9],[1,y,10.5],[-3,y,10.5],[tank[0]+2.4,3.45,tank[2]]]),
  route('storage-plant-return','storage','ac',[[tank[0]+2.4,1.05,tank[2]],[-2,y,13.9],[10.8,y,13.9],[10.8,.42,11.37],plantReturn]),
  route('main-west','main','west',[[2,y,7.5],[-5,y,7.5],[-13,y,7.5]]),
  route('main-east','main','east',[[2,y,7.5],[8,y,7.5],[17.5,y,7.5]]),
  route('return-west','west','main',[[-13,y,7.9],[-5,y,7.9],[2.3,y,7.9]]),
  route('return-east','east','main',[[17.5,y,7.9],[8,y,7.9],[2.3,y,7.9]]),
  ...CAMPUS_BUILDINGS.slice(0,4).flatMap(b => {
    const x = b.position[0], z = b.position[2] + b.depth/2+.25;
    const approachX = b.id === 'building-c' ? 17.2 : b.id === 'building-a' ? -6.8 : b.id === 'building-b' ? 2.3 : x;
    return [route(`supply-${b.id}`,'main',b.id,[[approachX,y,7.5],[approachX,y,z+.4],[x,y,z]]),
      route(`return-${b.id}`,b.id,'main',[[x+.3,y,z],[approachX+.3,y,z+.7],[approachX+.3,y,7.9]])];
  }),
];
export function routePoints(route: NetworkRoute, mode: SceneFrame['mode'], underground: boolean): Point[] {
  const points=route.points.map(([x,h,z]):Point=>[x,underground&&route.kind==='thermal'&&z>=6&&z<=9 ? -.5 : h,z]);
  const supply=mode==='cooling'?1.05:3.45, returned=mode==='cooling'?3.45:1.05;
  if(route.id==='plant-storage')points[points.length-1][1]=supply;
  if(route.id==='storage-main')points[0][1]=supply;
  if(route.id==='main-storage-return')points[points.length-1][1]=returned;
  if(route.id==='storage-plant-return')points[0][1]=returned;
  return points;
}
export function routePower(id: string, s: SceneFrame): number {
  if (id === 'pv-bus') return s.pvKw;
  if (id === 'grid-campus') return s.gridImportKw - s.gridExportKw;
  if (id === 'bus-plant') return s.plantKw+s.pumpKw;
  if (id === 'bus-load') return s.baseKw;
  if (id === 'main-storage-return') return s.dischargeKw;
  if (id === 'storage-plant-return') return s.chargeKw;
  if (id === 'return-plant') return s.directKw;
  if (id === 'plant-direct') return s.directKw;
  if (id === 'plant-storage') return s.chargeKw;
  if (id === 'storage-main') return s.dischargeKw;
  const zoneId = id.replace(/^(supply|return)-/, '');
  if (zoneId.startsWith('building-')) return s.buildings.find(b=>b.id === zoneId)?.thermalKw ?? 0;
  const connected = s.buildings.filter(b=>b.connected);
  if (id.endsWith('west')) return connected.filter(b=> ['building-a','building-b'].includes(b.id)).reduce((sum,b)=>sum+b.thermalKw,0);
  if (id.endsWith('east')) return connected.filter(b=> ['building-c','building-d'].includes(b.id)).reduce((sum,b)=>sum+b.thermalKw,0);
  return s.directKw+s.dischargeKw;
}
/** Topology emphasis only: no per-building electric attribution is inferred. */
export function selectedRouteIds(selected:string,state:SceneFrame): Set<string> {
  const ids=new Set<string>();
  const add=(...routes:string[])=>routes.forEach(id=>{if(Math.abs(routePower(id,state))>.01)ids.add(id);});
  const plantSources=()=>{add('pv-bus','bus-plant');if(state.gridImportKw>0)add('grid-campus');};
  if(selected.startsWith('building-')) {
    const building=state.buildings.find(b=>b.id===selected);
    if(!building?.connected||building.thermalKw<=.01)return ids;
    const side=['building-a','building-b'].includes(selected)?'west':'east';
    add(`supply-${selected}`,`return-${selected}`,`main-${side}`,`return-${side}`,
      'plant-direct','return-plant','storage-main','main-storage-return');
    if(state.directKw>0)plantSources();
  } else if(selected==='storage') {
    add('plant-storage','storage-plant-return','storage-main','main-storage-return');
    if(state.chargeKw>0)plantSources();
  } else if(selected==='ac') {
    plantSources();add('plant-direct','return-plant','plant-storage','storage-plant-return');
  } else if(selected==='pv') {
    if(state.pvKw>0){add('pv-bus','bus-plant','bus-load');if(state.gridExportKw>0)add('grid-campus');}
  } else if(selected==='grid') {
    add('grid-campus');
    if(state.gridExportKw>0)add('pv-bus');
    else if(state.gridImportKw>0)add('bus-plant','bus-load');
  }
  return ids;
}

export function createEnergyNetwork() {
  const group = new THREE.Group(); group.name = 'campus-energy-network';
  const dummy = new THREE.Object3D(), tangent = new THREE.Vector3(), up = new THREE.Vector3(0,1,0);
  const routes = networkRoutes.map(def => {
    const color = def.kind === 'electric' ? (def.id === 'pv-bus' ? '#34e2a2' : '#ffae32') : (def.id.startsWith('return') || def.id.endsWith('-return')) ? '#21cddb' : '#168eff';
    const flow = createFlowVisual(def.id, def.points.map(p=>new THREE.Vector3(...p)), color, .1, def.kind);
    const arrows = new THREE.InstancedMesh(flow.particles[0].mesh.geometry, flow.particles[0].mesh.material, 7);
    arrows.frustumCulled = false;
    group.add(flow.pipe, flow.line, flow.glow, arrows);
    return {def,flow,arrows,geometryKey:''};
  });
  return {
    group,
    update(delta: number, state: SceneFrame, settings: SceneSettings, selected: string) {
      group.visible = settings.energy;
      if(!settings.energy)return;
      const emphasized=selectedRouteIds(selected,state);
      for (const entry of routes) {
        const {def,flow,arrows}=entry;
        const geometryKey=`${state.mode}/${settings.underground}`;
        if(def.kind==='thermal' && entry.geometryKey!==geometryKey) {
          entry.geometryKey=geometryKey;
          flow.curve=createConduitCurve(routePoints(def,state.mode,settings.underground).map(p=>new THREE.Vector3(...p)));
          flow.pipe.geometry.dispose();flow.line.geometry.dispose();flow.glow.geometry.dispose();
          const radius = ['plant-storage','storage-plant-return'].includes(def.id) ? .075 : .05;
          flow.pipe.geometry=new THREE.TubeGeometry(flow.curve,72,radius,6,false);
          flow.line.geometry=new THREE.BufferGeometry().setFromPoints(flow.curve.getPoints(72));
          flow.glow.geometry=new THREE.TubeGeometry(flow.curve,72,radius+.005,5,false);
        }
        const power = routePower(def.id,state);
        const active = Math.abs(power) > .01;
        const factor = Math.min(Math.abs(power)/350,1);
        const related = emphasized.has(def.id);
        const subdued = Boolean(selected) && !related;
        const color = def.kind === 'electric' ? (def.id === 'pv-bus' ? '#34e2a2' : '#ffae32')
          : state.mode === 'heating' ? ((def.id.startsWith('return') || def.id.endsWith('-return')) ? '#cf7973' : '#ffb15f')
            : (def.id.startsWith('return') || def.id.endsWith('-return')) ? '#21cddb' : '#168eff';
        flow.line.material.color.set(color); flow.glow.material.color.set(color); arrows.material.color.set(color);
        flow.line.visible = active; flow.glow.visible = active && settings.quality !== 'basic'; arrows.visible = active;
        flow.pipe.material.emissive.set(color); flow.pipe.material.emissiveIntensity = active ? (related ? 2.1 : subdued ? .08 : 1.3) : .01;
        flow.line.material.opacity = related ? 1 : subdued ? .22 : .9;
        flow.glow.material.opacity = related ? .42 : subdued ? .03 : .28;
        flow.phase = advanceFlowPhase(flow.phase, settings.reducedMotion || settings.paused ? 0 : delta, .04 + factor*.06, active ? 1 : 0);
        for (let i=0;i<7;i++) {
          let t = (flow.phase + i/7)%1;
          if (power<0) t=1-t;
          flow.curve.getPointAt(t,dummy.position); flow.curve.getTangentAt(t,tangent);
          if (power<0) tangent.negate();
          dummy.quaternion.setFromUnitVectors(up,tangent.normalize());
          dummy.scale.setScalar(related ? 1.5 : .85+factor*.45); dummy.updateMatrix(); arrows.setMatrixAt(i,dummy.matrix);
        }
        arrows.instanceMatrix.needsUpdate=true;
      }
    },
  };
}
