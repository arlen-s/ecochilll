import * as THREE from 'three';

/** Small deterministic textures work in WebGL and headless scene tests alike. */
export function createGroundTexture(paving = false) {
  const size = 128; const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
    const random = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    const grain = random - Math.floor(random);
    const cloud = Math.sin(x / size * Math.PI * 8 + Math.sin(y / size * Math.PI * 6)) * Math.cos(y / size * Math.PI * 4);
    const joint = paving && (x % 32 < 1 || y % 32 < 1) ? 0.76 : 1;
    const value = Math.round((paving ? 214 + grain * 24 : 181 + cloud * 22 + grain * 30) * joint);
    data.set([value, value, value, 255], (y * size + x) * 4);
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(paving ? 6 : 12, paving ? 6 : 12);
  texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true; texture.needsUpdate = true;
  return texture;
}

export function createContactShadowMaterial(opacity = 0.24) {
  const size = 32; const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
    const radius = Math.hypot((x + 0.5 - size / 2) / (size / 2), (y + 0.5 - size / 2) / (size / 2));
    data.set([0, 0, 0, Math.round(Math.max(0, 1 - radius) ** 1.5 * 255)], (y * size + x) * 4);
  }
  const map = new THREE.DataTexture(data, size, size, THREE.RGBAFormat); map.magFilter = THREE.LinearFilter; map.needsUpdate = true;
  return new THREE.MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, toneMapped: false });
}

/** Rounded six-point leaves with a shallow fold, shared by all foliage instances. */
export function createLeafClusterGeometry() {
  const vertices: number[] = [], colors: number[] = [];
  const random = (n: number) => { const v = Math.sin(n * 127.1 + 13.7) * 43758.5453; return v - Math.floor(v); };
  const transform = new THREE.Matrix4(), rotation = new THREE.Quaternion();
  const outline = [[0,-.9,.10],[-.39,-.32,0],[-.36,.35,.02],[0,.9,.12],[.36,.35,.02],[.39,-.32,0]];
  const triangles = [0,1,2,0,2,3,0,3,4,0,4,5];
  for (let i = 0; i < 24; i += 1) {
    const y = 1 - 2 * (i + .5) / 24, angle = i * 2.39996;
    const r = Math.sqrt(1 - y * y) * (.55 + random(i) * .4);
    const center = new THREE.Vector3(Math.cos(angle) * r, y * .85, Math.sin(angle) * r);
    rotation.setFromEuler(new THREE.Euler(random(i + 3) * 3, angle, random(i + 7) * 3));
    const size = .29 + random(i + 19) * .16;
    transform.compose(center, rotation, new THREE.Vector3(size, size, size));
    const tint = new THREE.Color().setHSL(.22 + random(i + 31) * .035, .18 + random(i + 41) * .12, .42 + random(i + 53) * .16);
    for (const index of triangles) {
      const xyz = outline[index];
      const v = new THREE.Vector3(xyz[0], xyz[1], xyz[2]).applyMatrix4(transform);
      vertices.push(v.x, v.y, v.z); colors.push(tint.r, tint.g, tint.b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals(); geometry.computeBoundingSphere();
  return geometry;
}

/** Outdoor sky radiance for glass reflections; no business or sensor data. */
export function createOutdoorReflection() {
  const width = 512, height = 256, data = new Float32Array(width * height * 4);
  const zenith = new THREE.Color('#6c91b4'), horizon = new THREE.Color('#c9d4d9'), earth = new THREE.Color('#414b3d');
  const color = new THREE.Color();
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const v = y / height, u = x / width;
    if (v < .5) color.copy(zenith).lerp(horizon, Math.pow(v * 2, 2));
    else color.copy(horizon).lerp(earth, Math.min(1, (v - .5) * 12));
    const skyline = .47 + .028 * Math.sin(u * 87) + .016 * Math.sin(u * 193);
    if (v > skyline && v < .58) color.multiplyScalar(.48 + .14 * Math.sin(Math.floor(u * 89) * 7));
    const sun = Math.exp(-((u - .72) ** 2 + (v - .27) ** 2) / .0012) * 4;
    data.set([color.r + sun, color.g + sun * .84, color.b + sun * .62, 1], (y * width + x) * 4);
  }
  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType);
  texture.mapping = THREE.EquirectangularReflectionMapping; texture.needsUpdate = true;
  return texture;
}
