<template>
  <section v-if="visible" ref="drawerElement" class="analysis-drawer hud-surface" role="dialog" aria-modal="false" :aria-labelledby="titleId" :aria-describedby="descriptionId">
    <header class="analysis-drawer__header"><div><small>{{ eyebrow }}</small><h2 :id="titleId">{{ title }}</h2></div><button type="button" aria-label="关闭分析抽屉" @click="emit('close')">关闭 <span aria-hidden="true">×</span></button></header>
    <div class="analysis-drawer__tabs" role="tablist" aria-label="分析模块">
      <button v-for="(tab, index) in tabs" :id="`${uid}-tab-${tab.id}`" :key="tab.id" :ref="element => setTabRef(element, index)" type="button" role="tab" :aria-selected="activeTab === tab.id" :aria-controls="panelId" :tabindex="activeTab === tab.id ? 0 : -1" @click="emit('select', tab.id)" @keydown="moveTab($event, index)">{{ tab.label }}</button>
    </div>
    <p :id="descriptionId" class="analysis-drawer__description">{{ description }}</p>
    <div :id="panelId" class="analysis-drawer__content" :class="{ 'analysis-drawer__content--timeline': activeTab === 'timeline' }" role="tabpanel" :aria-labelledby="`${uid}-tab-${activeTab}`" tabindex="0"><slot /></div>
  </section>
</template>
<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue';
import type { ComponentPublicInstance } from 'vue';
const props = defineProps<{ visible: boolean; title: string; eyebrow: string; description: string; activeTab: string | null; tabs: { id: string; label: string }[] }>();
const emit = defineEmits<{ close: []; select: [id: string] }>();
const uid = `analysis-${useId()}`;
const titleId = `${uid}-title`;
const descriptionId = `${uid}-description`;
const panelId = `${uid}-content`;
const tabElements: (HTMLElement | null)[] = [];
const drawerElement = ref<HTMLElement | null>(null);
let previouslyFocused: HTMLElement | null = null;
const setTabRef = (element: Element | ComponentPublicInstance | null, index: number) => { tabElements[index] = element as HTMLElement | null; };
const restoreFocus = (wasInsideDrawer: boolean) => {
  if (wasInsideDrawer && previouslyFocused?.isConnected) previouslyFocused.focus();
  previouslyFocused = null;
};
const moveTab = (event: KeyboardEvent, index: number) => {
  let target = index;
  if (event.key === 'ArrowRight') target = (index + 1) % props.tabs.length;
  else if (event.key === 'ArrowLeft') target = (index - 1 + props.tabs.length) % props.tabs.length;
  else if (event.key === 'Home') target = 0;
  else if (event.key === 'End') target = props.tabs.length - 1;
  else return;
  event.preventDefault();
  emit('select', props.tabs[target].id);
  tabElements[target]?.focus();
};
const handleEscape = (event: KeyboardEvent) => {
  if (event.key === 'Escape' && props.visible && !event.defaultPrevented && !document.querySelector('[aria-modal="true"]')) {
    event.preventDefault();
    emit('close');
  }
};
watch(() => props.visible, async (visible, wasVisible) => {
  if (visible) {
    previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    await nextTick();
    if (props.visible) tabElements[props.tabs.findIndex(tab => tab.id === props.activeTab)]?.focus();
  } else if (wasVisible) {
    // Capture before v-if removes the drawer and the browser moves focus to body.
    const wasInsideDrawer = drawerElement.value?.contains(document.activeElement) ?? false;
    await nextTick();
    restoreFocus(wasInsideDrawer);
  }
}, { immediate: true, flush: 'pre' });
onMounted(() => document.addEventListener('keydown', handleEscape));
onBeforeUnmount(() => {
  document.removeEventListener('keydown', handleEscape);
  restoreFocus(drawerElement.value?.contains(document.activeElement) ?? false);
});
</script>
<style scoped lang="scss">
.analysis-drawer { position: fixed; z-index: 40; bottom: 16px; left: 24px; right: 24px; height: clamp(290px, 34dvh, 430px); display: flex; flex-direction: column; min-width: 0; box-sizing: border-box; padding: 14px 20px; color: #edf3f7; border-color: #65798666; background: #131f2bf5; box-shadow: 0 -10px 35px #03080d35; }
.analysis-drawer__header { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-shrink: 0; }.analysis-drawer__header small { color: #8da4b4; font-size: 9px; letter-spacing: .12em; }.analysis-drawer h2 { margin: 4px 0 0; font-size: 15px; font-weight: 500; }.analysis-drawer__header button { background: #263746; color: #cbd9e3; border: 1px solid #8da4b433; border-radius: 5px; padding: 7px 12px; font-size: 11px; }.analysis-drawer__header button span { margin-left: 8px; font-size: 16px; }
.analysis-drawer__tabs { display: flex; gap: 20px; flex-shrink: 0; overflow-x: auto; border-bottom: 1px solid #8da4b433; margin-top: 8px; }.analysis-drawer__tabs button { border: 0; border-bottom: 2px solid transparent; background: none; padding: 8px 2px; color: #9baab9; font-size: 11px; white-space: nowrap; }.analysis-drawer__tabs button[aria-selected='true'] { color: #7ee3ee; border-bottom-color: #39d6ea; }
.analysis-drawer__description { margin: 8px 0 4px; color: #9baab9; font-size: 10px; line-height: 1.5; flex-shrink: 0; }.analysis-drawer__content { flex: 1; min-height: 0; min-width: 0; width: 100%; overflow: hidden; }.analysis-drawer__content--timeline { overflow-y: auto; overscroll-behavior: contain; }
@media (max-width: 1199px), (max-height: 699px) { .analysis-drawer { left: 12px; right: 12px; bottom: 12px; height: min(46dvh, 430px); min-height: 280px; padding: 12px; }.analysis-drawer__tabs { gap: 16px; } }
@media (max-width: 600px) { .analysis-drawer { left: 8px; right: 8px; bottom: 8px; }.analysis-drawer__description { font-size: 9px; } }
</style>
