import { describe, expect, it } from 'vitest';
import { buildScenarioData, deriveLiveSnapshot } from '@/mock/energyMock';
import { deriveSceneFrame, advanceFlowPhase, defaultSceneSettings } from './sceneState';
import { CameraMotion } from './cameraRig';

describe('shared campus visual state', () => {
  it('uses the selected hour for electric and thermal flows', () => {
    const data = buildScenarioData('normal', 'cooling');
    for (const hour of [0, 6, 14, 19, 23]) {
      const state = deriveSceneFrame(data.hourly[hour], deriveLiveSnapshot(data, hour));
      expect(state.pvKw).toBe(data.hourly[hour].photovoltaicKw);
      expect(state.gridExportKw).toBe(data.hourly[hour].gridExportKw);
      expect(state.directKw).toBe(data.hourly[hour].plantDirectThermalKwTh);
      expect(state.chargeKw > 0 && state.dischargeKw > 0).toBe(false);
    }
  });
  it('maps by zone ID and excludes unmetered demonstration buildings', () => {
    const data = buildScenarioData('normal', 'cooling');
    const live = deriveLiveSnapshot(data, 14);
    live.airConditioning.zones.reverse();
    const state = deriveSceneFrame(data.hourly[14], live);
    expect(state.buildings.find(b => b.id === 'building-d')?.thermalKw).toBe(live.airConditioning.zones.find(z => z.id === 'z4')?.loadKwTh);
    expect(state.buildings.filter(b => b.connected)).toHaveLength(4);
    expect(state.buildings.filter(b => !b.connected).every(b => b.thermalKw === 0)).toBe(true);
    expect(state.buildings.reduce((s,b) => s+b.thermalKw,0)).toBeCloseTo(live.airConditioning.thermalLoadKwTh);
  });
  it('stops idle flows and clamps invalid time deltas', () => {
    expect(advanceFlowPhase(.25, 1, .2, 0)).toBe(.25);
    expect(advanceFlowPhase(.25, -1, .2, 1)).toBe(.25);
    expect(advanceFlowPhase(.25, 0, .8, 1)).toBe(.25);
  });
  it('keeps manual camera control until explicitly requested', () => {
    const motion = new CameraMotion();
    motion.focus();
    motion.interact();
    expect(motion.mode).toBe('manual');
    expect(motion.shouldMove(false)).toBe(false);
    motion.setTour(true);
    expect(motion.shouldMove(false)).toBe(true);
    expect(motion.shouldMove(true)).toBe(false);
    motion.interact();
    expect(motion.shouldMove(false)).toBe(false);
    expect(defaultSceneSettings.tour).toBe(false);
  });
});

it('preserves upstream zone identities after input reordering',()=>{
  const data=buildScenarioData('normal','cooling');
  const original=deriveLiveSnapshot(data,14);
  data.airConditioning.zones.reverse();
  const reversed=deriveLiveSnapshot(data,14);
  expect(reversed.airConditioning.zones.find(z=>z.id==='z1')?.loadKwTh).toBe(original.airConditioning.zones.find(z=>z.id==='z1')?.loadKwTh);
});
