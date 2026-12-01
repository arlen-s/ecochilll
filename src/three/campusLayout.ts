export type CampusBuildingKind = 'teaching' | 'library' | 'laboratory' | 'administration' | 'activity' | 'dormitory';
export interface CampusBuildingLayout {
  id: string;
  label: string;
  kind: CampusBuildingKind;
  width: number;
  height: number;
  depth: number;
  position: [number, number, number];
  zoneId?: string;
}

/** Metres in a shared scene coordinate system. Only z1–z4 have business data. */
export const CAMPUS_BUILDINGS: CampusBuildingLayout[] = [
  { id: 'building-a', label: '教学楼 A', kind: 'teaching', width: 10, height: 6.3, depth: 6, position: [-11, 0, -8], zoneId: 'z1' },
  { id: 'building-b', label: '图书馆', kind: 'library', width: 10.5, height: 7.2, depth: 7, position: [0, 0, -12], zoneId: 'z2' },
  { id: 'building-c', label: '实验楼', kind: 'laboratory', width: 9, height: 6, depth: 5.8, position: [12, 0, -8], zoneId: 'z3' },
  { id: 'building-d', label: '行政楼', kind: 'administration', width: 9.2, height: 5.4, depth: 5.2, position: [12, 0, 3], zoneId: 'z4' },
  { id: 'building-e', label: '活动中心 · 演示', kind: 'activity', width: 10, height: 4.8, depth: 5.2, position: [-12, 0, 3] },
  { id: 'building-f', label: '宿舍楼 · 演示', kind: 'dormitory', width: 6.2, height: 8, depth: 5.4, position: [21, 0, -12] },
];

export const EQUIPMENT_POSITIONS: Record<'ac' | 'storage' | 'grid', [number, number, number]> = {
  ac: [7, 0, 12], storage: [-7, 0, 12], grid: [21, 0, 11],
};

/** Shared visual storey count for facade, structural model and floor controls. */
export const buildingFloorCount = (height: number) => Math.max(3, Math.round(height / 1.1));
