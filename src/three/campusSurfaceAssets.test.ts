import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { loadCampusSurfaceAssets } from './campusSurfaceAssets';

function fixture() {
  const root = new THREE.Group();
  const fallback = new THREE.Texture();
  const material = new THREE.MeshStandardMaterial({map:fallback});
  material.userData.campusSurface = 'stone';
  root.add(new THREE.Mesh(new THREE.BoxGeometry(),material));
  return {root,material,fallback};
}

describe('local PBR material loading',()=>{
  it('keeps the fallback when any required map fails and releases partial results',async()=>{
    const {root,material,fallback}=fixture();
    const textures: THREE.Texture[]=[];
    const disposals: ReturnType<typeof vi.fn>[]=[];
    const loader=loadCampusSurfaceAssets(root,async url=>{
      if(url.includes('normal'))throw new Error('missing local map');
      const texture=new THREE.Texture();const disposed=vi.fn();texture.addEventListener('dispose',disposed);
      textures.push(texture);disposals.push(disposed);return texture;
    });
    await loader.ready;
    expect(material.map).toBe(fallback);
    expect(disposals.length).toBeGreaterThan(0);
    expect(disposals.every(disposed=>disposed.mock.calls.length===1)).toBe(true);
  });
  it('does not attach late textures to a scene that was already destroyed',async()=>{
    const {root,material,fallback}=fixture();
    const resolve: Array<(t:THREE.Texture)=>void>=[];
    const loader=loadCampusSurfaceAssets(root,()=>new Promise(r=>resolve.push(r)));
    loader.cancel();
    const disposed=vi.fn();
    resolve.forEach(r=>{const t=new THREE.Texture();t.addEventListener('dispose',disposed);r(t);});
    await loader.ready;
    expect(material.map).toBe(fallback);
    expect(disposed).toHaveBeenCalledTimes(resolve.length);
  });
});
