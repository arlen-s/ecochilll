<template>
  <BaseChart :option="option" />
</template>

<script setup lang="ts">
import type { DashboardChartOption } from './chartTheme';
import { computed } from 'vue';
import BaseChart from './BaseChart.vue';
import { commonAxis, commonGrid, lineSeries, tooltipTheme } from './chartTheme';
import { useDashboardStore } from '@/store/dashboard';

const props = withDefaults(defineProps<{ compact?: boolean }>(), { compact: false });
const store = useDashboardStore();

const option = computed<DashboardChartOption>(() => {
  const currentHour = store.scenarioData.hourly[store.liveHourIndex].hour;

  return {
    grid: props.compact ? { left: 6, right: 6, top: 10, bottom: 18, containLabel: false } : commonGrid,
    tooltip: tooltipTheme,
    legend: {
      show: !props.compact,
      right: 10,
      top: 0,
      textStyle: { color: 'rgba(219,239,255,0.64)' },
    },
    xAxis: {
      type: 'category' as const,
      data: store.scenarioData.hourly.map((item) => item.hour),
      ...commonAxis,
      ...(props.compact ? { axisTick: { show: false }, axisLabel: { color: '#839dab', fontSize: 9, interval: 11, showMaxLabel: true } } : {}),
    },
    yAxis: {
      type: 'value' as const,
      name: props.compact ? '' : 'kW',
      ...commonAxis,
      ...(props.compact ? { axisLabel: { show: false }, splitNumber: 2 } : {}),
    },
    series: [
      {
        ...lineSeries(
          '光伏功率',
          '#15f5ba',
          store.scenarioData.hourly.map((item) => item.photovoltaicKw),
        ),
        showSymbol: !props.compact,
        markLine: {
          symbol: 'none',
          lineStyle: { color: '#ffd66b', width: 1.4, type: 'dashed' as const },
          label: { show: !props.compact, formatter: '当前回放', color: '#ffd66b' },
          data: [{ xAxis: currentHour }],
        },
      },
    ],
  };
});
</script>
