import type { HourlyPoint, LiveDashboardSnapshot, OperatingMode, ThermalStorageMetrics } from '@/types/energy';

export interface SceneBuilding {
  id: string; label: string; thermalKw: number; temperature: number; occupancy: number; comfort: number; connected: boolean;
}
export interface SceneFrame {
  hour: number; mode: OperatingMode; pvKw: number; gridImportKw: number; gridExportKw: number;
  baseKw: number; plantKw: number; pumpKw: number; directKw: number; chargeKw: number; dischargeKw: number;
  storage: ThermalStorageMetrics; cloud: number; wind: number; temperature: number; buildings: SceneBuilding[];
}
export interface SceneSettings {
  quality: 'basic' | 'balanced' | 'high'; energy: boolean; buildings: boolean; underground: boolean; life: boolean;
  weather: 'auto' | 'rain'; season: 'summer' | 'winter'; reducedMotion: boolean; cutaway: boolean;
  focusedFloor: number; inspectionMode: 'full' | 'window'; inspectionPosition: number;
  exploded: boolean; tour: boolean; paused: boolean; comparison: boolean;
}
export const defaultSceneSettings: SceneSettings = {
  quality: 'balanced', energy: true, buildings: false, underground: false, life: true,
  weather: 'auto', season: 'summer', reducedMotion: false, cutaway: true, exploded: false,
  tour: false, paused: false, comparison: false, focusedFloor: 0, inspectionMode: 'full', inspectionPosition: 50,
};
const safe = (n: number) => Number.isFinite(n) ? Math.max(0, n) : 0;
export const BUILDING_ZONE_IDS: Record<string, string> = {
  'building-a': 'z1', 'building-b': 'z2', 'building-c': 'z3', 'building-d': 'z4',
};
const names = ['教学楼 A', '图书馆', '实验楼', '行政楼', '活动中心', '宿舍楼'];
export function deriveSceneFrame(point: HourlyPoint, live: LiveDashboardSnapshot): SceneFrame {
  return {
    hour: Number.parseInt(point.hour, 10) || 0,
    mode: live.operationMode,
    pvKw: safe(point.photovoltaicKw), gridImportKw: safe(point.gridImportKw), gridExportKw: safe(point.gridExportKw),
    baseKw: safe(point.baseElectricLoadKw), plantKw: safe(point.plantElectricPowerKw), pumpKw: safe(point.pumpElectricPowerKw), directKw: safe(point.plantDirectThermalKwTh),
    chargeKw: live.storage.state === 'charging' ? safe(point.storageChargeKwTh) : 0,
    dischargeKw: live.storage.state === 'discharging' ? safe(point.storageDischargeKwTh) : 0,
    storage: live.storage, cloud: Math.min(1, safe(live.weather.cloudCoverPct) / 100),
    wind: safe(live.weather.windSpeedMs), temperature: live.weather.ambientTempC,
    buildings: names.map((label, i) => {
      const id = `building-${String.fromCharCode(97 + i)}`;
      const zone = live.airConditioning.zones.find(z => z.id === BUILDING_ZONE_IDS[id]);
      return { id, label, thermalKw: safe(zone?.loadKwTh ?? 0), temperature: zone?.indoorTempC ?? 0,
        occupancy: zone?.occupancyPct ?? 0, comfort: zone?.comfortPct ?? 0, connected: Boolean(zone) };
    }),
  };
}
export function advanceFlowPhase(phase: number, delta: number, speed: number, activity: number) {
  return ((Number.isFinite(phase) ? phase : 0) + (activity > 0 ? safe(delta) * safe(speed) * (0.9 + Math.min(safe(activity), 1)) : 0)) % 1;
}
export const daylightAt = (hour: number) => Math.max(0, Math.sin((hour - 6) / 12 * Math.PI));
