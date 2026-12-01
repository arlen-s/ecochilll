import * as THREE from 'three';

type Surface = 'stone' | 'paving' | 'grass';
type TextureLoader = (url: string) => Promise<THREE.Texture>;
const repeats: Record<Surface, [number, number]> = {stone:[2,2],paving:[6,6],grass:[12,12]};

/** Applied textures become scene-owned. cancel() prevents late async writes after teardown. */
export function loadCampusSurfaceAssets(root: THREE.Object3D, load: TextureLoader = url => new THREE.TextureLoader().loadAsync(url)) {
  let cancelled = false;
  const bySurface = new Map<Surface, Set<THREE.MeshStandardMaterial>>();
  root.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      const kind = material.userData.campusSurface as Surface;
      if (!(material instanceof THREE.MeshStandardMaterial) || !repeats[kind]) continue;
      if (!bySurface.has(kind)) bySurface.set(kind,new Set());
      bySurface.get(kind)!.add(material);
    }
  });
  const ready = Promise.all([...bySurface].map(async ([kind, materials]) => {
    const result = await Promise.allSettled(['color','normal','roughness'].map(channel => load(`${import.meta.env.BASE_URL}assets/campus/${kind}-${channel}.jpg`)));
    const loaded = result.flatMap(r => r.status === 'fulfilled' ? [r.value] : []);
    if (cancelled || loaded.length !== 3) { loaded.forEach(texture => texture.dispose()); return; }
    const [map, normalMap, roughnessMap] = loaded;
    loaded.forEach(texture => {
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(...repeats[kind]); texture.anisotropy = 4;
    });
    map.colorSpace = THREE.SRGBColorSpace;
    const superseded = new Set<THREE.Texture>();
    for (const material of materials) {
      if (material.map) superseded.add(material.map);
      material.map = map; material.normalMap = normalMap; material.roughnessMap = roughnessMap;
      material.normalScale.setScalar(kind === 'stone' ? .18 : kind === 'paving' ? .4 : .28);
      if (kind === 'stone') {
        // Retain the reference's light limestone palette, with measured surface variation.
        material.onBeforeCompile = shader => {
          shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = mix(diffuse, diffuseColor.rgb, 0.18);');
        };
        material.customProgramCacheKey = () => 'campus-light-stone-v1';
      } else material.color.lerp(new THREE.Color('#ffffff'),.45);
      material.userData.surfaceLoaded = true; material.needsUpdate = true;
    }
    // Shared procedural textures may still be used by an untagged object.
    root.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        for (const value of Object.values(material)) if (value instanceof THREE.Texture) superseded.delete(value);
      }
    });
    superseded.forEach(texture => texture.dispose());
  }));
  return {ready,cancel:()=>{cancelled=true;}};
}
