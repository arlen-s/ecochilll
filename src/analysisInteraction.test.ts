import { describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { buildScenarioData } from '@/mock/energyMock';
import { useDashboardStore } from '@/store/dashboard';
import bottomSource from '@/components/panels/BottomPanel.vue?raw';
import timelineSource from '@/components/panels/AiTimelinePanel.vue?raw';
import dashboardSource from '@/views/DashboardView.vue?raw';

// These checks enforce boundaries that visual tests cannot reliably detect.
describe('campus analysis integration', () => {
  it('uses one nonmodal analysis drawer and reports its occlusion to the shell', () => {
    expect(bottomSource.match(/<AnalysisDrawer\b/g)).toHaveLength(1);
    expect(bottomSource).not.toContain('<FocusPanelModal');
    expect(bottomSource).toContain("'drawer-change'");
    expect(dashboardSource).toContain('@drawer-change=');
    expect(bottomSource).toContain('@navigate="activePanel = null"');
  });
  it('links decisions through explicit replay and equipment metadata in every scenario and season', () => {
    setActivePinia(createPinia());
    const store = useDashboardStore();
    for (const mode of ['cooling', 'heating'] as const) {
      for (const scenario of ['normal', 'heatwave', 'cloudy', 'peakPricing'] as const) {
        const data = buildScenarioData(scenario, mode);
        for (const event of data.ai.timeline) {
          expect(Number.isInteger(event.hourIndex)).toBe(true);
          expect(event.hourIndex).toBeGreaterThanOrEqual(0);
          expect(event.hourIndex).toBeLessThan(24);
          expect(data.nodes.some(node => node.id === event.nodeId)).toBe(true);
          store.setReplayHour(event.hourIndex);
          store.selectNode(event.nodeId);
          expect(store.liveHourIndex).toBe(event.hourIndex);
          expect(store.selectedNodeId).toBe(event.nodeId);
          expect(store.replayPaused).toBe(true);
          expect(store.detailVisible).toBe(false);
        }
      }
    }
    expect(timelineSource).toContain('store.setReplayHour(item.hourIndex)');
    expect(timelineSource).toContain('store.selectNode(item.nodeId)');
    expect(timelineSource).toContain("emit('navigate')");
  });
  it('offers independent desktop collapse and a single switchable compact panel', () => {
    expect(dashboardSource).toContain('aria-controls="campus-supply"');
    expect(dashboardSource).toContain('aria-controls="campus-operations"');
    expect(dashboardSource).toContain('compactPanel');
    expect(dashboardSource).toContain('fullscreenchange');
    expect(dashboardSource).toContain('fullscreenerror');
    expect(dashboardSource).toContain('requestFullscreen');
    expect(dashboardSource).toContain('exitFullscreen');
  });
});

it('refocuses repeated explicit AI record navigation but not automatic replay or invalid nodes', () => {
  setActivePinia(createPinia());
  const store = useDashboardStore();
  const record = store.scenarioData.ai.timeline[0];
  expect(store.sceneFocusRequest).toBe(0);
  for (let request = 1; request <= 2; request += 1) {
    store.setReplayHour(record.hourIndex);
    store.selectNode(record.nodeId);
    expect(store.sceneFocusRequest).toBe(request);
    expect(store.selectedNodeId).toBe(record.nodeId);
    expect(store.liveHourIndex).toBe(record.hourIndex);
  }
  store.setReplayHour(22);
  expect(store.sceneFocusRequest).toBe(2);
  store.selectNode('building-f');
  expect(store.sceneFocusRequest).toBe(2);
});

it('lifts the drawer parent stacking context above sidebars only while analysis is open', () => {
  expect(dashboardSource).toMatch(/\.dashboard-shell--analysis\s+\.dashboard-shell__bottom\s*\{[^}]*z-index:\s*40/);
});

it('constrains the compact grid track so content cannot widen the viewport', () => {
  expect(dashboardSource).toMatch(/\.dashboard-shell\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
});

it('keeps the teleported assistant dock from covering an open analysis chart', () => {
  expect(dashboardSource).toContain('<DashboardCommandBar v-if="!analysisOpen"');
});
