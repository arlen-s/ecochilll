import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { loadCampusSurfaceAssets } from './campusSurfaceAssets';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createOutdoorReflection } from './campusMaterials';
import type { FocusView } from '@/types/energy';
import { createCampusWorld } from './campusWorld';
import { createEnergyNetwork } from './energyNetwork';
import { createCameraRig } from './cameraRig';
import { createSceneRenderer } from './sceneRenderer';
import { daylightAt, defaultSceneSettings, type SceneFrame, type SceneSettings } from './sceneState';
import { approachVisual, inspectionOpening, visibleSceneRect } from './sceneInspection';
import { deriveThermalVisualState } from './thermalVisualState';
export { getResponsivePreset } from './cameraRig';
export { advanceFlowPhase } from './sceneState';

interface SceneOptions {
  onHover?: (payload: {id:string;label:string;x:number;y:number} | null) => void;
  onSelect?: (id: string) => void;
  onStats?: (stats:{fps:number;calls:number;triangles:number}) => void;
  onTourStop?: () => void;
}
export function createEnergyScene(container: HTMLElement, options: SceneOptions = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#142334'); scene.fog = new THREE.Fog('#142334',82,175);
  const renderer = new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.05;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);
  const environment = createOutdoorReflection();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTarget = pmrem.fromEquirectangular(environment);
  scene.environment=envTarget.texture; scene.environmentIntensity=.45;
  environment.dispose(); pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(30,1,.1,350);
  camera.position.set(49,43,57);
  const controls = new OrbitControls(camera,renderer.domElement);
  controls.enableDamping=true; controls.enablePan=true; controls.minDistance=12; controls.maxDistance=150;
  controls.maxPolarAngle=Math.PI/2.12; controls.target.set(5,1,0);
  const rig = createCameraRig(camera,controls);
  const ambient = new THREE.HemisphereLight('#b9d5f2','#28362d',.9);
  const sun = new THREE.DirectionalLight('#fff0d8',3);
  sun.position.set(-25,40,18); sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-40,right:40,top:35,bottom:-35,near:1,far:130});
  sun.shadow.intensity=.8; sun.shadow.radius=2;
  sun.shadow.bias=-.0004; sun.shadow.normalBias=.08; sun.shadow.mapSize.set(2048,2048);
  scene.add(ambient,sun,sun.target);
  const world = createCampusWorld(); const network=createEnergyNetwork();
  scene.add(world.group,network.group);
  const surfaceAssets=loadCampusSurfaceAssets(world.group);
  const pipeline=createSceneRenderer(renderer,scene,camera);
  const objects=[...world.objects.values()];
  const raycaster=new THREE.Raycaster(), labelRay=new THREE.Raycaster(), pointer=new THREE.Vector2(),point=new THREE.Vector3();
  const nightColor=new THREE.Color('#07111e'), dayColor=new THREE.Color('#3b526b'), skyColor=new THREE.Color();
  const labelDirection=new THREE.Vector3();
  let settings={...defaultSceneSettings}, state:SceneFrame|null=null,selected='',alerts=new Set<string>();
  let stopped=false, animation=0, elapsed=0, last=performance.now(),statsTime=last,frames=0,labelTime=0;
  let down:{x:number;y:number}|null=null;
  let photographicEnvironment: THREE.WebGLRenderTarget | null = null;
  void new RGBELoader().loadAsync(`${import.meta.env.BASE_URL}assets/campus/environment.hdr`).then(texture => {
    if (stopped) { texture.dispose(); return; }
    const generator = new THREE.PMREMGenerator(renderer);
    try {
      photographicEnvironment = generator.fromEquirectangular(texture);
      scene.environment = photographicEnvironment.texture;
      scene.environmentRotation.y = -.65;
    } finally { texture.dispose(); generator.dispose(); }
  }).catch(() => { /* The generated outdoor reflection remains a complete local fallback. */ });
  const labels=document.createElement('div'); labels.className='campus-label-layer';container.appendChild(labels);
  const entries=objects.map(object=>{
    object.updateWorldMatrix(true,true);
    const bounds=new THREE.Box3().setFromObject(object);
    const anchor=bounds.getCenter(new THREE.Vector3()); anchor.y=bounds.max.y+.8;
    const button=document.createElement('button'); button.type='button'; button.className='campus-label';
    const id=String(object.userData.id),name=String(object.userData.label??id);
    button.textContent=name;button.setAttribute('aria-label',`定位${name}`);
    button.onclick=()=> { options.onSelect?.(id); focusObject(id); };
    labels.appendChild(button);
    return {id,object,anchor,button};
  });
  const highlight=new THREE.Box3Helper(new THREE.Box3(),new THREE.Color('#53dbd6'));
  highlight.visible=false; (highlight.material as THREE.Material).depthTest=false;scene.add(highlight);
  let safeRect = {left:0,top:0,width:1,height:1};
  let visualDaylight: number | null = null, visualCloud = 0, visualSunAngle = 0;
  function overviewDistance() { return container.clientWidth < 700 ? 64 : 54; }
  function focusOverview() { rig.focus(new THREE.Vector3(4,1,0),overviewDistance(),camera.aspect,new THREE.Vector3(-.42,.86,1.7)); }
  function updateViewport() {
    const width=Math.max(1,container.clientWidth),height=Math.max(1,container.clientHeight);
    const css=getComputedStyle(container.parentElement!);
    const inset=(side:string)=>parseFloat(css.getPropertyValue(`--scene-safe-${side}`))||0;
    safeRect=visibleSceneRect(width,height,{left:inset('left'),right:inset('right'),top:inset('top'),bottom:inset('bottom')});
    camera.setViewOffset(safeRect.width,safeRect.height,-safeRect.left,-safeRect.top,width,height);
    camera.updateProjectionMatrix();
    labelTime=0;
  }
  function focusObject(id:string) {
    const object=world.objects.get(id);
    if(!object){focusOverview();return;}
    const box=new THREE.Box3().setFromObject(object);
    const size=box.getSize(new THREE.Vector3()).length();
    rig.focus(box.getCenter(new THREE.Vector3()),Math.max(26,size*2.6));
  }
  function resize() {
    const width=Math.max(1,container.clientWidth),height=Math.max(1,container.clientHeight);
    updateViewport();renderer.setSize(width,height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,settings.quality==='basic'?1:settings.quality==='high'?1.8:1.35));
    pipeline.resize(width,height,settings.quality);
  }
  const targetOf=(o:THREE.Object3D|null)=> {while(o&&!o.userData.interactive)o=o.parent;return o;};
  const visibleObject=(object:THREE.Object3D|null)=>{while(object){if(!object.visible)return false;object=object.parent;}return true;};
  function hitAt(event:PointerEvent|MouseEvent) {
    const rect=renderer.domElement.getBoundingClientRect();
    pointer.set((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1);
    raycaster.setFromCamera(pointer,camera);
    return targetOf(raycaster.intersectObjects(objects,true).find(hit=>visibleObject(hit.object))?.object??null);
  }
  const move=(event:PointerEvent)=> {
    if(down)return;
    const object=hitAt(event);renderer.domElement.style.cursor=object?'pointer':'grab';
    const rect=renderer.domElement.getBoundingClientRect();
    options.onHover?.(object?{id:object.userData.id,label:object.userData.label,x:event.clientX-rect.left,y:event.clientY-rect.top}:null);
  };
  const pointerDown=(event:PointerEvent)=> { down={x:event.clientX,y:event.clientY}; options.onHover?.(null); };
  const pointerUp=(event:PointerEvent)=>{
    if(down&&Math.hypot(down.x-event.clientX,down.y-event.clientY)<5) {
      const object=hitAt(event);options.onSelect?.(object?.userData.id??'');
      if(object)focusObject(object.userData.id);
    } down=null;
  };
  const cancel=()=>{down=null;options.onHover?.(null);};
  const manual=()=>{settings.tour=false;options.onTourStop?.();};
  controls.addEventListener('start',manual);
  renderer.domElement.addEventListener('pointermove',move);
  renderer.domElement.addEventListener('pointerdown',pointerDown);
  renderer.domElement.addEventListener('pointerup',pointerUp);
  renderer.domElement.addEventListener('pointercancel',cancel);
  renderer.domElement.addEventListener('pointerleave',cancel);

  function updateThermal(s:SceneFrame) {
    const tank=world.tank;
    const v=deriveThermalVisualState(s.mode,s.storage,tank.internalBottom,tank.internalHeight);
    tank.storedLayer.scale.y=Math.max(.001,v.storedHeight); tank.returnLayer.scale.y=Math.max(.001,v.returnHeight);
    tank.storedLayer.position.y=v.storedBottom+v.storedHeight/2; tank.returnLayer.position.y=v.returnBottom+v.returnHeight/2;
    tank.storedLayer.visible=v.storedHeight>.001;tank.returnLayer.visible=v.returnHeight>.001;
    tank.storedLayer.material.color.set(v.surfaceColor);tank.storedLayer.material.emissive.set(v.surfaceColor);
    tank.returnLayer.material.color.set(v.returnedColor);tank.returnLayer.material.emissive.set(v.returnedColor);
    for(const mesh of [tank.interfaceSurface,tank.interfaceRim,tank.pulseRing]) {mesh.position.y=v.interfaceY;mesh.visible=v.surfaceVisible;mesh.material.color.set(v.surfaceColor);}
    tank.pulseRing.visible=v.surfaceVisible&&(s.chargeKw>0||s.dischargeKw>0);
    tank.pulseRing.material.opacity=.12;tank.pulseRing.scale.setScalar(1);
  }
  function updateLabels(now:number) {
    if(now-labelTime<100)return;labelTime=now;
    const rects:Array<{x:number;y:number}>=[];
    const priority=(id:string)=>id===selected?3:alerts.has(id)?2:id.startsWith('building-')?1:0;
    for(const entry of [...entries].sort((a,b)=>priority(b.id)-priority(a.id))) {
      const floor=entry.id===selected&&settings.focusedFloor>0 ? entry.object.getObjectByName(`structure-level-${settings.focusedFloor}`) : null;
      if(floor){floor.getWorldPosition(point);point.y+=2;} else point.copy(entry.anchor);
      labelDirection.copy(point).sub(camera.position);
      point.project(camera);
      const x=(point.x*.5+.5)*container.clientWidth,y=(-point.y*.5+.5)*container.clientHeight;
      const distance=labelDirection.length();
      labelRay.set(camera.position,labelDirection.normalize()); labelRay.far=Math.max(0,distance-.3);
      const occluded=entry.id!==selected && labelRay.intersectObjects(objects.filter(o=>o!==entry.object),true).some(hit=>visibleObject(hit.object));
      const visible=!occluded&&point.z<1&&point.z>-1&&x>safeRect.left+35&&x<safeRect.left+safeRect.width-35&&y>safeRect.top+45&&y<safeRect.top+safeRect.height-35
        &&!rects.some(r=>Math.abs(x-r.x)<95&&Math.abs(y-r.y)<29);
      entry.button.style.display=visible?'':'none';
      if(visible){rects.push({x,y});entry.button.style.transform=`translate(${x}px,${y}px) translate(-50%,-100%)`;}
      const opacity=entry.id===selected||alerts.has(entry.id) ? 1 : THREE.MathUtils.clamp((145-distance)/60,.3,1);
      entry.button.style.opacity=String(opacity);
      entry.button.style.setProperty('--alert-glow', `${settings.paused||settings.reducedMotion?6:6+(Math.sin(elapsed*2)+1)*5}px`);
      entry.button.classList.toggle('is-selected',selected===entry.id);entry.button.classList.toggle('is-alert',alerts.has(entry.id));
    }
  }
  function tick(now:number) {
    if(stopped)return;
    const delta=Math.min((now-last)/1000,.05);last=now;
    const frozen=settings.paused||settings.reducedMotion;
    if(!frozen)elapsed+=delta;
    if(state) {
      const snap=frozen||visualDaylight===null;
      visualDaylight=approachVisual(visualDaylight??daylightAt(state.hour),daylightAt(state.hour),delta,snap);
      visualCloud=approachVisual(visualCloud,state.cloud,delta,snap);
      visualSunAngle=approachVisual(visualSunAngle,(state.hour-6)/12*Math.PI,delta,snap);
      const daylight=visualDaylight;
      sun.position.set(-35 + Math.cos(visualSunAngle)*12,10+daylight*22,22);
      sun.intensity=.35+daylight*(2.7-visualCloud*.9);
      ambient.intensity=.65+daylight*.14;
      scene.environmentIntensity=.25+daylight*.3;
      const bg=skyColor.lerpColors(nightColor,dayColor,daylight);
      (scene.background as THREE.Color).copy(bg);(scene.fog as THREE.Fog).color.copy(bg);
      world.update(frozen?0:delta,elapsed,state,settings,selected);
      network.update(frozen?0:delta,state,settings,selected);
      if(world.tank.pulseRing.visible&&!frozen) world.tank.pulseRing.material.opacity=.12+(Math.sin(elapsed*2)+1)*.07;
    }
    rig.update(delta,frozen);
    if(selected&&world.objects.has(selected)) {
      const object=world.objects.get(selected)!;
      const floor=settings.focusedFloor>0 ? object.getObjectByName(`structure-level-${settings.focusedFloor}`) : null;
      highlight.box.setFromObject(floor??object);highlight.visible=true;
    } else highlight.visible=false;
    updateLabels(now);
    pipeline.render();frames++;
    if(now-statsTime>1000){options.onStats?.({fps:Math.round(frames*1000/(now-statsTime)),calls:renderer.info.render.calls,triangles:renderer.info.render.triangles});frames=0;statsTime=now;}
    animation=requestAnimationFrame(tick);
  }
  const visibility=()=>{cancelAnimationFrame(animation);if(!document.hidden&&!stopped){last=performance.now();animation=requestAnimationFrame(tick);}};
  document.addEventListener('visibilitychange',visibility);
  resize();focusOverview();animation=requestAnimationFrame(tick);
  return {
    resize, updateViewport,
    focusFloor(id:string,floor:number) {
      const object=world.objects.get(id)?.getObjectByName(`structure-level-${floor}`);
      if(!object)return;
      selected=id;settings.focusedFloor=floor;settings.tour=false;
      if(state)world.update(0,elapsed,state,settings,selected);
      const box=new THREE.Box3().setFromObject(object);
      rig.focus(box.getCenter(new THREE.Vector3()),Math.max(16,box.getSize(new THREE.Vector3()).length()*2));
    },
    focusUnderground() {
      const opening=inspectionOpening(settings.inspectionPosition);
      const x=settings.inspectionMode==='window' ? (opening.left+opening.right)/2 : 3.5;
      rig.focus(new THREE.Vector3(x,-.3,7.5),settings.inspectionMode==='window'?27:62,camera.aspect,new THREE.Vector3(.15,1,.18));
    },
    setFocus(focus:FocusView) {focusObject(focus==='overview'?'':focus);},
    focusObject,
    zoomIn(){rig.zoom(.85);},zoomOut(){rig.zoom(1.18);},resetZoom(){focusObject('');},
    updateFrame(next:SceneFrame){state=next;updateThermal(next);},
    updateSettings(next:SceneSettings){
      const previous=settings;settings={...next};
      if(previous.tour!==settings.tour)rig.motion.setTour(settings.tour);
      if(previous.quality!==settings.quality){renderer.shadowMap.enabled=settings.quality!=='basic';resize();}
    },
    updateAlerts(ids:string[]){alerts=new Set(ids);},updateSelected(id:string){selected=id;},
    dispose(){
      stopped=true;cancelAnimationFrame(animation);document.removeEventListener('visibilitychange',visibility);
      renderer.domElement.removeEventListener('pointermove',move);renderer.domElement.removeEventListener('pointerdown',pointerDown);
      renderer.domElement.removeEventListener('pointerup',pointerUp);renderer.domElement.removeEventListener('pointercancel',cancel);renderer.domElement.removeEventListener('pointerleave',cancel);
      controls.removeEventListener('start',manual);rig.dispose();controls.dispose();
      surfaceAssets.cancel(); photographicEnvironment?.dispose();
      const geometries=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>(),textures=new Set<THREE.Texture>();
      scene.traverse(o=>{if(o instanceof THREE.InstancedMesh)o.dispose();const mesh=o as THREE.Mesh;if(mesh.geometry)geometries.add(mesh.geometry);if(mesh.material)(Array.isArray(mesh.material)?mesh.material:[mesh.material]).forEach(m=>materials.add(m));});
      materials.forEach(m=>{Object.values(m).forEach(value=>{if(value instanceof THREE.Texture)textures.add(value);});m.dispose();});
      geometries.forEach(g=>g.dispose());textures.forEach(t=>t.dispose());envTarget.dispose();sun.shadow.dispose();pipeline.dispose();renderer.dispose();
      renderer.domElement.remove();labels.remove();
    },
  };
}
