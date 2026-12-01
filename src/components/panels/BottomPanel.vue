<template>
  <section v-bind="$attrs" class="replay-dock hud-surface" aria-label="园区时间回放与分析">
    <div class="replay-controls">
      <button class="replay-toggle" type="button" :aria-label="store.replayPaused ? '播放时间回放' : '暂停时间回放'" @click="store.toggleReplay()"><span aria-hidden="true">{{ store.replayPaused ? '▶' : 'Ⅱ' }}</span></button>
      <div class="replay-time"><strong>{{ store.liveSnapshot.hourLabel }}</strong><span>{{ store.replayPaused ? '回放已暂停' : '时间回放中' }}</span></div>
      <div class="replay-track"><label class="sr-only" for="campus-replay-hour">选择回放小时</label><input id="campus-replay-hour" type="range" min="0" max="23" step="1" :value="store.liveHourIndex" :aria-valuetext="store.liveSnapshot.hourLabel" @input="updateReplayHour" /><output class="replay-current" aria-hidden="true" :style="{ left: `clamp(22px, ${store.liveHourIndex / 23 * 100}%, calc(100% - 22px))` }">{{ store.liveSnapshot.hourLabel }}</output><div class="replay-ticks" aria-hidden="true"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>23:00</span></div></div>
      <span class="replay-caption">24H <span>园区调度</span></span>
    </div>
    <nav class="analysis-dock" aria-label="分析模块快捷入口">
      <button type="button" aria-label="趋势分析" @click="activePanel = 'power'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4v16h18M7 16v-5m5 5V7m5 9v-8" /></svg>趋势分析</button>
      <button type="button" aria-label="节费与减碳分析" @click="activePanel = 'revenue'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 3a9 9 0 1 0 10 10H11V3Zm4 0v6h6a9 9 0 0 0-6-6Z" /></svg>节费分析</button>
      <button type="button" aria-label="AI 决策时间轴" @click="activePanel = 'timeline'"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6m-6 4h6m-6 4h4" /></svg>AI 记录</button>
    </nav>
  </section>

  <AnalysisDrawer
    :visible="activePanel !== null" :active-tab="activePanel" :tabs="analysisTabs"
    :title="analysisContent.title" :eyebrow="analysisContent.eyebrow" :description="analysisContent.description"
    @close="activePanel = null" @select="selectAnalysis"
  >
    <AiTimelinePanel v-if="activePanel === 'timeline'" @navigate="activePanel = null" />
    <div v-else class="focus-chart"><component :is="activeChart" /></div>
  </AnalysisDrawer>
</template>

<script setup lang="ts">
defineOptions({ inheritAttrs: false });
import { computed, ref, watch } from 'vue';
import PowerTrendChart from '@/components/charts/PowerTrendChart.vue';
import RevenueTrendChart from '@/components/charts/RevenueTrendChart.vue';
import SavingsCarbonChart from '@/components/charts/SavingsCarbonChart.vue';
import ThermalLoadChart from '@/components/charts/ThermalLoadChart.vue';
import ThermalStorageChart from '@/components/charts/ThermalStorageChart.vue';
import AnalysisDrawer from '@/components/common/AnalysisDrawer.vue';
import AiTimelinePanel from '@/components/panels/AiTimelinePanel.vue';
import { useDashboardStore } from '@/store/dashboard';

type AnalysisPanel = 'power' | 'thermalLoad' | 'thermalStorage' | 'saving' | 'revenue' | 'timeline';

const emit = defineEmits<{ 'drawer-change': [open: boolean] }>();
const store = useDashboardStore();
const activePanel = ref<AnalysisPanel | null>(null);
const isCooling = computed(() => store.operationMode === 'cooling');
const thermalLoadTitle = computed(() => isCooling.value ? '制冷负荷与供冷构成' : '供热负荷与供热构成');
const thermalStorageTitle = computed(() => isCooling.value ? '水蓄冷充放趋势' : '水蓄热充放趋势');
const thermalLoadDescription = computed(() => isCooling.value
  ? '制冷负荷、机组直供冷量与水罐放冷量统一使用热功率 kWth。'
  : '供热负荷、机组直供热量与水罐放热量统一使用热功率 kWth。');
const thermalStorageDescription = computed(() => isCooling.value
  ? '充冷与放冷功率使用 kWth，蓄冷储能率使用独立百分比轴。'
  : '充热与放热功率使用 kWth，蓄热储能率使用独立百分比轴。');

const analysisTabs: { id: AnalysisPanel; label: string }[] = [
  { id: 'power', label: '电功率' }, { id: 'thermalLoad', label: '热负荷' },
  { id: 'thermalStorage', label: '水蓄能' }, { id: 'saving', label: '碳与峰值' },
  { id: 'revenue', label: '移峰节费' }, { id: 'timeline', label: 'AI 时间轴' },
];
const analysisContent = computed(() => ({
  power: { title: '24 小时电功率趋势', eyebrow: 'ELECTRIC POWER / kW', description: '光伏、园区总电负荷、冷热源机组电功率与电网购电均按电功率 kW 展示。' },
  thermalLoad: { title: thermalLoadTitle.value, eyebrow: 'THERMAL LOAD / kWth', description: thermalLoadDescription.value },
  thermalStorage: { title: thermalStorageTitle.value, eyebrow: 'THERMAL STORAGE / kWth & %', description: thermalStorageDescription.value },
  saving: { title: '碳减排与峰值削减', eyebrow: 'CARBON / kg & PEAK / %', description: '碳减排量使用 kg 轴，峰值削减率使用百分比轴，便于区分环境与削峰成效。' },
  revenue: { title: '峰谷电价与移峰节费', eyebrow: 'PRICE & COST SHIFTING', description: '移峰节费保留正负金额，电价使用独立坐标轴，负值代表该时段相对基线增加成本。' },
  timeline: { title: 'AI 决策记录时间轴', eyebrow: 'AI HISTORY / 模拟演示', description: '按时间查看系统已执行的水蓄能调度决策及对应收益说明。回放按整点采样，记录定位至所属小时与设备。' },
})[activePanel.value ?? 'power']);
const activeChart = computed(() => ({ power: PowerTrendChart, thermalLoad: ThermalLoadChart, thermalStorage: ThermalStorageChart, saving: SavingsCarbonChart, revenue: RevenueTrendChart, timeline: null })[activePanel.value ?? 'power']);
const selectAnalysis = (id: string) => { if (analysisTabs.some(tab => tab.id === id)) activePanel.value = id as AnalysisPanel; };
watch(() => activePanel.value !== null, open => emit('drawer-change', open));
const updateReplayHour = (event: Event) => store.setReplayHour(Number((event.target as HTMLInputElement).value));
defineExpose({ openAnalysis: () => { activePanel.value = 'power'; }, closeAnalysis: () => { activePanel.value = null; } });
</script>
<style scoped lang="scss">

.replay-dock { padding: 14px 18px; }
.replay-controls { display: flex; align-items: center; gap: 16px; }
.replay-toggle { width: 42px; height: 42px; flex-shrink: 0; border-radius: 50%; border: 1px solid #39d6ea; background: #39d6ea0c; color: #8ae7ef; font-size: 17px; }
.replay-time { min-width: 78px; }.replay-time strong { display: block; font-size: 20px; font-weight: 500; font-variant-numeric: tabular-nums; }.replay-time > span { display: block; color: #afc1ce; margin-top: 3px; font-size: 11px; }
.replay-track { position: relative; flex: 1; min-width: 0; padding-top: 12px; }.replay-track input { appearance: none; display: block; width: 100%; height: 2px; margin: 0; background: #5a92ab; cursor: pointer; }.replay-track input::-webkit-slider-thumb { appearance: none; width: 13px; height: 13px; border: 2px solid #d4fbff; border-radius: 50%; background: #00c7e5; box-shadow: 0 0 12px #00dcff; }.replay-track::before { content: ""; position: absolute; left: 0; right: 0; top: 12px; height: 9px; pointer-events: none; background: repeating-linear-gradient(90deg,#6eaac2 0 1px,transparent 1px calc(100% / 46)); }.replay-current { position: absolute; top: 25px; transform: translateX(-50%); color: #e5fcff; background: #087e9b; border: 1px solid #26dcf0; box-shadow: 0 0 12px #07b7dd44; font-size: 11px; padding: 2px 7px; border-radius: 3px; z-index: 1; }.replay-ticks { display: flex; justify-content: space-between; margin-top: 11px; color: #a8bccb; font-size: 11px; font-variant-numeric: tabular-nums; }.replay-caption { display: none; }
.analysis-dock { display: flex; align-items: center; justify-content: space-around; gap: 18px; border-top: 1px solid #9baab922; margin-top: 13px; padding-top: 10px; }.analysis-dock button { display: flex; align-items: center; justify-content: center; gap: 9px; border: 0; background: transparent; padding: 6px 0; color: #edf3f7; font-size: 14px; white-space: nowrap; }.analysis-dock button:hover { color: #39d6ea; }.analysis-dock svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.focus-chart { height: 100%; min-height: 0; min-width: 0; width: 100%; overflow: hidden; }.focus-chart :deep(.chart) { min-height: 0; height: 100%; }
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
@media (min-width: 1200px) and (min-height: 700px) {
  .replay-dock.hud-surface { display: flex; align-items: center; gap: 32px; padding: 12px 32px; min-height: 76px; border-radius: 0; border-width: 1px 0 0; background: linear-gradient(180deg, #0b1c2bea, #07131ff5); }
  .replay-controls { flex: 1; min-width: 0; gap: 20px; }.replay-time { min-width: 84px; }
  .analysis-dock { gap: 0; margin: 0; padding: 0; border: 0; }.analysis-dock button { padding: 0 24px; min-height: 26px; border-left: 1px solid #9bc9dd38; font-size: 15px; }.analysis-dock button:last-child { padding-right: 0; }
}
@media (max-width: 600px) { .replay-current { display: none; }.replay-dock { padding: 12px; }.replay-controls { gap: 10px; }.replay-time { min-width: 60px; }.replay-time strong { font-size: 18px; }.replay-time > span { font-size: 10px; }.replay-toggle { width: 34px; height: 34px; }.replay-ticks { font-size: 9px; }.analysis-dock { gap: 8px; }.analysis-dock button { font-size: 12px; gap: 6px; }.analysis-dock svg { width: 18px; height: 18px; } }

</style>
