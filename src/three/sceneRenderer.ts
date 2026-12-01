import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { SSAOPass } from 'three/examples/jsm/postprocessing/SSAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { SceneSettings } from './sceneState';

/** Contact shading adds depth to architecture; basic quality keeps a single render pass. */
export function createSceneRenderer(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  const beauty = new RenderPass(scene, camera);
  const occlusion = new SSAOPass(scene, camera, 1, 1, 16);
  occlusion.kernelRadius = 1.2;
  occlusion.minDistance = .004;
  occlusion.maxDistance = .018;
  // Transparent thermal layers and invisible picking volumes must not become solid AO blockers.
  const transparentMeshes: THREE.Mesh[] = [];
  scene.traverse(object => {
    if (object instanceof THREE.Mesh) {
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      if (materials.some(material => material.transparent && material.opacity < .95)) transparentMeshes.push(object);
    }
  });
  const renderOcclusion = occlusion.render.bind(occlusion);
  occlusion.render = (renderer, writeBuffer, readBuffer, deltaTime, maskActive) => {
    const hidden = transparentMeshes.filter(mesh => mesh.visible);
    hidden.forEach(mesh => { mesh.visible = false; });
    try { renderOcclusion(renderer, writeBuffer, readBuffer, deltaTime, maskActive); }
    finally { hidden.forEach(mesh => { mesh.visible = true; }); }
  };
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), .22, .3, 1.3);
  const output = new OutputPass();
  composer.addPass(beauty); composer.addPass(occlusion); composer.addPass(bloom); composer.addPass(output);
  let quality: SceneSettings['quality'] = 'balanced';
  renderer.info.autoReset = false;
  return {
    resize(width: number, height: number, nextQuality: SceneSettings['quality']) {
      quality = nextQuality;
      if (quality === 'basic') {
        composer.setPixelRatio(1); composer.setSize(1, 1); occlusion.setSize(1, 1);
        return;
      }
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(width, height);
      const scale = quality === 'high' ? .75 : .5;
      occlusion.setSize(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
    },
    render() {
      renderer.info.reset();
      if (quality === 'basic') renderer.render(scene, camera);
      else {
        // Insets can change without a canvas resize when a panel is opened.
        occlusion.ssaoMaterial.uniforms.cameraProjectionMatrix.value.copy(camera.projectionMatrix);
        occlusion.ssaoMaterial.uniforms.cameraInverseProjectionMatrix.value.copy(camera.projectionMatrixInverse);
        composer.render();
      }
    },
    dispose() {
      beauty.dispose();
      occlusion.dispose();
      // Three r177's SSAOPass teardown omits these two owned resources.
      occlusion.ssaoMaterial.dispose(); occlusion.noiseTexture.dispose();
      bloom.dispose();
      // Three r177 also leaves the bloom luminance filter allocated.
      bloom.materialHighPassFilter.dispose();
      output.dispose(); composer.dispose();
    },
  };
}
