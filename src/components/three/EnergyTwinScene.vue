<template>
  <section class="scene-card" aria-label="交互式校园数字孪生">
    <div ref="sceneRoot" class="scene-root"></div>
    <div v-if="renderError" class="scene-error" role="alert">3D 场景暂时无法启动，请检查浏览器 WebGL 支持。业务数据仍可查看。</div>
    <div class="scene-toolbar">
      <div class="view-switch">
        <button v-for="item in focusOptions" :key="item.value" :aria-pressed="activeView === item.value" @click="focus(item.value)">{{ item.label }}</button>
      </div>
      <div class="scene-tools">
        <button aria-label="放大场景" @click="sceneApi?.zoomIn()">＋</button>
        <button aria-label="缩小场景" @click="sceneApi?.zoomOut()">－</button>
        <button :aria-expanded="settingsOpen" @click="settingsOpen = !settingsOpen">场景设置</button>
      </div>
      <div v-if="settingsOpen" class="scene-settings">
        <div class="settings-heading"><strong>场景图层</strong><button aria-label="关闭场景设置" @click="settingsOpen = false">×</button></div>
        <label v-for="toggle in toggles" :key="toggle.key"><input v-model="settings[toggle.key]" type="checkbox">{{ toggle.label }}</label>
        <div v-if="settings.underground" class="inspection-controls">
          <label>地下展示<select v-model="settings.inspectionMode"><option value="full">整段管沟</option><option value="window">局部观察窗口</option></select></label>
          <label v-if="settings.inspectionMode === 'window'">窗口位置<input v-model.number="settings.inspectionPosition" type="range" min="0" max="100" step="1" aria-label="地下观察窗口位置"></label>
          <button @click="inspectUnderground">定位地下管沟</button>
        </div>
        <label>画质<select v-model="settings.quality"><option value="basic">流畅</option><option value="balanced">均衡</option><option value="high">精细</option></select></label>
        <label>环境季节<select v-model="settings.season"><option value="summer">夏季植被</option><option value="winter">冬季植被</option></select></label>
        <label>天气<select v-model="settings.weather"><option value="auto">随场景云量</option><option value="rain">雨景演示</option></select></label>
        <p>车辆、行人和雨景为环境演示；流线速度只表达功率强弱，不代表实测流速。</p>
        <small>{{ stats.fps }} FPS · {{ stats.calls }} 次绘制 · {{ Math.round(stats.triangles / 1000) }}k 三角形</small>
      </div>
    </div>
    <div class="scene-footer">
      <div class="legend">
        <span><i class="legend__dot legend__dot--green"></i> 光伏供电</span>
        <span><i class="legend__dot legend__dot--grid"></i> 电网供电</span>
        <span><i class="legend__dot" :style="{background: store.operationMode === 'cooling' ? '#58cadd' : '#ffaf62'}"></i>{{ store.operationMode === 'cooling' ? '供冷 / 回水' : '供热 / 回水' }}</span>
      </div>
      <small v-if="settings.buildings">楼宇色阶：0–250 kWth · 未接入建筑不着色</small>
      <article v-if="selectedId" class="selected-object">
        <div><small>{{ selectedBuilding && !selectedBuilding.connected ? '未接入计量 · 演示建筑' : '当前对象' }}</small><strong>{{ selectedLabel }}</strong></div>
        <span v-if="selectedBuilding?.connected">{{ selectedBuilding.thermalKw.toFixed(1) }} kWth · {{ selectedBuilding.temperature.toFixed(1) }}℃</span>
        <button v-if="hasBusinessData" @click="store.openDetail(selectedId)">查看详情 ↗</button>
        <button aria-label="取消选择" @click="select('')">×</button>
      </article>
      <div v-if="selectedBuilding" class="floor-controls">
        <label>楼层查看<select :value="settings.focusedFloor" @change="inspectFloor(Number(($event.target as HTMLSelectElement).value))" aria-label="楼层查看">
          <option :value="0">整栋建筑</option><option v-for="floor in floorCount" :key="floor" :value="floor">{{ floor }} 层</option>
        </select></label><small>结构演示 · 暂无楼层测点</small>
      </div>
      <small class="scene-help">拖动旋转 · 滚轮缩放 · 右键平移 · 点击对象查看</small>
    </div>
    <div v-if="hoverTip" class="scene-tooltip" :style="{left: `${hoverTip.x}px`, top: `${hoverTip.y}px`}">{{ hoverTip.label }}</div>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { createEnergyScene } from '@/three/createEnergyScene';
import { buildingFloorCount, CAMPUS_BUILDINGS } from '@/three/campusLayout';
import { defaultSceneSettings, deriveSceneFrame } from '@/three/sceneState';
import { useDashboardStore } from '@/store/dashboard';
import type { FocusView } from '@/types/energy';
const store = useDashboardStore();
const sceneRoot = ref<HTMLElement | null>(null);
const settings = reactive({...defaultSceneSettings});
const settingsOpen = ref(false), renderError = ref(false), selectedId = ref(''), activeView = ref<FocusView>('overview');
const hoverTip = ref<{id:string;label:string;x:number;y:number}|null>(null);
const stats = reactive({fps:0,calls:0,triangles:0});
const frame = computed(() => deriveSceneFrame(store.scenarioData.hourly[store.liveHourIndex], store.liveSnapshot));
const selectedBuilding = computed(() => frame.value.buildings.find(b=>b.id===selectedId.value));
const floorCount = computed(() => {const layout=CAMPUS_BUILDINGS.find(b=>b.id===selectedId.value);return layout?buildingFloorCount(layout.height):0;});
const hasBusinessData = computed(() => store.scenarioData.nodes.some(n=>n.id===selectedId.value));
const selectedLabel = computed(() => selectedBuilding.value?.label ?? store.scenarioData.nodes.find(n=>n.id===selectedId.value)?.label ?? '');
const focusOptions: Array<{label:string;value:FocusView}> = [
  {label:'园区总览',value:'overview'},{label:'屋顶光伏',value:'pv'},{label:'能源站',value:'ac'},{label:'蓄能水罐',value:'storage'},
];
const toggles = [
  {key:'energy',label:'能源网络'},{key:'buildings',label:'楼宇热负荷'},
  {key:'underground',label:'地下管沟'},{key:'life',label:'园区人车'},
  {key:'cutaway',label:'选中对象剖视'},{key:'exploded',label:'结构展开'},
  {key:'tour',label:'自动环游'},{key:'paused',label:'暂停动态效果'},{key:'reducedMotion',label:'减少动态效果'},
] as const;
let sceneApi: ReturnType<typeof createEnergyScene> | null = null;
let observer: ResizeObserver | null = null;
let layoutObserver: MutationObserver | null = null;
function select(id:string) {
  if(selectedId.value!==id)settings.focusedFloor=0;
  selectedId.value=id;
  if(id && store.scenarioData.nodes.some(n=>n.id===id)) store.selectNode(id);
  sceneApi?.updateSelected(id);
}
function inspectFloor(floor:number) {
  settings.focusedFloor=floor;settings.tour=false;
  sceneApi?.updateSettings(settings);
  if(floor>0)sceneApi?.focusFloor(selectedId.value,floor);
  else sceneApi?.focusObject(selectedId.value);
}
function inspectUnderground() {
  settings.tour=false;
  sceneApi?.updateSettings(settings);sceneApi?.focusUnderground();
}
function focus(value:FocusView) {
  activeView.value=value;settings.tour=false;
  store.setFocus(value);sceneApi?.setFocus(value);
  select(value==='overview'?'':value);
}
onMounted(() => {
  if(!sceneRoot.value)return;
  settings.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  try {
    sceneApi=createEnergyScene(sceneRoot.value, {
      onHover:payload=>{hoverTip.value=payload;},onSelect:select,
      onStats:payload=>Object.assign(stats,payload),onTourStop:()=>{settings.tour=false;},
    });
    sceneApi.updateFrame(frame.value);sceneApi.updateSettings(settings);
    sceneApi.updateAlerts(store.activeAlerts.map(a=>a.nodeId));
    observer=new ResizeObserver(()=>sceneApi?.resize());observer.observe(sceneRoot.value);
    const shell=sceneRoot.value.closest('.dashboard-shell');
    if(shell){layoutObserver=new MutationObserver(()=>sceneApi?.updateViewport());layoutObserver.observe(shell,{attributes:true,attributeFilter:['class','style']});}
  } catch(error) {renderError.value=true;console.error('Campus renderer initialization failed',error);}
});
watch(frame,value=>sceneApi?.updateFrame(value));
watch(settings,value=>sceneApi?.updateSettings(value),{deep:true});

watch(()=>store.focus,value=>{activeView.value=value;sceneApi?.setFocus(value);});
watch(()=>store.sceneFocusRequest,()=>{
  const id=store.selectedNodeId;
  if(selectedId.value!==id)settings.focusedFloor=0;
  selectedId.value=id;settings.tour=false;
  sceneApi?.updateSettings(settings);sceneApi?.updateSelected(id);
  if(settings.focusedFloor>0)sceneApi?.focusFloor(id,settings.focusedFloor);
  else sceneApi?.focusObject(id);
});
watch(()=>store.activeAlerts,items=>sceneApi?.updateAlerts(items.map(a=>a.nodeId)));
onBeforeUnmount(()=>{observer?.disconnect();layoutObserver?.disconnect();sceneApi?.dispose();});
</script>

<style scoped lang="scss">
.scene-card{position:relative;min-height:520px;height:100%;overflow:hidden;background:#142334}
.scene-root{position:absolute;inset:0;touch-action:none}
.scene-root :deep(canvas){display:block;width:100%;height:100%}
.scene-toolbar{position:absolute;top:var(--scene-safe-top,18px);left:var(--scene-safe-left,18px);right:var(--scene-safe-right,18px);display:flex;justify-content:space-between;gap:8px;pointer-events:none;z-index:3}
.view-switch,.scene-tools{align-self:flex-start;display:flex;gap:4px;flex-wrap:wrap;pointer-events:auto}
button,select{border:1px solid #8fb8c52b;background:#15242de6;color:#d7e6e9;border-radius:7px;font:inherit;font-size:11px;padding:8px 10px;cursor:pointer}
button:hover,button[aria-pressed=true]{background:#28434b;border-color:#7fccc46b;color:#e5fffa}
button:focus-visible,select:focus-visible{outline:2px solid #91e0d1;outline-offset:2px}
.scene-settings{max-height:calc(100dvh - var(--scene-safe-top,18px) - var(--scene-safe-bottom,18px) - 70px);overflow-y:auto;position:absolute;right:0;top:45px;width:248px;padding:16px;background:#101d27f5;border:1px solid #789aaa3b;border-radius:12px;box-shadow:0 18px 45px #0005;pointer-events:auto;display:grid;gap:10px;font-size:12px}
.settings-heading{display:flex;align-items:center;justify-content:space-between;margin-bottom:4px}
.settings-heading button{padding:3px 8px}.scene-settings label{display:flex;align-items:center;gap:8px;justify-content:space-between}.scene-settings input{margin:0;accent-color:#7acbbb}.scene-settings label:has(input){justify-content:flex-start}
.scene-settings p,.scene-settings small{font-size:10px;line-height:1.7;color:#92a8b3;margin:0}
.scene-footer{position:absolute;left:var(--scene-safe-left,18px);right:var(--scene-safe-right,18px);bottom:var(--scene-safe-bottom,18px);display:flex;flex-direction:column;gap:9px;align-items:flex-start;pointer-events:none;color:#a9c0ca;font-size:10px;z-index:2}
.legend{display:flex;gap:14px;padding:8px 12px;border:1px solid #9cbbc21a;border-radius:8px;background:#101d26c9;font-size:10px}.legend span{display:flex;gap:6px;align-items:center}.legend__dot{width:5px;height:5px;border-radius:50%}.legend__dot--green{background:#15f5ba}.legend__dot--grid{background:#ff9d7f}
.selected-object{display:flex;align-items:center;gap:12px;max-width:100%;padding:12px;border:1px solid #8fb8c52b;background:#15242de6;border-radius:10px;pointer-events:auto}.selected-object strong{display:block;color:#e0eced;font-size:13px;margin-top:3px}.selected-object small{font-size:9px}.selected-object span{font-size:11px}.selected-object button{white-space:nowrap}.scene-help{opacity:.7}
.floor-controls{display:flex;gap:12px;align-items:center;padding:8px 12px;background:#15242de6;border:1px solid #8fb8c52b;border-radius:8px;pointer-events:auto}.floor-controls label{display:flex;align-items:center;gap:8px}.floor-controls select{padding:5px 8px}.floor-controls small{font-size:9px}.inspection-controls{display:grid;gap:10px;border-block:1px solid #8fb8c52b;padding-block:10px}.inspection-controls input[type=range]{width:135px}
.scene-tooltip{position:absolute;transform:translate(14px,-30px);padding:7px 10px;border-radius:6px;background:#101c28e8;font-size:11px;pointer-events:none;color:#e3edef;z-index:4}
.scene-error{position:absolute;inset:45% 20%;color:#d3e3e6;font-size:14px;line-height:1.8}
.scene-root :deep(.campus-label-layer){position:absolute;inset:0;pointer-events:none;overflow:hidden}
.scene-root :deep(.campus-label){position:absolute;top:0;left:0;pointer-events:auto;border:1px solid #9fc6d036;border-radius:4px;padding:5px 8px;background:#122532cf;color:#dbedf0;font-size:11px;box-shadow:0 3px 10px #0002;cursor:pointer;white-space:nowrap}
.scene-root :deep(.campus-label)::before{content:'';display:inline-block;width:7px;height:7px;margin-right:6px;border-radius:50%;background:#20e4b6;box-shadow:0 0 8px #20e4b64d}.scene-root :deep(.campus-label.is-selected){border-color:#75dbce;color:#b5fff0}.scene-root :deep(.campus-label.is-alert){border-left:2px solid #e5ac67;box-shadow:0 0 var(--alert-glow,6px) #e5ac673d}
@media(max-width:1500px){.scene-toolbar{flex-wrap:wrap}.scene-tools{margin-left:auto}}
@media(min-width:1200px) and (min-height:700px){
.scene-toolbar{top:170px;justify-content:center;gap:10px}.scene-tools{margin-left:0}.view-switch{border:1px solid #9fc6d026;border-radius:6px;padding:3px;background:#102230e0;gap:2px}.view-switch button{border:0;background:transparent;border-radius:3px;padding:6px 12px}.view-switch button[aria-pressed=true]{background:#2d59605c;box-shadow:inset 0 -2px #63d6de}
.scene-footer{align-items:center}.scene-help{font-size:9px}.scene-root::after{content:'';position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 48%,transparent 42%,#04132124 100%)}
}
@media(max-width:1199px),(max-height:699px){.scene-toolbar{top:16px;left:16px;right:16px}.scene-footer{bottom:max(16px,var(--scene-safe-bottom,16px));left:16px;right:16px}}
@media(max-width:720px){.scene-card{min-height:440px}.view-switch{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}.view-switch button{padding:7px}.scene-footer .scene-help{display:none}.selected-object{gap:8px}.selected-object span{display:none}.legend{gap:9px;font-size:9px}.scene-settings{top:75px;max-height:300px}}
</style>
