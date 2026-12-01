import { describe, expect, it } from 'vitest';
import bottomPanelSource from '@/components/panels/BottomPanel.vue?raw';
import dashboardSource from '@/views/DashboardView.vue?raw';
import aiPanelSource from '@/components/panels/AiDecisionPanel.vue?raw';
import energyTwinSource from '@/components/three/EnergyTwinScene.vue?raw';
import storagePanelSource from '@/components/panels/ThermalStoragePanel.vue?raw';

describe('one-screen dashboard presentation', () => {
  it('groups analysis into three entries while retaining all six drawer tabs', () => {
    const dock = bottomPanelSource.match(/<nav class="analysis-dock"[\s\S]*?<\/nav>/)?.[0];
    expect(dock).toBeDefined();
    expect(dock?.match(/<button\b/g)).toHaveLength(3);
    for (const [panel, label] of [['power', '趋势分析'], ['revenue', '节费与减碳分析'], ['timeline', 'AI 决策时间轴']]) {
      expect(dock).toContain(`activePanel = '${panel}'`);
      expect(dock).toContain(label);
    }
    for (const panel of ['power', 'thermalLoad', 'thermalStorage', 'saving', 'revenue', 'timeline']) {
      expect(bottomPanelSource).toContain(`id: '${panel}'`);
    }
  });

  it('uses a full viewport scene on desktop and keeps the scene visible on smaller screens', () => {
    expect(dashboardSource).toMatch(/@media \(min-width: 1200px\) and \(min-height: 700px\)/);
    expect(dashboardSource).toMatch(/height:\s*100dvh/);
    expect(dashboardSource).toContain('dashboard-shell__scene');
  });

  it('keeps full AI strategy rules available in a modal', () => {
    expect(aiPanelSource).toContain('查看策略规则');
    expect(aiPanelSource).toContain('<FocusPanelModal');
    expect(aiPanelSource).toContain('ai.strategyRules');
  });

  it('resizes the Three.js renderer when its container changes height', () => {
    expect(energyTwinSource).toContain('ResizeObserver');
    expect(energyTwinSource).toContain('observe(sceneRoot.value)');
  });

  it('keeps secondary storage metrics in the detail view when the one-screen card is compact', () => {
    expect(storagePanelSource).toContain("store.openDetail('storage')");
    expect(storagePanelSource).toMatch(/\.storage-metric:nth-last-child\(-n \+ 4\)\s*\{\s*display:\s*none/);
  });
});
