import * as THREE from 'three';
import {
  createTerrainDetailTexture,
  createAncientStoneTexture,
  createBronzeMetalTexture,
  createSoftGlowTexture,
} from './textures.js';

export const WORLD_RADIUS = 135;
export const WATER_LEVEL = -1.35;

export const LANDMARKS = [
  { name: "Suncrest Overlook", subtitle: "Upper Highlands", x: 0, z: 34, radius: 22 },
  { name: "Whispering Brook", subtitle: "Azure Basin", x: -34, z: -2, radius: 22 },
  { name: "Aether Spire", subtitle: "Resonant Outcrop", x: 46, z: -14, radius: 20 },
  { name: "Sentinel Ruins", subtitle: "Forgotten Sanctum", x: -4, z: -56, radius: 26 },
  { name: "Titan's Watch", subtitle: "Cliffside Crest", x: 38, z: 42, radius: 20 },
];

export const TIME_PRESETS = {
  morning: {
    label: 'Morning',
    sunDir: new THREE.Vector3(0.55, 0.36, -0.75).normalize(),
    zenithColor: new THREE.Color('#2d6cb5'),
    horizonColor: new THREE.Color('#d9e9f5'),
    sunsetTint: new THREE.Color('#ffd3a1'),
    fogColor: new THREE.Color('#b8d6ea'),
    fogDensity: 0.0044,
    sunColor: new THREE.Color('#fff2d6'),
    sunIntensity: 2.35,
    hemiSky: new THREE.Color('#9cd1ff'),
    hemiGround: new THREE.Color('#4a6642'),
    hemiIntensity: 1.05,
    exposure: 1.08,
    waterDeep: new THREE.Color('#135373'),
    waterShallow: new THREE.Color('#3ca8b8'),
  },
  noon: {
    label: 'High Noon',
    sunDir: new THREE.Vector3(0.28, 0.82, -0.5).normalize(),
    zenithColor: new THREE.Color('#1d65c2'),
    horizonColor: new THREE.Color('#bfe3f7'),
    sunsetTint: new THREE.Color('#ffffff'),
    fogColor: new THREE.Color('#b7ddee'),
    fogDensity: 0.0038,
    sunColor: new THREE.Color('#fffdf5'),
    sunIntensity: 2.5,
    hemiSky: new THREE.Color('#b5e2ff'),
    hemiGround: new THREE.Color('#5a754c'),
    hemiIntensity: 1.15,
    exposure: 1.05,
    waterDeep: new THREE.Color('#0f5e88'),
    waterShallow: new THREE.Color('#3ec0c9'),
  },
  dusk: {
    label: 'Amber Dusk',
    sunDir: new THREE.Vector3(-0.62, 0.16, -0.77).normalize(),
    zenithColor: new THREE.Color('#243866'),
    horizonColor: new THREE.Color('#e89970'),
    sunsetTint: new THREE.Color('#ffaa66'),
    fogColor: new THREE.Color('#be8a7b'),
    fogDensity: 0.0049,
    sunColor: new THREE.Color('#ffb578'),
    sunIntensity: 2.15,
    hemiSky: new THREE.Color('#f0a27e'),
    hemiGround: new THREE.Color('#353f34'),
    hemiIntensity: 0.85,
    exposure: 1.02,
    waterDeep: new THREE.Color('#1a3954'),
    waterShallow: new THREE.Color('#4a7f8c'),
  },
};

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth deterministic heightmap shared by terrain, grass, props, and physics.
export function getTerrainHeight(x, z) {
  const dist = Math.hypot(x, z);

  // Rolling highland meadows
  let h =
    Math.sin(x * 0.032) * Math.cos(z * 0.028) * 3.8 +
    Math.sin(x * 0.07 + 1.3) * Math.sin(z * 0.065) * 1.45 +
    Math.cos((x + z) * 0.022) * 2.1;

  // Gently flatten the starting overlook at (0, 34)
  const startDist = Math.hypot(x - 0, z - 34);
  const startFlat = Math.exp(-(startDist * startDist) / 420);
  h = h * (1 - startFlat * 0.72) + 3.4 * startFlat;

  // Carve a sweeping winding river valley through the western/central plain
  const riverCenterX = -26 + Math.sin(z * 0.045) * 16;
  const riverWidth = 10.5 + Math.sin(z * 0.09) * 2.2;
  const rd = Math.abs(x - riverCenterX);
  if (rd < riverWidth + 14) {
    const t = Math.max(0, 1 - rd / (riverWidth + 14));
    const smooth = t * t * (3 - 2 * t);
    h -= smooth * 6.2;
  }

  // Broad raised plateau around the Sentinel Ruins at (-4, -56)
  const ruinDist = Math.hypot(x + 4, z + 56);
  const ruinFlat = Math.exp(-(ruinDist * ruinDist) / 720);
  h = h * (1 - ruinFlat * 0.85) + 2.2 * ruinFlat;

  // Elevated crystal hill at Aether Spire (46, -14)
  const spireDist = Math.hypot(x - 46, z + 14);
  const spireHill = Math.exp(-(spireDist * spireDist) / 520);
  h += spireHill * 5.2;

  // Outer mountain rim enclosing the playable basin naturally
  if (dist > 82) {
    const rim = Math.min(1, (dist - 82) / 52);
    h += rim * rim * 28 + Math.sin(Math.atan2(z, x) * 9) * rim * 4.5;
  }

  return h;
}

export function getTerrainNormal(x, z) {
  const e = 0.6;
  const hL = getTerrainHeight(x - e, z);
  const hR = getTerrainHeight(x + e, z);
  const hD = getTerrainHeight(x, z - e);
  const hU = getTerrainHeight(x, z + e);
  return new THREE.Vector3(hL - hR, 2 * e, hD - hU).normalize();
}

export function createWorld(scene, quality = 'high') {
  const rng = seededRandom(20261223);
  const detailTex = createTerrainDetailTexture();
  const stoneTex = createAncientStoneTexture();
  const bronzeTex = createBronzeMetalTexture();
  const glowTex = createSoftGlowTexture('#ffffff', 'rgba(130, 232, 255, 0.55)');

  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const colliders = []; // { x, z, r }
  const animatedRefs = {
    grassUniforms: null,
    waterUniforms: null,
    skyUniforms: null,
    floatingIslands: [],
    titanRings: [],
    crystals: [],
    pollen: null,
    beacon: null,
    sunLight: null,
    hemiLight: null,
  };

  // --- Lights ---
  const hemiLight = new THREE.HemisphereLight('#9cd1ff', '#4a6642', 1.05);
  scene.add(hemiLight);
  animatedRefs.hemiLight = hemiLight;

  const sunLight = new THREE.DirectionalLight('#fff2d6', 2.35);
  sunLight.position.set(85, 62, -110);
  sunLight.castShadow = true;
  const shadowSize = quality === 'low' ? 1024 : 2048;
  sunLight.shadow.mapSize.set(shadowSize, shadowSize);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 320;
  const sc = 88;
  sunLight.shadow.camera.left = -sc;
  sunLight.shadow.camera.right = sc;
  sunLight.shadow.camera.top = sc;
  sunLight.shadow.camera.bottom = -sc;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.04;
  scene.add(sunLight);
  animatedRefs.sunLight = sunLight;

  // Cool rim fill light from opposite side for depth
  const fillLight = new THREE.DirectionalLight('#7cc2ff', 0.48);
  fillLight.position.set(-70, 35, 90);
  scene.add(fillLight);

  // --- 1. Custom GLSL Sky Dome ---
  const skyUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: TIME_PRESETS.morning.sunDir.clone() },
    uZenithColor: { value: TIME_PRESETS.morning.zenithColor.clone() },
    uHorizonColor: { value: TIME_PRESETS.morning.horizonColor.clone() },
    uSunsetTint: { value: TIME_PRESETS.morning.sunsetTint.clone() },
  };
  animatedRefs.skyUniforms = skyUniforms;

  const skyGeo = new THREE.SphereGeometry(420, 36, 24);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uZenithColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunsetTint;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float amp = 0.5;
        for (int i = 0; i < 4; i++) {
          v += amp * noise(p);
          p *= 2.06;
          amp *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float elev = clamp(dir.y, 0.0, 1.0);
        vec3 sky = mix(uHorizonColor, uZenithColor, pow(elev, 0.58));

        // Sun halo & warm Mie scatter
        float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
        sky += uSunsetTint * pow(sunAmt, 5.0) * 0.42;
        sky += vec3(1.0, 0.96, 0.85) * pow(sunAmt, 96.0) * 0.95;
        sky += vec3(1.0, 0.99, 0.94) * smoothstep(0.9985, 0.9996, sunAmt) * 2.2;

        // Sweeping painted clouds
        if (dir.y > 0.02) {
          vec2 uv = dir.xz / (dir.y + 0.16) * 1.45;
          uv += vec2(uTime * 0.012, uTime * 0.005);
          float c = fbm(uv);
          float c2 = fbm(uv * 1.9 - vec2(uTime * 0.008, 0.0));
          float cloudMask = smoothstep(0.46, 0.78, c * 0.7 + c2 * 0.3);
          float horizonFade = smoothstep(0.02, 0.24, dir.y);
          vec3 cloudCol = mix(vec3(0.95, 0.97, 1.0), uSunsetTint, 0.28 + pow(sunAmt, 2.0) * 0.45);
          float lit = smoothstep(0.4, 0.85, c2);
          cloudCol = mix(cloudCol * 0.78, cloudCol * 1.08, lit);
          sky = mix(sky, cloudCol, cloudMask * horizonFade * 0.72);
        }

        // Soft below-horizon sea of clouds
        if (dir.y < 0.0) {
          sky = mix(uHorizonColor, uZenithColor * 0.55, clamp(-dir.y * 2.2, 0.0, 1.0));
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  worldGroup.add(skyMesh);

  // --- 2. High-Resolution Rolling Terrain ---
  const segs = quality === 'low' ? 120 : 170;
  const terrainGeo = new THREE.PlaneGeometry(WORLD_RADIUS * 2.15, WORLD_RADIUS * 2.15, segs, segs);
  terrainGeo.rotateX(-Math.PI / 2);

  const pos = terrainGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cMeadow = new THREE.Color('#4f8f3b');
  const cLush = new THREE.Color('#397a32');
  const cGoldGrass = new THREE.Color('#7ca341');
  const cRock = new THREE.Color('#6f706b');
  const cSand = new THREE.Color('#c2b28b');
  const cPath = new THREE.Color('#9c8e72');
  const tmpColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getTerrainHeight(x, z);
    pos.setY(i, y);

    const n = getTerrainNormal(x, z);
    const slope = 1 - n.y;
    const noiseVal = Math.sin(x * 0.11) * Math.cos(z * 0.09) * 0.5 + 0.5;

    tmpColor.copy(cMeadow).lerp(cLush, noiseVal * 0.65);
    if (y > 2.6 && slope < 0.28) {
      tmpColor.lerp(cGoldGrass, Math.min(1, (y - 2.6) / 6.0) * 0.55);
    }

    // Winding stone footpath from Overlook (0,34) toward Sentinel Ruins (-4,-56)
    const pathCenterX = Math.sin(z * 0.055) * 6.5 - 1.5;
    const inPathZ = z < 38 && z > -58;
    if (inPathZ && Math.abs(x - pathCenterX) < 3.4) {
      const pt = 1 - Math.abs(x - pathCenterX) / 3.4;
      tmpColor.lerp(cPath, pt * 0.65);
    }

    // Sandy shoreline near water level
    if (y < WATER_LEVEL + 1.45) {
      const st = Math.max(0, Math.min(1, 1 - (y - (WATER_LEVEL - 0.6)) / 2.1));
      tmpColor.lerp(cSand, st * 0.85);
    }

    // Exposed highland rock on steeper slopes & high rim
    if (slope > 0.18 || y > 10) {
      const rt = Math.max(
        Math.min(1, (slope - 0.18) / 0.25),
        Math.min(1, Math.max(0, (y - 10) / 14))
      );
      tmpColor.lerp(cRock, rt);
    }

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: detailTex,
    roughness: 0.92,
    metalness: 0.02,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  worldGroup.add(terrainMesh);

  // --- 3. Animated Shimmering Alpine River Water ---
  const waterUniforms = {
    uTime: { value: 0 },
    uDeepColor: { value: TIME_PRESETS.morning.waterDeep.clone() },
    uShallowColor: { value: TIME_PRESETS.morning.waterShallow.clone() },
    uSunDir: { value: TIME_PRESETS.morning.sunDir.clone() },
    uSunColor: { value: TIME_PRESETS.morning.sunColor.clone() },
  };
  animatedRefs.waterUniforms = waterUniforms;

  const waterGeo = new THREE.PlaneGeometry(WORLD_RADIUS * 1.9, WORLD_RADIUS * 1.9, 64, 64);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    transparent: true,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWave;
      void main() {
        vec3 p = position;
        float w = sin(p.x * 0.22 + uTime * 1.4) * 0.08 + cos(p.z * 0.19 - uTime * 1.1) * 0.07;
        p.y += w;
        vWave = w;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      varying vec3 vWorldPos;
      varying float vWave;

      void main() {
        vec2 uv = vWorldPos.xz;
        float n1 = sin(uv.x * 0.55 + uTime * 1.6) * cos(uv.y * 0.48 - uTime * 1.2);
        float n2 = sin(uv.x * 1.1 - uTime * 2.1 + uv.y * 0.7) * 0.5;
        vec3 normal = normalize(vec3((n1 + n2) * 0.12, 1.0, (n1 - n2) * 0.12));

        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 3.2);

        vec3 col = mix(uDeepColor, uShallowColor, 0.35 + vWave * 2.5 + fresnel * 0.5);

        // Specular sun sparkle
        vec3 halfDir = normalize(normalize(uSunDir) + viewDir);
        float spec = pow(max(dot(normal, halfDir), 0.0), 72.0);
        col += uSunColor * spec * 1.45;

        // Subtle shimmering caustic lines
        float caustic = smoothstep(0.68, 0.96, sin(uv.x * 0.8 + uTime * 0.9) * sin(uv.y * 0.9 - uTime * 0.7));
        col += vec3(0.45, 0.88, 0.98) * caustic * 0.18;

        // Distance atmospheric blend
        float dist = length(vWorldPos.xz);
        float alpha = mix(0.76, 0.92, fresnel) * smoothstep(130.0, 95.0, dist);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = WATER_LEVEL;
  worldGroup.add(waterMesh);

  // --- 4. Instanced Wind-Swaying Grass Blades & Wildflowers ---
  const grassCount = quality === 'low' ? 3500 : quality === 'medium' ? 6500 : 10500;
  const bladeGeo = new THREE.PlaneGeometry(0.24, 0.92, 1, 2);
  bladeGeo.translate(0, 0.46, 0);
  // Taper tip to a point
  const bp = bladeGeo.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const py = bp.getY(i);
    if (py > 0.8) bp.setX(i, 0);
    else if (py > 0.35) bp.setX(i, bp.getX(i) * 0.62);
  }
  bladeGeo.computeVertexNormals();

  const grassUniforms = {
    uTime: { value: 0 },
    uSunColor: { value: TIME_PRESETS.morning.sunColor.clone() },
  };
  animatedRefs.grassUniforms = grassUniforms;

  const grassMat = new THREE.ShaderMaterial({
    uniforms: grassUniforms,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute vec3 aColor;
      varying vec3 vColor;
      varying float vHeight;
      void main() {
        vColor = aColor;
        vHeight = position.y;
        vec3 p = position;
        vec4 instWorld = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float sway = sin(uTime * 2.1 + instWorld.x * 0.19 + instWorld.z * 0.16) * 0.24
                   + sin(uTime * 3.7 + instWorld.x * 0.41) * 0.08;
        p.x += sway * (p.y * p.y);
        p.z += sway * 0.45 * (p.y * p.y);
        vec4 worldPos = instanceMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunColor;
      varying vec3 vColor;
      varying float vHeight;
      void main() {
        vec3 root = vColor * 0.56;
        vec3 tip = vColor * 1.28 + uSunColor * 0.12;
        vec3 col = mix(root, tip, clamp(vHeight * 1.05, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const grassInst = new THREE.InstancedMesh(bladeGeo, grassMat, grassCount);
  const aColor = new Float32Array(grassCount * 3);
  const dummy = new THREE.Object3D();
  const gColA = new THREE.Color('#479438');
  const gColB = new THREE.Color('#80b543');
  const gColC = new THREE.Color('#357834');

  let placed = 0;
  let attempts = 0;
  while (placed < grassCount && attempts < grassCount * 4) {
    attempts++;
    const angle = rng() * Math.PI * 2;
    const radius = Math.pow(rng(), 0.62) * 86;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = getTerrainHeight(x, z);
    if (y < WATER_LEVEL + 0.55 || y > 9.5) continue;
    const n = getTerrainNormal(x, z);
    if (n.y < 0.86) continue;
    // Keep footpath mostly clear
    const pathX = Math.sin(z * 0.055) * 6.5 - 1.5;
    if (z < 36 && z > -56 && Math.abs(x - pathX) < 2.2) continue;

    dummy.position.set(x, y - 0.06, z);
    dummy.rotation.set(0, rng() * Math.PI * 2, (rng() - 0.5) * 0.18);
    const s = 0.7 + rng() * 0.85;
    dummy.scale.set(s, s * (0.85 + rng() * 0.65), s);
    dummy.updateMatrix();
    grassInst.setMatrixAt(placed, dummy.matrix);

    const mix = rng();
    tmpColor.copy(gColA).lerp(mix > 0.5 ? gColB : gColC, rng() * 0.9);
    aColor[placed * 3] = tmpColor.r;
    aColor[placed * 3 + 1] = tmpColor.g;
    aColor[placed * 3 + 2] = tmpColor.b;
    placed++;
  }
  grassInst.count = placed;
  bladeGeo.setAttribute('aColor', new THREE.InstancedBufferAttribute(aColor, 3));
  worldGroup.add(grassInst);

  // Wildflower specks
  const flowerCount = quality === 'low' ? 180 : 420;
  const flowerGeo = new THREE.OctahedronGeometry(0.16, 0);
  const flowerMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const flowerInst = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  const fPalette = [
    new THREE.Color('#fff7d1'),
    new THREE.Color('#ffe066'),
    new THREE.Color('#7bd7ff'),
    new THREE.Color('#ffb5c8'),
  ];
  let fPlaced = 0;
  for (let i = 0; i < flowerCount * 3 && fPlaced < flowerCount; i++) {
    const a = rng() * Math.PI * 2;
    const r = 6 + rng() * 72;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const y = getTerrainHeight(x, z);
    if (y < WATER_LEVEL + 0.8 || y > 8) continue;
    dummy.position.set(x, y + 0.35 + rng() * 0.25, z);
    dummy.rotation.set(rng(), rng(), rng());
    const s = 0.65 + rng() * 0.7;
    dummy.scale.set(s, s * 0.6, s);
    dummy.updateMatrix();
    flowerInst.setMatrixAt(fPlaced, dummy.matrix);
    flowerInst.setColorAt(fPlaced, fPalette[Math.floor(rng() * fPalette.length)]);
    fPlaced++;
  }
  flowerInst.count = fPlaced;
  if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
  worldGroup.add(flowerInst);

  // --- 5. Stylized Highland Breeze/Pine Trees ---
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c4230', roughness: 0.92 });
  const canopyMats = [
    new THREE.MeshStandardMaterial({ color: '#2b6b3a', roughness: 0.82 }),
    new THREE.MeshStandardMaterial({ color: '#398042', roughness: 0.8 }),
    new THREE.MeshStandardMaterial({ color: '#4d9646', roughness: 0.78 }),
  ];

  function addTree(x, z, scale = 1) {
    const y = getTerrainHeight(x, z);
    if (y < WATER_LEVEL + 0.7 || y > 13) return;
    const g = new THREE.Group();
    g.position.set(x, y - 0.15, z);

    const trunkH = 2.9 * scale;
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18 * scale, 0.34 * scale, trunkH, 7),
      trunkMat
    );
    trunk.position.y = trunkH / 2;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    g.add(trunk);

    const layers = 3 + Math.floor(rng() * 2);
    for (let i = 0; i < layers; i++) {
      const r = (2.15 - i * 0.42) * scale;
      const ch = (1.9 - i * 0.16) * scale;
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(r, ch, 8),
        canopyMats[(i + Math.floor(rng() * 3)) % canopyMats.length]
      );
      cone.position.y = trunkH * 0.7 + i * 1.15 * scale;
      cone.rotation.y = rng() * Math.PI;
      cone.castShadow = true;
      cone.receiveShadow = true;
      g.add(cone);
    }

    worldGroup.add(g);
    colliders.push({ x, z, r: 0.8 * scale });
  }

  // Hand-curated framing groves so the vista toward the Titan stays wide open
  const treeCount = quality === 'low' ? 42 : 68;
  for (let i = 0; i < treeCount; i++) {
    const a = rng() * Math.PI * 2;
    const r = 18 + rng() * 68;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    // Keep sightline corridor from Overlook (0,34) toward Ruins (-4,-56) & Titan open
    if (Math.abs(x) < 12 && z > -60 && z < 44) continue;
    // Keep ruins arena clear
    if (Math.hypot(x + 4, z + 56) < 20) continue;
    // Keep spire hilltop clear
    if (Math.hypot(x - 46, z + 14) < 11) continue;
    addTree(x, z, 0.85 + rng() * 0.85);
  }

  // --- 6. Ancient Ruin Arches, Pillars & Sentinel Sanctum ---
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    roughness: 0.86,
    metalness: 0.08,
  });

  function addRuinArch(x, z, rotY, scale = 1) {
    const y = getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y - 0.3, z);
    g.rotation.y = rotY;

    const pillarGeo = new THREE.BoxGeometry(1.4 * scale, 7.2 * scale, 1.4 * scale);
    const left = new THREE.Mesh(pillarGeo, stoneMat);
    left.position.set(-3.2 * scale, 3.6 * scale, 0);
    left.castShadow = true;
    left.receiveShadow = true;
    const right = left.clone();
    right.position.x = 3.2 * scale;
    g.add(left, right);

    const lintel = new THREE.Mesh(
      new THREE.BoxGeometry(8.8 * scale, 1.35 * scale, 1.9 * scale),
      stoneMat
    );
    lintel.position.set(0, 7.6 * scale, 0);
    lintel.castShadow = true;
    lintel.receiveShadow = true;
    g.add(lintel);

    worldGroup.add(g);
    colliders.push({ x: x + Math.cos(rotY) * (-3.2 * scale), z: z - Math.sin(rotY) * (-3.2 * scale), r: 1.0 * scale });
    colliders.push({ x: x + Math.cos(rotY) * (3.2 * scale), z: z - Math.sin(rotY) * (3.2 * scale), r: 1.0 * scale });
  }

  // Dramatic framing arch near overlook
  addRuinArch(0, 14, 0, 1.25);

  // Ring of ancient pillars at Sentinel Ruins (-4, -56)
  const sanctumCenter = new THREE.Vector3(-4, getTerrainHeight(-4, -56), -56);
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(13.5, 15.2, 0.9, 16), stoneMat);
  dais.position.set(sanctumCenter.x, sanctumCenter.y - 0.15, sanctumCenter.z);
  dais.receiveShadow = true;
  worldGroup.add(dais);

  // Glowing Aether rune ring on the dais
  const runeRing = new THREE.Mesh(
    new THREE.RingGeometry(8.6, 9.15, 48),
    new THREE.MeshBasicMaterial({
      color: '#4de8ff',
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    })
  );
  runeRing.rotation.x = -Math.PI / 2;
  runeRing.position.set(sanctumCenter.x, sanctumCenter.y + 0.34, sanctumCenter.z);
  worldGroup.add(runeRing);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.25;
    const px = sanctumCenter.x + Math.cos(a) * 12.2;
    const pz = sanctumCenter.z + Math.sin(a) * 12.2;
    const h = i % 2 === 0 ? 8.2 : 5.4;
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.5, h, 1.5), stoneMat);
    pillar.position.set(px, sanctumCenter.y + h / 2, pz);
    pillar.rotation.y = -a;
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    worldGroup.add(pillar);
    colliders.push({ x: px, z: pz, r: 1.0 });
  }

  // Towering light beacon at Sentinel Ruins
  const beaconMat = new THREE.MeshBasicMaterial({
    color: '#5ceeff',
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 2.2, 95, 16, 1, true), beaconMat);
  beacon.position.set(sanctumCenter.x, sanctumCenter.y + 47, sanctumCenter.z);
  worldGroup.add(beacon);
  animatedRefs.beacon = beacon;

  // --- 7. Glowing Aether Crystal Outcrops ---
  const crystalMat = new THREE.MeshStandardMaterial({
    color: '#63f0ff',
    emissive: '#1cc8ff',
    emissiveIntensity: 1.35,
    roughness: 0.12,
    metalness: 0.25,
    transparent: true,
    opacity: 0.9,
  });

  function addCrystalCluster(x, z, scale = 1) {
    const y = getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y - 0.15, z);
    for (let i = 0; i < 4; i++) {
      const ch = (2.2 + rng() * 2.8) * scale;
      const cr = (0.35 + rng() * 0.28) * scale;
      const shard = new THREE.Mesh(new THREE.ConeGeometry(cr, ch, 6), crystalMat);
      shard.position.set((rng() - 0.5) * 1.4 * scale, ch * 0.44, (rng() - 0.5) * 1.4 * scale);
      shard.rotation.set((rng() - 0.5) * 0.42, rng() * Math.PI, (rng() - 0.5) * 0.42);
      g.add(shard);
    }
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: '#4de6ff',
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    glow.scale.set(6.5 * scale, 6.5 * scale, 1);
    glow.position.y = 2.0 * scale;
    g.add(glow);
    worldGroup.add(g);
    animatedRefs.crystals.push({ group: g, glow, phase: rng() * Math.PI * 2, baseScale: 6.5 * scale });
    colliders.push({ x, z, r: 0.9 * scale });
  }

  addCrystalCluster(46, -14, 1.55); // Aether Spire landmark
  addCrystalCluster(14, 24, 0.72);
  addCrystalCluster(-18, 12, 0.85);
  addCrystalCluster(-36, -24, 0.95);
  addCrystalCluster(38, 42, 1.05);

  // --- 8. Scattered Highland Boulders ---
  const rockMat = new THREE.MeshStandardMaterial({ color: '#6b6f6a', roughness: 0.94 });
  for (let i = 0; i < 34; i++) {
    const a = rng() * Math.PI * 2;
    const r = 14 + rng() * 68;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (Math.abs(x) < 9 && z > 10 && z < 44) continue;
    const y = getTerrainHeight(x, z);
    if (y < WATER_LEVEL + 0.1) continue;
    const s = 0.7 + rng() * 1.65;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rockMat);
    rock.position.set(x, y + s * 0.15, z);
    rock.scale.set(1 + rng() * 0.6, 0.55 + rng() * 0.45, 1 + rng() * 0.5);
    rock.rotation.set(rng(), rng(), rng());
    rock.castShadow = true;
    rock.receiveShadow = true;
    worldGroup.add(rock);
    if (s > 1.2) colliders.push({ x, z, r: s * 0.9 });
  }

  // --- 9. Colossal Ancient Titan Silhouette in the Distance ---
  const bronzeMat = new THREE.MeshStandardMaterial({
    map: bronzeTex,
    color: '#6b6355',
    roughness: 0.68,
    metalness: 0.42,
  });
  const titanGlowMat = new THREE.MeshBasicMaterial({
    color: '#52e8ff',
    transparent: true,
    opacity: 0.82,
  });

  const titan = new THREE.Group();
  titan.position.set(8, -14, -182);

  // Monumental angled torso/shoulder monolith
  const torso = new THREE.Mesh(new THREE.BoxGeometry(36, 98, 22), bronzeMat);
  torso.position.set(0, 48, 0);
  torso.rotation.z = 0.08;
  titan.add(torso);

  // Sweeping crest wings reminiscent of a mythical guardian titan
  const wingGeo = new THREE.ConeGeometry(16, 86, 4);
  const leftWing = new THREE.Mesh(wingGeo, bronzeMat);
  leftWing.position.set(-28, 72, -6);
  leftWing.rotation.z = 0.52;
  leftWing.scale.set(0.55, 1, 0.38);
  titan.add(leftWing);

  const rightWing = leftWing.clone();
  rightWing.position.x = 30;
  rightWing.rotation.z = -0.46;
  titan.add(rightWing);

  // Crowned head & glowing visor slit
  const head = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 11, 18, 6), bronzeMat);
  head.position.set(-4, 102, 2);
  titan.add(head);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(11, 2.2, 2), titanGlowMat);
  visor.position.set(-4, 102, 11.4);
  titan.add(visor);

  // Reaching colossal arm arching toward the sky
  const arm = new THREE.Mesh(new THREE.BoxGeometry(13, 74, 13), bronzeMat);
  arm.position.set(-34, 86, 26);
  arm.rotation.set(0.32, 0.12, -0.58);
  titan.add(arm);

  // Orbiting Aether halo rings around the Titan's chest core
  const halo1 = new THREE.Mesh(new THREE.TorusGeometry(28, 0.65, 8, 64), titanGlowMat);
  halo1.position.set(-2, 76, 12);
  halo1.rotation.set(0.25, 0.15, 0);
  titan.add(halo1);

  const halo2 = new THREE.Mesh(
    new THREE.TorusGeometry(39, 0.4, 8, 64),
    new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: 0.62 })
  );
  halo2.position.set(-2, 76, 12);
  halo2.rotation.set(-0.4, 0.25, 0.3);
  titan.add(halo2);

  animatedRefs.titanRings.push(halo1, halo2);
  worldGroup.add(titan);

  // --- 10. Floating Sky Islands ---
  const islandCoords = [
    { x: -68, y: 44, z: -115, s: 1.5 },
    { x: 74, y: 52, z: -102, s: 1.25 },
    { x: -92, y: 56, z: -48, s: 0.95 },
    { x: 86, y: 38, z: -32, s: 0.85 },
  ];
  islandCoords.forEach((ic, idx) => {
    const ig = new THREE.Group();
    ig.position.set(ic.x, ic.y, ic.z);
    const rockBottom = new THREE.Mesh(
      new THREE.ConeGeometry(9 * ic.s, 15 * ic.s, 7),
      rockMat
    );
    rockBottom.rotation.x = Math.PI;
    rockBottom.position.y = -7.5 * ic.s;
    ig.add(rockBottom);
    const topCap = new THREE.Mesh(
      new THREE.CylinderGeometry(9.4 * ic.s, 8.6 * ic.s, 2.2 * ic.s, 7),
      canopyMats[1]
    );
    ig.add(topCap);
    // Tiny glowing crystal spire on each island
    const sp = new THREE.Mesh(new THREE.ConeGeometry(1.1 * ic.s, 7 * ic.s, 5), crystalMat);
    sp.position.y = 4 * ic.s;
    ig.add(sp);
    worldGroup.add(ig);
    animatedRefs.floatingIslands.push({ group: ig, baseY: ic.y, phase: idx * 1.7 });
  });

  // --- 11. Drifting Golden Pollen / Aether Motes ---
  const moteCount = quality === 'low' ? 160 : 320;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (rng() - 0.5) * 140;
    motePos[i * 3 + 1] = 1 + rng() * 18;
    motePos[i * 3 + 2] = (rng() - 0.5) * 140;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    size: 0.45,
    map: glowTex,
    color: '#fff3c4',
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const pollen = new THREE.Points(moteGeo, moteMat);
  worldGroup.add(pollen);
  animatedRefs.pollen = pollen;

  function applyTimePreset(presetKey, renderer) {
    const p = TIME_PRESETS[presetKey] || TIME_PRESETS.morning;
    skyUniforms.uSunDir.value.copy(p.sunDir);
    skyUniforms.uZenithColor.value.copy(p.zenithColor);
    skyUniforms.uHorizonColor.value.copy(p.horizonColor);
    skyUniforms.uSunsetTint.value.copy(p.sunsetTint);

    waterUniforms.uDeepColor.value.copy(p.waterDeep);
    waterUniforms.uShallowColor.value.copy(p.waterShallow);
    waterUniforms.uSunDir.value.copy(p.sunDir);
    waterUniforms.uSunColor.value.copy(p.sunColor);

    grassUniforms.uSunColor.value.copy(p.sunColor);

    sunLight.position.copy(p.sunDir).multiplyScalar(145);
    sunLight.color.copy(p.sunColor);
    sunLight.intensity = p.sunIntensity;

    hemiLight.color.copy(p.hemiSky);
    hemiLight.groundColor.copy(p.hemiGround);
    hemiLight.intensity = p.hemiIntensity;

    scene.fog = new THREE.FogExp2(p.fogColor.getHex(), p.fogDensity);
    if (renderer) renderer.toneMappingExposure = p.exposure;
  }

  function update(time, dt) {
    skyUniforms.uTime.value = time;
    waterUniforms.uTime.value = time;
    grassUniforms.uTime.value = time;

    animatedRefs.titanRings[0].rotation.z += dt * 0.28;
    animatedRefs.titanRings[1].rotation.z -= dt * 0.18;

    animatedRefs.floatingIslands.forEach((fi) => {
      fi.group.position.y = fi.baseY + Math.sin(time * 0.45 + fi.phase) * 1.4;
      fi.group.rotation.y += dt * 0.03;
    });

    animatedRefs.crystals.forEach((c) => {
      const pulse = 1 + Math.sin(time * 2.2 + c.phase) * 0.16;
      c.glow.scale.set(c.baseScale * pulse, c.baseScale * pulse, 1);
    });

    if (beacon) {
      beacon.material.opacity = 0.11 + Math.sin(time * 1.8) * 0.04;
    }

    if (pollen) {
      pollen.rotation.y += dt * 0.015;
      pollen.position.y = Math.sin(time * 0.6) * 0.6;
    }
  }

  return {
    colliders,
    update,
    applyTimePreset,
    getTerrainHeight,
    setGrassVisible: (v) => (grassInst.visible = v),
  };
}
