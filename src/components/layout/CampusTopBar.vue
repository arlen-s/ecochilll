<template>
  <div v-bind="$attrs" class="campus-top">
    <header class="campus-header hud-surface">
      <a class="campus-brand" href="#" @click.prevent="store.setFocus('overview')">
        <svg class="campus-brand__mark" viewBox="0 0 36 40" aria-hidden="true"><path d="M18 2 33 11v18L18 38 3 29V11Z" fill="none" stroke="currentColor"/><path d="m18 2 15 9-15 9V2ZM3 11l15 9L3 29V11Zm15 9 15 9-15 9V20Z" fill="currentColor"/></svg>
        <span><strong>光枢匠调系统</strong><small>校园能源数字孪生</small></span>
      </a>
      <nav class="campus-nav" aria-label="主导航">
        <button class="is-active" type="button" @click="store.setFocus('overview')">园区总览</button>
        <button type="button" @click="emit('analysis')">能源分析</button>
        <button type="button" @click="store.openDetail()">设备管理</button>
      </nav>
      <div class="campus-header__status"><i></i>{{ store.runtimeMeta.dataSource === 'api' ? '接口数据' : '模拟演示' }}<time>实际 {{ timeText }}</time></div>
      <div class="campus-mode" role="group" aria-label="季节模式">
        <button type="button" :aria-pressed="store.operationMode === 'cooling'" :disabled="store.loading" @click="store.setOperationMode('cooling')">制冷季</button>
        <button type="button" :aria-pressed="store.operationMode === 'heating'" :disabled="store.loading" @click="store.setOperationMode('heating')">供热季</button>
      </div>
      <select aria-label="演示场景" :value="store.scenario" :disabled="store.loading" @change="changeScenario">
        <option value="normal">正常运行</option><option value="heatwave">{{ store.operationMode === 'cooling' ? '高温模式' : '寒潮模式' }}</option><option value="cloudy">云遮挡</option><option value="peakPricing">高峰电价</option>
      </select>
    </header>
    <section class="campus-outcomes hud-surface" aria-label="园区运行成效">
      <article v-for="metric in outcomes" :key="metric.label" class="outcome">
        <span>{{ metric.label }}</span><strong>{{ metric.prefix }}{{ metric.value.toFixed(metric.digits) }}<small>{{ metric.unit }}</small></strong>
      </article>
      <button class="outcome outcome--alerts" type="button" @click="alertsVisible = true">
        <span>运行告警 <i :class="{ 'has-alerts': store.activeAlerts.length > 0 }"></i></span><strong>{{ store.activeAlerts.length }}<small>项 <span aria-hidden="true">↗</span></small></strong>
      </button>
    </section>
    <p v-if="store.loadError" class="campus-load-error" role="status">{{ store.loadError }}</p>
  </div>
  <FocusPanelModal :visible="alertsVisible" title="运行告警" eyebrow="SYSTEM ALERTS" description="选择告警查看关联设备及处理建议。" @close="alertsVisible = false">
    <div class="campus-alert-list">
      <p v-if="!store.activeAlerts.length">当前没有运行告警。</p>
      <button v-for="alert in store.activeAlerts" :key="alert.id" type="button" @click="alertsVisible = false; store.focusAlert(alert)"><strong>{{ alert.title }}</strong><p>{{ alert.summary }}</p><span>{{ alert.metric }} · {{ alert.value }} →</span></button>
    </div>
  </FocusPanelModal>
</template>
<script setup lang="ts">
defineOptions({ inheritAttrs: false });
import { computed, ref } from 'vue';
import FocusPanelModal from '@/components/common/FocusPanelModal.vue';
import { useDashboardStore } from '@/store/dashboard';
import type { ScenarioMode } from '@/types/energy';
const store = useDashboardStore();
const emit = defineEmits<{ analysis: [] }>();
const alertsVisible = ref(false);
const timeText = computed(() => new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false }).format(store.currentTime));
const outcomes = computed(() => [
  { label: '今日节费', value: store.liveSnapshot.economics.dailySavingCny, prefix: '¥', unit: '', digits: 0 },
  { label: '今日减碳', value: store.liveSnapshot.coreKpi.carbonReductionKg, prefix: '', unit: 'kg', digits: 0 },
  { label: '峰值削减', value: store.liveSnapshot.coreKpi.peakReductionPct, prefix: '', unit: '%', digits: 1 },
]);
const changeScenario = (event: Event) => { void store.setScenario((event.target as HTMLSelectElement).value as ScenarioMode); };
</script>
<style scoped lang="scss">

.campus-top { display: grid; gap: 14px; pointer-events: none; }.campus-top > * { pointer-events: auto; }
.campus-top .hud-surface { backdrop-filter: none; }
.campus-top .campus-header { display: flex; align-items: center; gap: 24px; min-height: 70px; padding: 10px 28px; border-radius: 0; border-width: 0 0 1px; background: linear-gradient(90deg, #0b1c2bee, #162d40e8); }
.campus-brand { display: flex; align-items: center; gap: 13px; color: inherit; text-decoration: none; white-space: nowrap; }.campus-brand__mark { width: 32px; height: 38px; color: #39d6ea; flex-shrink: 0; }
.campus-brand > span { display: flex; align-items: center; gap: 20px; }.campus-brand strong { font-size: 27px; letter-spacing: .1em; font-weight: 600; }.campus-brand small { font-size: 16px; letter-spacing: .1em; color: #adc6d9; padding-left: 20px; border-left: 1px solid #8ab5cd66; }
.campus-nav { display: flex; gap: 44px; align-self: stretch; margin-left: auto; }.campus-nav button { position: relative; border: 0; padding: 0; background: none; color: #a9bdcc; white-space: nowrap; font-size: 16px; letter-spacing: .08em; }.campus-nav button.is-active { color: #edf3f7; font-weight: 600; }.campus-nav button.is-active::after { content: ''; position: absolute; bottom: -10px; height: 2px; background: #39d6ea; left: 0; right: 0; }
.campus-header__status { margin-left: auto; display: flex; align-items: center; gap: 8px; font-size: 12px; color: #b5c7d3; white-space: nowrap; }.campus-header__status i,.outcome i { width: 7px; height: 7px; border-radius: 50%; background: #27dfae; display: inline-block; }.campus-header__status time { margin-left: 10px; padding-left: 16px; border-left: 1px solid #8ab5cd50; font-variant-numeric: tabular-nums; }
.campus-mode { display: flex; padding: 3px; border: 1px solid #9baab929; border-radius: 5px; }.campus-mode button { border: 0; background: none; padding: 6px 9px; color: #aabfce; white-space: nowrap; font-size: 12px; border-radius: 3px; }.campus-mode button[aria-pressed='true'] { background: #39d6ea18; color: #bceef5; }
select { background: #102538; border: 1px solid #9baab929; color: #edf3f7; padding: 8px; border-radius: 5px; font-size: 12px; }
.campus-outcomes { display: grid; grid-template-columns: repeat(4, 1fr); width: min(760px, calc(100% - 32px)); margin: 0 auto; gap: 0; padding: 14px 0; }
.outcome { text-align: center; padding: 0 20px; min-width: 0; border: 0; border-right: 1px solid #96c5d53b; background: transparent; }.outcome:last-child { border-right: 0; }.outcome > span { display: block; font-size: 13px; letter-spacing: .12em; color: #b4c8d8; }.outcome > strong { display: block; margin-top: 5px; font-size: 28px; line-height: 1.1; font-weight: 600; font-variant-numeric: tabular-nums; }.outcome small { font-size: 15px; color: #c8d6df; margin-left: 6px; font-weight: 400; }.outcome--alerts { color: #edf3f7; }.outcome--alerts i { margin-left: 5px; }.outcome--alerts i.has-alerts { background: #e4ae65; }
.campus-load-error { margin: 0 auto; padding: 7px 12px; color: #f1c397; background: #142333; border-radius: 5px; font-size: 12px; }.campus-alert-list { display: grid; gap: 10px; }.campus-alert-list button { text-align: left; padding: 16px; border: 1px solid #9baab933; border-radius: 8px; background: #142333; color: #edf3f7; }.campus-alert-list p { color: #9baab9; }.campus-alert-list span { color: #39d6ea; }
@media (max-width: 1650px) { .campus-brand small { display: none; }.campus-nav { gap: 32px; }.campus-top .campus-header { gap: 22px; min-height: 64px; padding-inline: 24px; }.campus-brand strong { font-size: 25px; }.campus-outcomes { width: 720px; padding: 13px 0; } }
@media (max-width: 1199px) { .campus-top .campus-header { flex-wrap: wrap; gap: 14px; padding: 12px 16px; }.campus-header__status { margin-left: auto; }.campus-nav { order: 5; flex: 1; min-height: 32px; margin-left: 0; }.campus-mode { margin-left: auto; }.campus-nav button.is-active::after { bottom: -2px; }.campus-outcomes { width: min(720px, 100%); } }
@media (max-width: 600px) { .campus-top { gap: 8px; }.campus-top .campus-header { gap: 10px; padding: 12px; }.campus-brand strong { font-size: 20px; }.campus-brand__mark { width: 24px; height: 29px; }.campus-brand { gap: 8px; }.campus-header__status { font-size: 10px; }.campus-header__status time { display: none; }.campus-mode { margin-left: 0; }.campus-mode button,select { font-size: 11px; }.campus-nav { justify-content: space-between; width: 100%; flex: auto; gap: 16px; }.campus-nav button { font-size: 13px; }.campus-outcomes { padding: 11px 0; }.outcome { padding: 0 5px; }.outcome > strong { font-size: 20px; }.outcome > span { font-size: 10px; letter-spacing: .02em; }.outcome small { font-size: 10px; margin-left: 3px; } }

</style>
