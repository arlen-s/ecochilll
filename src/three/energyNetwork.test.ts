import { describe, expect, it } from 'vitest';
import { buildScenarioData, deriveLiveSnapshot } from '@/mock/energyMock';
import { deriveSceneFrame } from './sceneState';
import { networkRoutes, routePower, routePoints } from './energyNetwork';

describe('campus network topology', () => {
  it('connects each metered building with supply and return without assigning demo loads', () => {
    for (const id of ['building-a','building-b','building-c','building-d']) {
      expect(networkRoutes.some(r => r.target === id && r.id.startsWith('supply-'))).toBe(true);
      expect(networkRoutes.some(r => r.source === id && r.id.startsWith('return-'))).toBe(true);
    }
    expect(networkRoutes.some(r => r.target === 'building-e')).toBe(false);
    expect(networkRoutes.some(r => r.target === 'building-f')).toBe(false);
  });
  it('stops solar pulses at night and reverses the grid path for export', () => {
    const data = buildScenarioData('normal','cooling');
    const state = deriveSceneFrame(data.hourly[0], deriveLiveSnapshot(data,0));
    expect(routePower('pv-bus', state)).toBe(0);
    state.gridImportKw = 0; state.gridExportKw = 42;
    expect(routePower('grid-campus',state)).toBe(-42);
    state.chargeKw = 0; state.dischargeKw = 75;
    expect(routePower('plant-storage',state)).toBe(0);
    expect(routePower('storage-main',state)).toBe(75);
  });
});

it('separates grid exchange from plant consumption on a common bus', () => {
  const data=buildScenarioData('normal','cooling');
  const state=deriveSceneFrame(data.hourly[12],deriveLiveSnapshot(data,12));
  state.gridImportKw=0;state.gridExportKw=20;state.plantKw=55;state.pumpKw=5;
  expect(networkRoutes.find(r=>r.id==='grid-campus')?.target).toBe('bus');
  expect(routePower('bus-plant',state)).toBe(60);
  expect(routePower('return-plant',state)).toBe(state.directKw);
});

it('connects tank supply to the stored layer and return to the opposite layer',()=>{
 for(const mode of ['cooling','heating'] as const){
  const supply=mode==='cooling'?1.05:3.45, returned=mode==='cooling'?3.45:1.05;
  const points=(id:string)=>routePoints(networkRoutes.find(r=>r.id===id)!,mode,false);
  expect(points('plant-storage').slice(-1)[0]?.[1]).toBe(supply);
  expect(points('storage-main')[0][1]).toBe(supply);
  expect(points('main-storage-return').slice(-1)[0]?.[1]).toBe(returned);
  expect(points('storage-plant-return')[0][1]).toBe(returned);
 }
});

it('highlights the active source chain to one building without lighting unrelated branches', async()=>{
  const {selectedRouteIds}=await import('./energyNetwork');
  const data=buildScenarioData('normal','cooling');
  const state=deriveSceneFrame(data.hourly[18],deriveLiveSnapshot(data,18));
  state.directKw=100;state.dischargeKw=50;state.chargeKw=0;
  state.pvKw=0;state.gridImportKw=30;state.gridExportKw=0;
  state.buildings.forEach(b=>{if(b.connected)b.thermalKw=50;});
  const ids=selectedRouteIds('building-a',state);
  for(const id of ['grid-campus','bus-plant','plant-direct','storage-main','main-west','return-west','supply-building-a','return-building-a'])expect(ids.has(id)).toBe(true);
  for(const id of ['pv-bus','plant-storage','main-east','supply-building-b','supply-building-e'])expect(ids.has(id)).toBe(false);
  expect(selectedRouteIds('building-e',state).size).toBe(0);
});

it('does not suggest an exporting grid supplies a selected building', async()=>{
  const {selectedRouteIds}=await import('./energyNetwork');
  const data=buildScenarioData('normal','cooling');
  const state=deriveSceneFrame(data.hourly[12],deriveLiveSnapshot(data,12));
  state.gridImportKw=0;state.gridExportKw=40;state.pvKw=300;state.directKw=50;
  expect(selectedRouteIds('building-a',state).has('grid-campus')).toBe(false);
  expect(selectedRouteIds('grid',state).has('grid-campus')).toBe(true);
  expect(selectedRouteIds('grid',state).has('pv-bus')).toBe(true);
});

it('keeps rounded conduit elbows inside route bounds without spline overshoot', async()=>{
  const THREE = await import('three');
  const { createConduitCurve } = await import('./conduitCurve');
  const curve = createConduitCurve([new THREE.Vector3(0,0,0),new THREE.Vector3(4,0,0),new THREE.Vector3(4,0,5)]);
  expect(curve.getPoint(0).toArray()).toEqual([0,0,0]);
  expect(curve.getPoint(1).toArray()).toEqual([4,0,5]);
  for(const point of curve.getPoints(100)) {
    expect(point.x).toBeGreaterThanOrEqual(0);expect(point.x).toBeLessThanOrEqual(4);
    expect(point.z).toBeGreaterThanOrEqual(0);expect(point.z).toBeLessThanOrEqual(5);
    expect(point.y).toBe(0);
  }
});

it('routes building supply branches around other building footprints', async()=>{
  const { CAMPUS_BUILDINGS }=await import('./campusLayout');
  for(const route of networkRoutes.filter(r=>r.id.startsWith('supply-'))) {
    for(let i=1;i<route.points.length;i++) {
      const start=route.points[i-1], end=route.points[i];
      for(let step=0;step<=30;step++) {
        const x=start[0]+(end[0]-start[0])*step/30, z=start[2]+(end[2]-start[2])*step/30;
        for(const building of CAMPUS_BUILDINGS.filter(b=>b.id!==route.target)) {
          const inside=Math.abs(x-building.position[0])<building.width/2+.1&&Math.abs(z-building.position[2])<building.depth/2+.1;
          expect(inside, `${route.id} crosses ${building.id}`).toBe(false);
        }
      }
    }
  }
});

it('keeps the PV descent outside building walls before joining the ground bus', async()=>{
  const { CAMPUS_BUILDINGS } = await import('./campusLayout');
  const pv = networkRoutes.find(route=>route.id==='pv-bus')!;
  for(let i=1;i<pv.points.length;i++) {
    const start=pv.points[i-1], end=pv.points[i];
    for(let step=0;step<=60;step++) {
      const t=step/60, x=start[0]+(end[0]-start[0])*t, y=start[1]+(end[1]-start[1])*t, z=start[2]+(end[2]-start[2])*t;
      for(const building of CAMPUS_BUILDINGS) {
        const inside=y<building.height&&Math.abs(x-building.position[0])<building.width/2&&Math.abs(z-building.position[2])<building.depth/2;
        expect(inside, `PV descent crosses ${building.id}`).toBe(false);
      }
    }
  }
});

it('terminates plant supply and return routes at the visible machine pipe outlets', async () => {
  const THREE = await import('three');
  const {createAcStation} = await import('./energyEquipment');
  const {EQUIPMENT_POSITIONS} = await import('./campusLayout');
  const plant = createAcStation(); plant.position.set(...EQUIPMENT_POSITIONS.ac); plant.updateMatrixWorld(true);
  for (const [name, ids, first] of [
    ['ac-supply-pipe', ['plant-direct','plant-storage'], true],
    ['ac-return-pipe', ['return-plant','storage-plant-return'], false],
  ] as const) {
    const bounds = new THREE.Box3().setFromObject(plant.getObjectByName(name)!);
    const outlet = bounds.getCenter(new THREE.Vector3()); outlet.x=bounds.max.x;
    for (const id of ids) {
      const points=routePoints(networkRoutes.find(r=>r.id===id)!, 'cooling', false);
      const end=first ? points[0] : points[points.length-1];
      expect(new THREE.Vector3(...end).distanceTo(outlet)).toBeLessThan(.001);
    }
  }
});
