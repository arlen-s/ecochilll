<template>
  <main ref="shell" class="dashboard-shell" :class="{ 'dashboard-shell--analysis': analysisOpen, 'dashboard-shell--compact-panel': compactPanel !== null }" :style="sceneInsets">
    <div class="dashboard-shell__top"><CampusTopBar @analysis="analysisPanel?.openAnalysis()" /></div>
    <div class="dashboard-shell__tools" role="group" aria-label="视图控制">
      <button type="button" :aria-expanded="showSupply" aria-controls="campus-supply" @click="togglePanel('supply')">{{ showSupply ? '收起' : '展开' }}能源供给 <span aria-hidden="true">{{ showSupply ? '−' : '+' }}</span></button>
      <div class="dashboard-shell__tools-right"><button type="button" :aria-expanded="showOperations" aria-controls="campus-operations" @click="togglePanel('operations')">{{ showOperations ? '收起' : '展开' }}运行状态 <span aria-hidden="true">{{ showOperations ? '−' : '+' }}</span></button><button type="button" :aria-pressed="fullscreen" :disabled="fullscreenBusy || !fullscreenSupported" :title="fullscreenSupported ? '切换全屏，按 Esc 退出' : '当前浏览器不支持全屏'" @click="toggleFullscreen">{{ fullscreen ? '退出全屏' : '全屏' }} <span aria-hidden="true">⛶</span></button></div>
    </div>
    <p v-if="fullscreenError" class="dashboard-shell__notice" role="status">{{ fullscreenError }}</p>
    <div class="dashboard-shell__scene"><EnergyTwinScene /></div>
    <div v-if="showSupply" id="campus-supply" class="dashboard-shell__supply"><CampusSupplyPanel /></div>
    <div v-if="showOperations" id="campus-operations" class="dashboard-shell__operations"><CampusOperationsPanel /></div>
    <div class="dashboard-shell__bottom"><BottomPanel ref="analysisPanel" @drawer-change="setAnalysisOpen" /></div>
    <DashboardCommandBar v-if="!analysisOpen" />
    <EquipmentDetailModal />
  </main>
</template>
<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import CampusTopBar from '@/components/layout/CampusTopBar.vue';
import CampusSupplyPanel from '@/components/layout/CampusSupplyPanel.vue';
import CampusOperationsPanel from '@/components/layout/CampusOperationsPanel.vue';
import DashboardCommandBar from '@/components/presentation/DashboardCommandBar.vue';
import EquipmentDetailModal from '@/components/panels/EquipmentDetailModal.vue';
import BottomPanel from '@/components/panels/BottomPanel.vue';
import EnergyTwinScene from '@/components/three/EnergyTwinScene.vue';
import { useDashboardStore } from '@/store/dashboard';
const store = useDashboardStore();
const shell = ref<HTMLElement | null>(null);
const analysisPanel = ref<InstanceType<typeof BottomPanel> | null>(null);
const desktop = ref(false);
const viewportHeight = ref(0);
const compactBottomInset = ref(0);
const supplyCollapsed = ref(false);
const operationsCollapsed = ref(false);
const compactPanel = ref<'supply' | 'operations' | null>(null);
const analysisOpen = ref(false);
const showSupply = computed(() => desktop.value ? !supplyCollapsed.value : compactPanel.value === 'supply');
const showOperations = computed(() => desktop.value ? !operationsCollapsed.value : compactPanel.value === 'operations');
const sceneInsets = computed(() => ({
  '--scene-safe-left': desktop.value && showSupply.value ? '260px' : desktop.value ? '32px' : '0px',
  '--scene-safe-right': desktop.value && showOperations.value ? '280px' : desktop.value ? '32px' : '0px',
  '--scene-safe-top': desktop.value ? '190px' : '0px',
  '--scene-safe-bottom': desktop.value ? (analysisOpen.value ? `${Math.min(430, Math.max(290, viewportHeight.value * 0.34)) + 32}px` : '100px') : `${compactBottomInset.value}px`,
}));
const setAnalysisOpen = (open: boolean) => { analysisOpen.value = open; if (open) compactPanel.value = null; };
const togglePanel = (panel: 'supply' | 'operations') => {
  if (desktop.value) {
    if (panel === 'supply') supplyCollapsed.value = !supplyCollapsed.value;
    else operationsCollapsed.value = !operationsCollapsed.value;
  } else {
    analysisPanel.value?.closeAnalysis();
    compactPanel.value = compactPanel.value === panel ? null : panel;
  }
};
const fullscreen = ref(false);
const fullscreenBusy = ref(false);
const fullscreenSupported = ref(false);
const fullscreenError = ref('');
const syncFullscreen = () => { fullscreen.value = Boolean(document.fullscreenElement); fullscreenBusy.value = false; };
const reportFullscreenError = () => { fullscreenBusy.value = false; fullscreenError.value = '无法进入全屏，请检查浏览器权限后重试。'; syncFullscreen(); };
const toggleFullscreen = async () => {
  if (!fullscreenSupported.value || fullscreenBusy.value) return;
  fullscreenBusy.value = true;
  fullscreenError.value = '';
  try {
    // Fullscreen the document so existing teleported equipment dialogs remain available.
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
    syncFullscreen();
  } catch { reportFullscreenError(); }
  finally { fullscreenBusy.value = false; }
};
let layoutQuery: MediaQueryList | null = null;
const updateCompactInset = () => {
  if (!shell.value || desktop.value) { compactBottomInset.value = 0; return; }
  const scene = shell.value.querySelector('.dashboard-shell__scene')?.getBoundingClientRect();
  const overlaySelector = analysisOpen.value ? '.analysis-drawer' : showSupply.value ? '#campus-supply' : showOperations.value ? '#campus-operations' : null;
  const overlay = overlaySelector ? shell.value.querySelector(overlaySelector)?.getBoundingClientRect() : null;
  compactBottomInset.value = scene && overlay ? Math.round(Math.max(0, Math.min(scene.height, scene.bottom - overlay.top))) : 0;
};
let layoutObserver: ResizeObserver | null = null;
const syncViewport = () => { viewportHeight.value = window.innerHeight; void nextTick(updateCompactInset); };
watch([analysisOpen, showSupply, showOperations], () => { void nextTick(updateCompactInset); });
const syncLayout = () => { desktop.value = layoutQuery?.matches ?? false; compactPanel.value = null; syncViewport(); };
onMounted(() => {
  document.body.classList.add('campus-dashboard');
  layoutQuery = window.matchMedia('(min-width: 1200px) and (min-height: 700px)');
  syncLayout();
  layoutQuery.addEventListener('change', syncLayout);
  window.addEventListener('resize', syncViewport);
  layoutObserver = new ResizeObserver(updateCompactInset);
  if (shell.value) layoutObserver.observe(shell.value);
  fullscreenSupported.value = Boolean(document.fullscreenEnabled && document.documentElement.requestFullscreen);
  syncFullscreen();
  document.addEventListener('fullscreenchange', syncFullscreen);
  document.addEventListener('fullscreenerror', reportFullscreenError);
  void store.initialize(); store.start();
});
onBeforeUnmount(() => {
  document.body.classList.remove('campus-dashboard'); store.stop();
  layoutQuery?.removeEventListener('change', syncLayout);
  window.removeEventListener('resize', syncViewport);
  layoutObserver?.disconnect();
  document.removeEventListener('fullscreenchange', syncFullscreen);
  document.removeEventListener('fullscreenerror', reportFullscreenError);
});
</script>
<style scoped lang="scss">
.dashboard-shell { position: relative; display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: auto auto minmax(320px, 1fr) auto; gap: 10px; width: 100%; height: 100dvh; min-height: 700px; padding: 12px 12px 76px; background: #09131f; color: #edf3f7; }
.dashboard-shell > * { min-width: 0; }.dashboard-shell__top { min-width: 0; }.dashboard-shell__scene { position: relative; min-height: 0; overflow: hidden; border-radius: 8px; }.dashboard-shell__scene > :deep(*) { height: 100%; min-height: 0; }
.dashboard-shell__tools { display: flex; align-items: center; justify-content: space-between; gap: 8px; z-index: 4; pointer-events: none; }.dashboard-shell__tools-right { display: flex; gap: 8px; }.dashboard-shell__tools button { pointer-events: auto; background: #182734ee; color: #bacbd7; border: 1px solid #9baab933; border-radius: 5px; padding: 8px 10px; font-size: 10px; white-space: nowrap; }.dashboard-shell__tools button span { margin-left: 8px; color: #7dcdd7; }.dashboard-shell__tools button[aria-expanded='true'] { border-color: #39d6ea55; }.dashboard-shell__tools button:disabled { cursor: not-allowed; }
.dashboard-shell__supply,.dashboard-shell__operations { position: absolute; z-index: 5; left: 12px; right: 12px; bottom: 205px; max-height: min(28dvh, 240px); overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: #9baab93a transparent; border-radius: 8px; }
.dashboard-shell--analysis .dashboard-shell__bottom { z-index: 40; }
.dashboard-shell__notice { position: absolute; z-index: 8; top: 180px; right: 24px; max-width: calc(100% - 48px); margin: 0; padding: 10px 14px; background: #233643; color: #f1c397; font-size: 12px; border-radius: 6px; }
@media (min-width: 1200px) and (min-height: 700px) {
  .dashboard-shell { height: 100dvh; min-height: 0; display: block; overflow: hidden; padding: 0; }
  .dashboard-shell__scene { position: absolute; inset: 0; z-index: 0; height: 100%; border-radius: 0; }
  .dashboard-shell__top { position: absolute; z-index: 3; top: 0; left: 0; right: 0; }
  .dashboard-shell__tools { position: absolute; top: 112px; left: 24px; right: 24px; }
  .dashboard-shell__supply,.dashboard-shell__operations { top: 140px; bottom: auto; width: 240px; max-height: calc(100dvh - 254px); }
  .dashboard-shell__supply { left: 24px; right: auto; width: 220px; }.dashboard-shell__operations { right: 24px; left: auto; }
  .dashboard-shell__bottom { position: absolute; z-index: 3; bottom: 0; left: 0; right: 0; }
}
@media (max-width: 600px) { .dashboard-shell { padding: 8px 8px 72px; gap: 8px; min-height: 790px; }.dashboard-shell__tools button { padding: 7px 8px; }.dashboard-shell__tools button span { margin-left: 4px; }.dashboard-shell__supply,.dashboard-shell__operations { left: 8px; right: 8px; bottom: 195px; } }
@media (max-height: 699px) and (min-width: 700px) { .dashboard-shell { min-height: 640px; }.dashboard-shell__supply,.dashboard-shell__operations { max-width: 420px; bottom: 195px; } }
</style>
<style lang="scss">
.campus-dashboard { --text-main: #edf3f7; --text-soft: #9baab9; --cyan: #39d6ea; font-family: 'DIN Alternate', 'PingFang SC', 'Microsoft YaHei', sans-serif; }
.campus-dashboard .hud-surface { border: 1px solid rgba(126, 185, 219, .48); border-radius: 8px; background: linear-gradient(135deg, rgba(17, 37, 53, .82), rgba(8, 24, 37, .90)); box-shadow: 0 10px 30px #03080d38, inset 0 1px 0 #b5e7f408; backdrop-filter: blur(12px); }
.campus-dashboard .hud-heading { display: flex; justify-content: space-between; align-items: center; gap: 8px; }.campus-dashboard .hud-heading small { display: block; font-size: 8px; letter-spacing: .16em; color: #7891a4; }.campus-dashboard .hud-heading h2 { margin: 5px 0 0; font-size: 16px; font-weight: 500; letter-spacing: .04em; }.campus-dashboard .hud-live { font-size: 11px; color: #aec3d1; font-variant-numeric: tabular-nums; }.campus-dashboard .hud-link { border: 0; padding: 4px 0 4px 8px; background: transparent; color: #9cc9d1; font-size: 16px; }.campus-dashboard button { cursor: pointer; }.campus-dashboard button:disabled { cursor: wait; opacity: .55; }.campus-dashboard :is(button, a, select, input):focus-visible { outline: 2px solid #39d6ea; outline-offset: 3px; }
.campus-dashboard .command-dock { right: 24px; bottom: 94px; }.campus-dashboard .command-trigger { min-width: 0; padding: 9px; gap: 0; }.campus-dashboard .command-trigger__body { display: none; }.campus-dashboard .command-trigger__icon { width: 32px; height: 32px; }.campus-dashboard .command-trigger__badge { position: absolute; top: -5px; right: -5px; }.campus-dashboard .command-trigger { border-radius: 8px; background: #142333ed; border-color: #9baab933; box-shadow: 0 8px 25px #03080d30; }.campus-dashboard .command-trigger__icon { box-shadow: none; background: #39d6ea18; color: #bceef5; border-radius: 5px; }.campus-dashboard .command-trigger__body small { font-size: 9px; }.campus-dashboard .command-trigger__badge { background: #d2ab70; color: #142333; box-shadow: none; }.campus-dashboard .focus-panel-modal__panel { border-radius: 10px; background: #142333f5; border-color: #9baab933; }.campus-dashboard .focus-panel-modal__panel::before { display: none; }
@media (min-width: 1200px) and (min-height: 700px) { .campus-dashboard .command-dock { right: 316px; } }
@media (max-width: 700px) { .campus-dashboard .command-dock { bottom: 16px; right: 16px; } }
@media (prefers-reduced-motion: reduce) { .campus-dashboard *, .campus-dashboard *::before, .campus-dashboard *::after { scroll-behavior: auto !important; transition-duration: 0s !important; animation-duration: 0s !important; } }
</style>
