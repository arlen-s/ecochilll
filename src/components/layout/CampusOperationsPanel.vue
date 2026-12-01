<template>
  <aside v-bind="$attrs" class="operations-panel" aria-label="园区运行状态">
    <section class="operation-card hud-surface" :class="{ 'operation-card--heating': !isCooling }">
      <header class="hud-heading"><div><small>BUILDING DEMAND</small><h2>建筑{{ isCooling ? '冷' : '热' }}负荷</h2></div><button type="button" class="hud-link" aria-label="查看冷热源详情" @click="store.openDetail('ac')">↗</button></header>
      <div class="operation-reading"><strong>{{ live.airConditioning.thermalLoadKwTh.toFixed(1) }}<small>kWth</small></strong><span>{{ live.airConditioning.runningStatus }}</span></div>
      <div class="load-zones"><div v-for="zone in live.airConditioning.zones" :key="zone.id"><span>{{ zone.name }}</span><div><i :style="{ width: `${zone.loadKwTh / maxZoneLoad * 100}%` }"></i></div><strong>{{ zone.loadKwTh.toFixed(0) }}</strong></div></div>
      <footer class="operation-meta"><span>平均室温 <b>{{ live.airConditioning.indoorAvgTempC.toFixed(1) }}°C</b></span><span>舒适度 <b>{{ live.airConditioning.comfortPct.toFixed(0) }}%</b></span></footer>
    </section>
    <section class="operation-card hud-surface" :class="{ 'operation-card--heating': !isCooling }">
      <header class="hud-heading"><div><small>THERMAL STORAGE</small><h2>{{ isCooling ? '水蓄冷' : '水蓄热' }}</h2></div><button type="button" class="hud-link" aria-label="查看水蓄能详情" @click="store.openDetail('storage')">↗</button></header>
      <div class="storage-row"><div class="storage-gauge" role="meter" aria-label="蓄能率" :aria-valuenow="live.storage.storageLevelPct" aria-valuemin="0" aria-valuemax="100" :style="{ '--storage-level': `${live.storage.storageLevelPct}%` }"><strong>{{ live.storage.storageLevelPct.toFixed(1) }}<small>%</small></strong><span>蓄能率</span><i aria-hidden="true"></i></div><div class="storage-data"><span>{{ storageState }}</span><strong>{{ storagePower.toFixed(1) }} <small>kWth</small></strong><small>可用{{ isCooling ? '冷量' : '热量' }} {{ live.storage.storedEnergyKwhTh.toFixed(0) }} kWhth</small></div></div>
      <footer class="operation-meta"><span>供水 <b>{{ live.storage.supplyTempC.toFixed(1) }}°C</b></span><span>回水 <b>{{ live.storage.returnTempC.toFixed(1) }}°C</b></span><span>可用 <b>{{ live.storage.availableHours.toFixed(1) }}h</b></span></footer>
    </section>
    <section class="operation-card operation-card--ai hud-surface">
      <header class="hud-heading"><div><small>AI DISPATCH</small><h2>当前调度建议</h2></div><span class="hud-live">{{ ai.status }}</span></header>
      <p class="dispatch-summary">{{ ai.recommendation }}</p>
      <footer class="ai-footer"><span>策略置信度 <b>{{ ai.confidencePct }}%</b></span><button type="button" class="hud-link" @click="rulesVisible = true">查看依据 ↗</button></footer>
    </section>
  </aside>
  <FocusPanelModal :visible="rulesVisible" title="AI 调度依据" eyebrow="DISPATCH EXPLANATION" :description="ai.summary" @close="rulesVisible = false">
    <div class="strategy-outcomes"><span>预期收益 <strong>¥{{ ai.expectedBenefitCny }}</strong></span><span>预期减碳 <strong>{{ ai.expectedCarbonKg }} kg</strong></span></div>
    <p class="strategy-recommendation">{{ ai.recommendation }}</p>
    <div class="strategy-rules"><article v-for="rule in ai.strategyRules" :key="rule.id"><header><h4>{{ rule.title }}</h4><span>{{ rule.score }} 分</span></header><p>{{ rule.description }}</p><footer>峰值优化 {{ rule.expectedSavingPct.toFixed(1) }}% · 预期收益 ¥{{ rule.expectedBenefitCny }}</footer></article></div>
  </FocusPanelModal>
</template>
<script setup lang="ts">
defineOptions({ inheritAttrs: false });
import { computed, ref } from 'vue';
import FocusPanelModal from '@/components/common/FocusPanelModal.vue';
import { useDashboardStore } from '@/store/dashboard';
const store = useDashboardStore();
const live = computed(() => store.liveSnapshot);
const ai = computed(() => store.scenarioData.ai);
const isCooling = computed(() => store.operationMode === 'cooling');
const rulesVisible = ref(false);
const maxZoneLoad = computed(() => Math.max(1, ...live.value.airConditioning.zones.map(zone => zone.loadKwTh)));
const storageState = computed(() => live.value.storage.state === 'charging' ? (isCooling.value ? '正在蓄冷' : '正在蓄热') : live.value.storage.state === 'discharging' ? (isCooling.value ? '正在放冷' : '正在放热') : '待机保温');
const storagePower = computed(() => live.value.storage.state === 'charging' ? live.value.storage.chargePowerKwTh : live.value.storage.dischargePowerKwTh);
</script>
<style scoped lang="scss">
.operations-panel { display: grid; align-content: start; gap: 12px; }
.operation-card { padding: 18px 20px; --thermal-color: #17d6e5; --thermal-start: #118fdd; }.operation-card--heating { --thermal-color: #f2ae6b; --thermal-start: #ce743f; }
.operation-card :deep(.hud-heading) { padding-bottom: 12px; border-bottom: 1px solid #92b6cb30; }.operation-card :deep(.hud-heading small) { display: none; }.operation-card :deep(.hud-heading h2) { margin: 0; font-size: 21px; font-weight: 600; }
.operation-reading { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; margin: 13px 0 15px; }.operation-reading strong { font-size: 36px; font-weight: 600; line-height: 1; font-variant-numeric: tabular-nums; }.operation-reading small { margin-left: 5px; font-size: 15px; font-weight: 400; color: #d3e0e9; }.operation-reading > span { font-size: 10px; color: #9baab9; }
.load-zones { display: grid; gap: 10px; }.load-zones > div { display: grid; grid-template-columns: 54px 1fr 23px; gap: 6px; align-items: center; font-size: 12px; }.load-zones span { color: #b8cbd9; white-space: nowrap; }.load-zones strong { color: #a6bece; font-size: 11px; font-weight: 400; text-align: right; }.load-zones > div > div { height: 9px; background: #9baab91a; border: 1px solid #78a9c029; border-radius: 4px; overflow: hidden; }.load-zones i { height: 100%; display: block; background: linear-gradient(90deg, var(--thermal-start), var(--thermal-color)); border-radius: 3px; transition: width .3s; }
.operation-meta { display: flex; justify-content: space-between; gap: 6px; padding-top: 12px; margin-top: 13px; border-top: 1px solid #9baab91c; font-size: 11px; color: #9baab9; }.operation-meta b { color: #edf3f7; font-weight: 500; margin-left: 3px; }
.storage-row { display: grid; gap: 12px; margin-top: 14px; }.storage-gauge { display: block; font-variant-numeric: tabular-nums; }.storage-gauge strong { font-size: 32px; line-height: 1; font-weight: 600; }.storage-gauge strong small { font-size: 20px; margin-left: 3px; }.storage-gauge > span { font-size: 11px; color: #9baab9; margin-left: 12px; }.storage-gauge i { display: block; height: 10px; margin-top: 11px; border: 1px solid #78a9c02e; border-radius: 4px; background: linear-gradient(90deg, var(--thermal-color) var(--storage-level), #9baab922 var(--storage-level)); }
.storage-data { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 10px; }.storage-data > span { font-size: 13px; color: var(--thermal-color); }.storage-data > strong { font-size: 16px; font-weight: 500; }.storage-data small { font-size: 10px; color: #9baab9; font-weight: 400; }.storage-data > small { flex-basis: 100%; }
.operation-card--ai .dispatch-summary { color: #d3e0e9; font-size: 15px; line-height: 1.7; margin: 13px 0; }.ai-footer { display: flex; justify-content: space-between; align-items: center; gap: 6px; font-size: 10px; color: #9baab9; }.ai-footer b { color: #c7d7e1; font-weight: 400; }.ai-footer .hud-link { font-size: 13px; color: #39d6ea; }
.strategy-outcomes { display: flex; gap: 30px; color: #9baab9; }.strategy-outcomes strong { display: block; margin-top: 8px; font-size: 24px; color: #edf3f7; }.strategy-recommendation { color: #c5e4e9; line-height: 1.7; }.strategy-rules { display: grid; gap: 12px; }.strategy-rules article { border: 1px solid #9baab933; border-radius: 8px; padding: 16px; background: #142333; }.strategy-rules header { display: flex; justify-content: space-between; }.strategy-rules h4 { margin: 0; }.strategy-rules p { color: #9baab9; line-height: 1.6; }.strategy-rules footer { font-size: 12px; color: #9dc5cc; }
@media (min-width: 1200px) and (max-height: 950px) {
  .operations-panel { gap: 10px; }
  .operation-card { padding: 14px 18px; }
  .operation-card :deep(.hud-heading) { padding-bottom: 8px; gap: 6px; }
  .operation-card :deep(.hud-heading h2) { font-size: 19px; white-space: nowrap; }
  .operation-card :deep(.hud-live) { font-size: 10px; white-space: nowrap; }
  .operation-reading { margin: 10px 0; }.operation-reading strong { font-size: 34px; }
  .load-zones { gap: 8px; }
  .operation-meta { margin-top: 10px; padding-top: 8px; font-size: 10px; }
  .storage-row { margin-top: 10px; gap: 8px; }.storage-gauge strong { font-size: 30px; }.storage-gauge i { margin-top: 9px; }
  .storage-data { gap: 5px 9px; }
  .operation-card--ai .dispatch-summary { font-size: 13px; line-height: 1.6; margin-block: 11px; }
  .ai-footer .hud-link { font-size: 12px; white-space: nowrap; }
}
@media (min-width: 1200px) and (max-height: 800px) { .operations-panel { gap: 8px; }.operation-card { padding: 12px 16px; }.operation-card :deep(.hud-heading) { padding-bottom: 8px; }.operation-card :deep(.hud-heading h2) { font-size: 18px; }.operation-reading strong { font-size: 30px; }.load-zones { gap: 6px; }.operation-meta { margin-top: 8px; padding-top: 8px; font-size: 10px; }.storage-gauge strong { font-size: 28px; }.storage-row { margin-top: 10px; }.operation-card--ai .dispatch-summary { font-size: 13px; margin-block: 9px; } }
</style>
