import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRenderer, h, nextTick, ref } from 'vue';
import * as Vue from 'vue';
import { compileScript, parse } from '@vue/compiler-sfc';
import ts from 'typescript';
import { createPinia, setActivePinia } from 'pinia';
import { useDashboardStore } from '@/store/dashboard';
import dashboardSource from '@/views/DashboardView.vue?raw';
import drawerSource from './AnalysisDrawer.vue?raw';

// Vitest's node environment normally compiles SFCs for SSR. Compile the client template
// explicitly to run real Vue component events against the platform-independent renderer.
const descriptor = parse(drawerSource).descriptor;
const clientCode = compileScript(descriptor, { id: 'drawer-test', inlineTemplate: true }).content;
const compiled = ts.transpileModule(clientCode, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const componentModule = { exports: {} as { default?: Vue.Component } };
new Function('require', 'module', 'exports', compiled)(() => Vue, componentModule, componentModule.exports);
const AnalysisDrawer = componentModule.exports.default!;

// Vue's platform-independent renderer exercises real component events without a browser dependency.
class ElementNode {
  type: string;
  props: Record<string, any> = {};
  children: ElementNode[] = [];
  parent: ElementNode | null = null;
  text = '';
  style = { display: '' };
  querySelector() { return null; }
  contains(node: ElementNode | null): boolean { return node === this || this.children.some(child => child.contains(node)); }
  isConnected = true;
  constructor(type: string) { this.type = type; Vue.markRaw(this); }
  focus() { (document as any).activeElement = this; }
}
const renderer = createRenderer<ElementNode, ElementNode>({
  createElement: tag => new ElementNode(tag),
  createText: text => { const node = new ElementNode('text'); node.text = text; return node; },
  createComment: () => new ElementNode('comment'),
  setText: (node, text) => { node.text = text; },
  setElementText: (node, text) => { node.text = text; },
  parentNode: node => node.parent,
  nextSibling: node => node.parent?.children[node.parent.children.indexOf(node) + 1] ?? null,
  insert: (node, parent, anchor) => {
    if (node.parent) node.parent.children.splice(node.parent.children.indexOf(node), 1);
    node.parent = parent;
    const index = anchor ? parent.children.indexOf(anchor) : -1;
    if (index < 0) parent.children.push(node); else parent.children.splice(index, 0, node);
  },
  remove: node => { if (node.parent) node.parent.children.splice(node.parent.children.indexOf(node), 1); node.parent = null; },
  patchProp: (node, key, _previous, next) => { node.props[key] = next; },
});
const allNodes = (node: ElementNode): ElementNode[] => [node, ...node.children.flatMap(allNodes)];
const cleanup: (() => void)[] = [];
afterEach(() => { cleanup.splice(0).forEach(fn => fn()); vi.unstubAllGlobals(); });

const mountDrawer = async () => {
  const previous = new ElementNode('trigger');
  const listeners = new Map<string, EventListener>();
  vi.stubGlobal('HTMLElement', ElementNode);
  vi.stubGlobal('document', {
    activeElement: previous,
    querySelector: () => null,
    addEventListener: (type: string, listener: EventListener) => listeners.set(type, listener),
    removeEventListener: (type: string) => listeners.delete(type),
  });
  const visible = ref(false);
  const active = ref('power');
  const root = new ElementNode('root');
  const app = renderer.createApp({ render: () => h(AnalysisDrawer, {
    visible: visible.value, activeTab: active.value, title: 'Analysis', eyebrow: 'kW', description: 'Power',
    tabs: [{ id: 'power', label: 'Power' }, { id: 'storage', label: 'Storage' }],
    onClose: () => { visible.value = false; }, onSelect: (id: string) => { active.value = id; },
  }) });
  app.mount(root);
  cleanup.push(() => app.unmount());
  visible.value = true;
  await nextTick(); await nextTick();
  return { root, visible, active, previous, listeners, unmount: () => app.unmount() };
};

describe('AnalysisDrawer keyboard and focus behavior', () => {
  it('focuses the active tab, allows Tab to leave, and restores the trigger on Escape', async () => {
    const { root, visible, previous, listeners } = await mountDrawer();
    const nodes = allNodes(root);
    expect(nodes.find(node => node.props.role === 'dialog')?.props['aria-modal']).toBe('false');
    const tab = nodes.find(node => node.props.role === 'tab')!;
    expect(document.activeElement).toBe(tab);
    const preventDefault = vi.fn();
    tab.props.onKeydown({ key: 'Tab', preventDefault });
    expect(preventDefault).not.toHaveBeenCalled();
    listeners.get('keydown')!({ key: 'Escape', defaultPrevented: false, preventDefault } as unknown as Event);
    await nextTick(); await nextTick();
    expect(visible.value).toBe(false);
    expect(document.activeElement).toBe(previous);
  });
  it('preserves external control focus when that control closes the nonmodal drawer', async () => {
    const { visible, previous } = await mountDrawer();
    const externalToggle = new ElementNode('supply-toggle');
    externalToggle.focus();
    visible.value = false;
    await nextTick(); await nextTick();
    expect(document.activeElement === externalToggle as unknown as Element).toBe(true);
    expect(document.activeElement).not.toBe(previous);
  });
  it('restores the opener when the focused close button dismisses the drawer', async () => {
    const { root, previous } = await mountDrawer();
    const close = allNodes(root).find(node => node.props['aria-label'] === '关闭分析抽屉')!;
    close.focus(); close.props.onClick();
    await nextTick(); await nextTick();
    expect(document.activeElement).toBe(previous);
  });
  it('preserves external focus when the drawer component unmounts', async () => {
    const { unmount } = await mountDrawer();
    const externalToggle = new ElementNode('supply-toggle');
    externalToggle.focus();
    unmount();
    cleanup.length = 0;
    expect(document.activeElement === externalToggle as unknown as Element).toBe(true);
  });
  it('restores the opener when a focused drawer component unmounts', async () => {
    const { unmount, previous } = await mountDrawer();
    unmount();
    cleanup.length = 0;
    expect(document.activeElement).toBe(previous);
  });
  it('supports arrow, Home, and End keys with roving tab focus', async () => {
    const { root, active } = await mountDrawer();
    const tabs = allNodes(root).filter(node => node.props.role === 'tab');
    const preventDefault = vi.fn();
    tabs[0].props.onKeydown({ key: 'ArrowRight', preventDefault });
    await nextTick();
    expect(active.value).toBe('storage');
    expect(tabs[0].props.tabindex).toBe(-1);
    expect(tabs[1].props.tabindex).toBe(0);
    expect(document.activeElement).toBe(tabs[1]);
    tabs[1].props.onKeydown({ key: 'Home', preventDefault });
    await nextTick();
    expect(active.value).toBe('power');
    tabs[0].props.onKeydown({ key: 'End', preventDefault });
    await nextTick();
    expect(active.value).toBe('storage');
  });
  it('does not dismiss an analysis underneath an equipment modal', async () => {
    const { listeners, visible } = await mountDrawer();
    vi.spyOn(document, 'querySelector').mockReturnValue({} as Element);
    listeners.get('keydown')!({ key: 'Escape', defaultPrevented: false, preventDefault: vi.fn() } as unknown as Event);
    await nextTick();
    expect(visible.value).toBe(true);
  });
});


const compileDashboard = () => {
  const code = compileScript(parse(dashboardSource).descriptor, { id: 'shell-test', inlineTemplate: true }).content;
  const js = ts.transpileModule(code, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const module = { exports: {} as { default?: Vue.Component } };
  const stub = Vue.defineComponent({ setup: (_props, { expose }) => {
    expose({ closeAnalysis: () => {}, openAnalysis: () => {} });
    return () => h('div');
  } });
  new Function('require', 'module', 'exports', js)((name: string) => name === 'vue' ? Vue : name === '@/store/dashboard' ? { useDashboardStore } : { default: stub }, module, module.exports);
  return module.exports.default!;
};
const Dashboard = compileDashboard();
const mountDashboard = async (desktop: boolean, supported = true) => {
  const listeners = new Map<string, () => void>();
  const requestFullscreen = vi.fn().mockResolvedValue(undefined);
  const exitFullscreen = vi.fn().mockResolvedValue(undefined);
  const fakeDocument = {
    fullscreenEnabled: supported, fullscreenElement: null as object | null,
    documentElement: { requestFullscreen }, exitFullscreen,
    body: { classList: { add: vi.fn(), remove: vi.fn() } },
    addEventListener: (type: string, listener: () => void) => listeners.set(type, listener),
    removeEventListener: (type: string) => listeners.delete(type),
  };
  vi.stubGlobal('document', fakeDocument);
  vi.stubGlobal('window', {
    innerHeight: 900,
    matchMedia: () => ({ matches: desktop, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
    addEventListener: vi.fn(), removeEventListener: vi.fn(),
  });
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  const pinia = createPinia();
  setActivePinia(pinia);
  const store = useDashboardStore();
  vi.spyOn(store, 'initialize').mockResolvedValue(undefined);
  vi.spyOn(store, 'start').mockImplementation(() => {});
  vi.spyOn(store, 'stop').mockImplementation(() => {});
  const root = new ElementNode('root');
  const app = renderer.createApp(Dashboard);
  app.use(pinia);
  app.mount(root);
  cleanup.push(() => app.unmount());
  await nextTick(); await nextTick();
  const button = () => allNodes(root).find(node => node.type === 'button' && 'aria-pressed' in node.props)!;
  return { root, button, listeners, fakeDocument, requestFullscreen, exitFullscreen };
};

describe('dashboard layout and fullscreen behavior', () => {
  it('toggles desktop sidebars independently and updates camera-safe insets', async () => {
    const { root } = await mountDashboard(true);
    const main = allNodes(root).find(node => node.type === 'main')!;
    const supply = allNodes(root).find(node => node.props['aria-controls'] === 'campus-supply')!;
    const operations = allNodes(root).find(node => node.props['aria-controls'] === 'campus-operations')!;
    expect(supply.props['aria-expanded']).toBe(true);
    expect(operations.props['aria-expanded']).toBe(true);
    supply.props.onClick(); await nextTick();
    expect(supply.props['aria-expanded']).toBe(false);
    expect(operations.props['aria-expanded']).toBe(true);
    expect(main.props.style['--scene-safe-left']).toBe('32px');
    expect(main.props.style['--scene-safe-right']).toBe('280px');
  });
  it('shows at most one compact panel and collapses it on a second click', async () => {
    const { root } = await mountDashboard(false);
    expect(allNodes(root).some(node => node.props.id === 'campus-supply')).toBe(false);
    const supply = allNodes(root).find(node => node.props['aria-controls'] === 'campus-supply')!;
    const operations = allNodes(root).find(node => node.props['aria-controls'] === 'campus-operations')!;
    expect(supply.props['aria-expanded']).toBe(false);
    expect(operations.props['aria-expanded']).toBe(false);
    supply.props.onClick(); await nextTick();
    expect(supply.props['aria-expanded']).toBe(true);
    expect(allNodes(root).some(node => node.props.id === 'campus-supply')).toBe(true);
    operations.props.onClick(); await nextTick();
    expect(supply.props['aria-expanded']).toBe(false);
    expect(operations.props['aria-expanded']).toBe(true);
    expect(allNodes(root).some(node => node.props.id === 'campus-supply')).toBe(false);
    operations.props.onClick(); await nextTick();
    expect(operations.props['aria-expanded']).toBe(false);
  });
  it('synchronizes browser Escape/fullscreenchange and supports explicit exit', async () => {
    const { button, listeners, fakeDocument, requestFullscreen, exitFullscreen } = await mountDashboard(true);
    await button().props.onClick();
    expect(requestFullscreen).toHaveBeenCalledOnce();
    fakeDocument.fullscreenElement = {};
    listeners.get('fullscreenchange')!(); await nextTick();
    expect(button().props['aria-pressed']).toBe(true);
    await button().props.onClick();
    expect(exitFullscreen).toHaveBeenCalledOnce();
    fakeDocument.fullscreenElement = null;
    listeners.get('fullscreenchange')!(); await nextTick();
    expect(button().props['aria-pressed']).toBe(false);
  });
  it('disables unsupported fullscreen and announces rejected requests', async () => {
    const unsupported = await mountDashboard(false, false);
    expect(unsupported.button().props.disabled).toBe(true);
    await unsupported.button().props.onClick();
    expect(unsupported.requestFullscreen).not.toHaveBeenCalled();
    cleanup.splice(0).forEach(fn => fn());
    const { root, button, requestFullscreen } = await mountDashboard(true);
    requestFullscreen.mockRejectedValueOnce(new Error('Denied'));
    await button().props.onClick(); await nextTick();
    expect(button().props.disabled).toBe(false);
    expect(allNodes(root).find(node => node.props.role === 'status')?.text).toContain('无法进入全屏');
  });
});
