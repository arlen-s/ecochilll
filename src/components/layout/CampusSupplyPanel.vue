<template>
  <aside class="supply-panel hud-surface" aria-label="能源供给">
    <header class="hud-heading"><div><small>ENERGY SUPPLY</small><h2>能源供给</h2></div><span class="hud-live">{{ live.hourLabel }}</span></header>
    <button type="button" class="supply-reading" @click="store.openDetail('pv')"><span><i class="pv-dot"></i>光伏发电 <span aria-hidden="true">↗</span></span><strong>{{ live.photovoltaic.powerKw.toFixed(1) }}<small>kW</small></strong></button>
    <button type="button" class="supply-reading supply-reading--grid" @click="store.openDetail('grid')"><span><i class="grid-dot"></i>电网购电 <span aria-hidden="true">↗</span></span><strong>{{ live.gridImportKw.toFixed(1) }}<small>kW</small></strong></button>
    <div class="supply-ratio"><div><span>当前电力来源</span><strong>光伏 {{ pvRatio.toFixed(0) }}%</strong></div><div class="supply-ratio__track"><span :style="{ width: `${pvRatio}%` }"></span></div><footer><span><i class="pv-dot"></i>光伏</span><span><i class="grid-dot"></i>电网</span></footer></div>
    <div class="supply-trend"><h3>日内光伏功率 <span>kW · 24H</span></h3><div><GenerationTrendChart compact /></div></div>
    <footer class="supply-weather"><span>{{ live.weather.weatherText }}<strong>{{ live.weather.ambientTempC.toFixed(1) }}<small>°C</small></strong></span><dl><div><dt>辐照</dt><dd>{{ live.weather.irradianceWm2 }} W/m²</dd></div><div><dt>湿度</dt><dd>{{ live.weather.humidityPct.toFixed(0) }}%</dd></div></dl></footer>
  </aside>
</template>
<script setup lang="ts">
import { computed } from 'vue';
import GenerationTrendChart from '@/components/charts/GenerationTrendChart.vue';
import { useDashboardStore } from '@/store/dashboard';
const store = useDashboardStore();
const live = computed(() => store.liveSnapshot);
const pvRatio = computed(() => {
  const total = live.value.photovoltaic.powerKw + live.value.gridImportKw;
  return total > 0 ? Math.min(100, Math.max(0, live.value.photovoltaic.powerKw / total * 100)) : 0;
});
</script>
<style scoped lang="scss">

.supply-panel { padding: 20px; }.supply-panel :deep(.hud-heading) { padding-bottom: 14px; border-bottom: 1px solid #92b6cb30; }.supply-panel :deep(.hud-heading small) { display: none; }.supply-panel :deep(.hud-heading h2) { margin: 0; font-size: 21px; font-weight: 600; }
.supply-reading { display: block; width: 100%; text-align: left; border: 0; background: none; padding: 10px 0 0; color: #edf3f7; }.supply-reading > span { display: flex; align-items: center; gap: 9px; font-size: 14px; color: #d3e0e9; }.supply-reading > span > span { margin-left: auto; color: #7fa8bc; }.supply-reading strong { display: block; margin: 5px 0 0; font-size: 32px; line-height: 1.1; font-weight: 600; font-variant-numeric: tabular-nums; }.supply-reading small { font-size: 16px; font-weight: 400; margin-left: 6px; color: #d3e0e9; }
.pv-dot,.grid-dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: #27dfae; }.grid-dot { background: #efc857; }
.supply-ratio { padding: 14px 0 12px; border-bottom: 1px solid #92b6cb25; }.supply-ratio > div:first-child { display: flex; justify-content: space-between; font-size: 11px; color: #9baab9; }.supply-ratio strong { color: #b8d5d8; font-weight: 400; }.supply-ratio__track { height: 9px; margin-top: 8px; background: #efc857; border-radius: 3px; overflow: hidden; }.supply-ratio__track > span { display: block; height: 100%; background: #27dfae; transition: width .3s; }.supply-ratio footer { display: flex; justify-content: space-between; color: #b1c5d3; font-size: 11px; margin-top: 7px; }.supply-ratio footer i { width: 6px; height: 6px; margin-right: 5px; }
.supply-trend { padding-top: 13px; }.supply-trend h3 { font-size: 12px; font-weight: 400; margin: 0; color: #b1c5d3; }.supply-trend h3 span { float: right; font-size: 10px; }.supply-trend > div { height: 64px; margin: 4px -12px 0; }.supply-trend :deep(.chart) { min-height: 0; }
.supply-weather { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding-top: 12px; border-top: 1px solid #92b6cb25; }.supply-weather > span { font-size: 12px; color: #b1c5d3; }.supply-weather strong { display: block; margin-top: 4px; color: #edf3f7; font-size: 23px; font-weight: 500; }.supply-weather small { font-size: 13px; margin-left: 4px; }.supply-weather dl { margin: 0; display: grid; gap: 9px; font-size: 10px; }.supply-weather dl > div { display: flex; justify-content: space-between; gap: 9px; }.supply-weather dt { color: #9baab9; }.supply-weather dd { margin: 0; }
@media (min-width: 1200px) and (max-height: 800px) { .supply-panel { padding: 16px; }.supply-reading { padding-top: 10px; }.supply-reading strong { font-size: 28px; }.supply-ratio { padding-block: 12px; }.supply-trend > div { height: 65px; } }

</style>
