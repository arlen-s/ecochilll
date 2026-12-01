import * as THREE from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export class CameraMotion {
  mode: 'manual' | 'focus' | 'tour' = 'manual';
  focus() { this.mode = 'focus'; }
  interact() { this.mode = 'manual'; }
  setTour(enabled: boolean) { this.mode = enabled ? 'tour' : 'manual'; }
  shouldMove(reduced: boolean) { return this.mode === 'focus' || (this.mode === 'tour' && !reduced); }
}
export const getResponsivePreset = (preset: {position: THREE.Vector3;target: THREE.Vector3}, aspect: number, focus: string) => {
  const factor = THREE.MathUtils.clamp((1.45 - aspect) / .55, 0, 1);
  const offset = preset.position.clone().sub(preset.target).multiplyScalar(1 + factor * (focus === 'overview' ? 1.15 : .18));
  return { position: preset.target.clone().add(offset), target: preset.target.clone() };
};
export function createCameraRig(camera: THREE.PerspectiveCamera, controls: OrbitControls) {
  const motion = new CameraMotion();
  const destination = camera.position.clone();
  const target = controls.target.clone();
  const offset = new THREE.Vector3();
  const interaction = () => motion.interact();
  controls.addEventListener('start', interaction);
  return {
    motion,
    focus(point: THREE.Vector3, distance = 55, aspect = camera.aspect, direction?: THREE.Vector3) {
      target.copy(point);
      const fit = Math.max(1, Math.min(1.9, 1.45 / Math.max(aspect, .3)));
      destination.copy(point).add((direction ? offset.copy(direction) : offset.set(.9, .85, 1.1)).normalize().multiplyScalar(distance * fit));
      motion.focus();
    },
    zoom(factor: number) {
      target.copy(controls.target);
      destination.copy(camera.position).sub(target).multiplyScalar(factor);
      destination.clampLength(controls.minDistance, controls.maxDistance).add(target);
      motion.focus();
    },
    update(delta: number, reduced: boolean) {
      if (motion.mode === 'focus') {
        const a = reduced ? 1 : 1 - Math.exp(-delta * 5);
        camera.position.lerp(destination, a); controls.target.lerp(target, a);
        if (camera.position.distanceToSquared(destination) < .001 && controls.target.distanceToSquared(target) < .001) motion.interact();
      } else if (motion.mode === 'tour' && !reduced) {
        offset.copy(camera.position).sub(controls.target).applyAxisAngle(THREE.Object3D.DEFAULT_UP, delta * .045);
        camera.position.copy(controls.target).add(offset);
      }
      controls.update();
    },
    dispose() { controls.removeEventListener('start', interaction); },
  };
}
