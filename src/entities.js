import * as THREE from 'three';

export function createHeroModel() {
  const root = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: '#f2ccb0', roughness: 0.7 });
  const hairMat = new THREE.MeshStandardMaterial({ color: '#c48f45', roughness: 0.65 });
  const tunicMat = new THREE.MeshStandardMaterial({ color: '#26344a', roughness: 0.58, metalness: 0.12 });
  const crimsonMat = new THREE.MeshStandardMaterial({ color: '#b83232', roughness: 0.5, metalness: 0.1 });
  const armorMat = new THREE.MeshStandardMaterial({ color: '#d4c398', roughness: 0.32, metalness: 0.68 });
  const bootMat = new THREE.MeshStandardMaterial({ color: '#3b2e26', roughness: 0.72 });

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.88, 0.42), tunicMat);
  torso.position.y = 1.38;
  torso.castShadow = true;
  root.add(torso);

  // Chest harness & gold trim
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.34, 0.46), crimsonMat);
  chest.position.y = 1.56;
  chest.castShadow = true;
  root.add(chest);

  const buckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), armorMat);
  buckle.position.set(0, 1.56, 0.25);
  root.add(buckle);

  // Shoulder pauldrons
  const pauldronGeo = new THREE.SphereGeometry(0.22, 8, 6);
  const pL = new THREE.Mesh(pauldronGeo, armorMat);
  pL.position.set(-0.46, 1.72, 0);
  pL.scale.set(1.1, 0.72, 1);
  pL.castShadow = true;
  const pR = pL.clone();
  pR.position.x = 0.46;
  root.add(pL, pR);

  // Head & stylized hair
  const headGroup = new THREE.Group();
  headGroup.position.y = 2.08;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 12, 10), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.295, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
  hairCap.position.set(0, 0.04, -0.03);
  headGroup.add(hairCap);

  // Spiky JRPG hair crest
  const spikeGeo = new THREE.ConeGeometry(0.1, 0.32, 5);
  for (let i = -2; i <= 2; i++) {
    const sp = new THREE.Mesh(spikeGeo, hairMat);
    sp.position.set(i * 0.1, 0.22, -0.04 + Math.abs(i) * -0.03);
    sp.rotation.set(-0.55, 0, -i * 0.28);
    headGroup.add(sp);
  }
  root.add(headGroup);

  // Flowing scarf/cape behind torso
  const scarfGeo = new THREE.PlaneGeometry(0.56, 1.35, 2, 6);
  scarfGeo.translate(0, -0.675, 0);
  const scarfMat = new THREE.MeshStandardMaterial({
    color: '#c93434',
    roughness: 0.6,
    side: THREE.DoubleSide,
  });
  const scarf = new THREE.Mesh(scarfGeo, scarfMat);
  scarf.position.set(0, 1.76, -0.24);
  scarf.rotation.x = 0.22;
  scarf.castShadow = true;
  root.add(scarf);

  // Legs
  const legGeo = new THREE.BoxGeometry(0.24, 0.78, 0.26);
  legGeo.translate(0, -0.39, 0);
  const legL = new THREE.Mesh(legGeo, bootMat);
  legL.position.set(-0.18, 0.96, 0);
  legL.castShadow = true;
  const legR = new THREE.Mesh(legGeo, bootMat);
  legR.position.set(0.18, 0.96, 0);
  legR.castShadow = true;
  root.add(legL, legR);

  // Arms
  const armGeo = new THREE.BoxGeometry(0.2, 0.68, 0.2);
  armGeo.translate(0, -0.32, 0);
  const armL = new THREE.Group();
  armL.position.set(-0.48, 1.66, 0);
  const armLMesh = new THREE.Mesh(armGeo, tunicMat);
  armLMesh.castShadow = true;
  armL.add(armLMesh);

  const armR = new THREE.Group();
  armR.position.set(0.48, 1.66, 0);
  const armRMesh = new THREE.Mesh(armGeo, tunicMat);
  armRMesh.castShadow = true;
  armR.add(armRMesh);

  // Iconic Glowing Aether Relic Blade
  const swordPivot = new THREE.Group();
  swordPivot.position.set(0.05, -0.62, 0.14);
  swordPivot.rotation.set(Math.PI * 0.36, 0, -0.15);

  const bladeCoreMat = new THREE.MeshStandardMaterial({
    color: '#66f2ff',
    emissive: '#18c8ff',
    emissiveIntensity: 1.85,
    roughness: 0.15,
    metalness: 0.4,
  });
  const hiltMat = new THREE.MeshStandardMaterial({
    color: '#b83232',
    roughness: 0.38,
    metalness: 0.55,
  });

  // Hilt & circular energy ring guard
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.5, 8), bootMat);
  grip.position.y = -0.12;
  swordPivot.add(grip);

  const guardRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.055, 8, 20), hiltMat);
  guardRing.position.set(0, 0.28, 0);
  guardRing.rotation.y = Math.PI / 2;
  swordPivot.add(guardRing);

  const guardCore = new THREE.Mesh(new THREE.CircleGeometry(0.18, 16), bladeCoreMat);
  guardCore.position.set(0, 0.28, 0);
  guardCore.rotation.y = Math.PI / 2;
  guardCore.material = bladeCoreMat.clone();
  guardCore.material.side = THREE.DoubleSide;
  swordPivot.add(guardCore);

  // Long luminous blade split frame
  const spineL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.85, 0.09), hiltMat);
  spineL.position.set(0, 1.38, 0.12);
  spineL.castShadow = true;
  const spineR = spineL.clone();
  spineR.position.z = -0.12;
  swordPivot.add(spineL, spineR);

  const beam = new THREE.Mesh(new THREE.BoxGeometry(0.045, 2.05, 0.2), bladeCoreMat);
  beam.position.set(0, 1.5, 0);
  swordPivot.add(beam);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.45, 4), bladeCoreMat);
  tip.position.set(0, 2.68, 0);
  tip.rotation.y = Math.PI / 4;
  tip.scale.set(0.32, 1, 1);
  swordPivot.add(tip);

  armR.add(swordPivot);
  root.add(armL, armR);

  // 3D Slash Arc Trail attached to hero root (flashes on attacks & Arts)
  const arcGeo = new THREE.RingGeometry(1.7, 3.25, 28, 1, -Math.PI * 0.65, Math.PI * 1.3);
  const arcMat = new THREE.MeshBasicMaterial({
    color: '#63f0ff',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const slashArc = new THREE.Mesh(arcGeo, arcMat);
  slashArc.rotation.x = -Math.PI / 2;
  slashArc.position.y = 1.45;
  root.add(slashArc);

  return {
    root,
    legL,
    legR,
    armL,
    armR,
    swordPivot,
    scarf,
    bladeCoreMat,
    slashArc,
    baseScarfPos: scarfGeo.attributes.position.array.slice(),
  };
}

export function createCompanionModel() {
  const root = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: '#f3cfb6', roughness: 0.7 });
  const cloakMat = new THREE.MeshStandardMaterial({ color: '#2b8f8c', roughness: 0.55 });
  const ivoryMat = new THREE.MeshStandardMaterial({ color: '#e9e4d3', roughness: 0.5 });
  const hairMat = new THREE.MeshStandardMaterial({ color: '#dfe8f2', roughness: 0.6 });
  const orbMat = new THREE.MeshStandardMaterial({
    color: '#88ffd4',
    emissive: '#35e8a6',
    emissiveIntensity: 1.7,
  });

  const robe = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.35, 10), cloakMat);
  robe.position.y = 0.88;
  robe.castShadow = true;
  root.add(robe);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.65, 0.34), ivoryMat);
  torso.position.y = 1.45;
  torso.castShadow = true;
  root.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), skinMat);
  head.position.y = 2.0;
  head.castShadow = true;
  root.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.265, 10, 8), hairMat);
  hair.position.set(0, 2.04, -0.05);
  hair.scale.set(1, 1.08, 1.12);
  root.add(hair);

  // Floating Aether healing orb / catalyst
  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), orbMat);
  orb.position.set(0.68, 1.85, 0.25);
  root.add(orb);

  // Soft ground heal aura ring
  const aura = new THREE.Mesh(
    new THREE.RingGeometry(1.1, 3.8, 36),
    new THREE.MeshBasicMaterial({
      color: '#5dffb8',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = 0.14;
  root.add(aura);

  return { root, orb, aura, auraTimer: 0 };
}

export function createEnemyModel(kind) {
  const root = new THREE.Group();
  let radius = 1.2;
  let height = 2.0;

  if (kind === 'strider') {
    radius = 1.1;
    height = 2.1;
    const bodyMat = new THREE.MeshStandardMaterial({ color: '#4d7a44', roughness: 0.65 });
    const crestMat = new THREE.MeshStandardMaterial({
      color: '#ffbe4f',
      emissive: '#d47b16',
      emissiveIntensity: 0.85,
      roughness: 0.4,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 1.55), bodyMat);
    body.position.y = 1.05;
    body.castShadow = true;
    root.add(body);

    const head = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.95, 6), bodyMat);
    head.position.set(0, 1.45, 0.95);
    head.rotation.x = Math.PI * 0.42;
    head.castShadow = true;
    root.add(head);

    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.72, 4), crestMat);
    crest.position.set(0, 1.72, 0.55);
    crest.rotation.x = -0.35;
    root.add(crest);

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1.25, 5), bodyMat);
    tail.position.set(0, 1.12, -1.2);
    tail.rotation.x = -Math.PI * 0.45;
    root.add(tail);

    // Legs
    const legMat = new THREE.MeshStandardMaterial({ color: '#33522d', roughness: 0.7 });
    const legGeo = new THREE.BoxGeometry(0.22, 0.82, 0.28);
    [[-0.36, 0.42], [0.36, 0.42], [-0.36, -0.45], [0.36, -0.45]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(lx, 0.42, lz);
      leg.castShadow = true;
      root.add(leg);
    });
  } else if (kind === 'stag') {
    radius = 1.45;
    height = 3.2;
    const hideMat = new THREE.MeshStandardMaterial({ color: '#2b4c63', roughness: 0.55 });
    const antlerMat = new THREE.MeshStandardMaterial({
      color: '#73f5ff',
      emissive: '#1cc8ff',
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 2.2), hideMat);
    body.position.y = 1.6;
    body.castShadow = true;
    root.add(body);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.42, 1.25, 8), hideMat);
    neck.position.set(0, 2.35, 0.95);
    neck.rotation.x = 0.28;
    neck.castShadow = true;
    root.add(neck);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.5, 0.88), hideMat);
    head.position.set(0, 2.9, 1.28);
    head.castShadow = true;
    root.add(head);

    // Glowing crystal antlers
    [-1, 1].forEach((side) => {
      const antler = new THREE.Mesh(new THREE.ConeGeometry(0.11, 1.45, 5), antlerMat);
      antler.position.set(side * 0.42, 3.55, 1.15);
      antler.rotation.set(-0.22, 0, -side * 0.48);
      root.add(antler);
      const branch = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.72, 5), antlerMat);
      branch.position.set(side * 0.68, 3.5, 1.32);
      branch.rotation.set(0.35, 0, -side * 0.85);
      root.add(branch);
    });

    const legGeo = new THREE.BoxGeometry(0.24, 1.25, 0.26);
    [[-0.42, 0.75], [0.42, 0.75], [-0.42, -0.75], [0.42, -0.75]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, hideMat);
      leg.position.set(lx, 0.62, lz);
      leg.castShadow = true;
      root.add(leg);
    });
  } else {
    // Towering Mechanical Construct ("Valkyr Sentinel")
    radius = 2.4;
    height = 5.4;
    const armorMat = new THREE.MeshStandardMaterial({
      color: '#4a433b',
      roughness: 0.35,
      metalness: 0.78,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#c9a45c',
      roughness: 0.28,
      metalness: 0.82,
    });
    const coreMat = new THREE.MeshStandardMaterial({
      color: '#ff6b4a',
      emissive: '#ff3b24',
      emissiveIntensity: 1.9,
      roughness: 0.15,
    });

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 0.95, 2.5, 6), armorMat);
    torso.position.y = 3.15;
    torso.castShadow = true;
    root.add(torso);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 1), coreMat);
    core.position.set(0, 3.3, 1.1);
    root.add(core);

    const coreRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.09, 8, 28), goldMat);
    coreRing.position.set(0, 3.3, 1.1);
    root.add(coreRing);
    root.userData.coreRing = coreRing;

    const head = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.75, 1.1), goldMat);
    head.position.set(0, 4.75, 0.2);
    head.castShadow = true;
    root.add(head);

    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.18, 0.16), coreMat);
    eye.position.set(0, 4.75, 0.75);
    root.add(eye);

    // Floating wing pylons
    [-1, 1].forEach((side) => {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.8, 1.3), armorMat);
      pylon.position.set(side * 2.15, 4.15, -0.4);
      pylon.rotation.z = -side * 0.28;
      pylon.castShadow = true;
      root.add(pylon);
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.45, 3.2, 4), goldMat);
      blade.position.set(side * 2.25, 2.1, 0.45);
      blade.rotation.x = Math.PI * 0.88;
      root.add(blade);
    });

    const legGeo = new THREE.BoxGeometry(0.68, 2.1, 0.75);
    [-0.82, 0.82].forEach((lx) => {
      const leg = new THREE.Mesh(legGeo, armorMat);
      leg.position.set(lx, 1.05, 0);
      leg.castShadow = true;
      root.add(leg);
    });
  }

  // Telegraph ring (expands when enemy prepares an attack)
  const teleRing = new THREE.Mesh(
    new THREE.RingGeometry(radius * 1.15, radius * 1.4, 32),
    new THREE.MeshBasicMaterial({
      color: '#ff4a4a',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  teleRing.rotation.x = -Math.PI / 2;
  teleRing.position.y = 0.16;
  root.add(teleRing);

  return { root, radius, height, teleRing };
}

export class ParticlePool {
  constructor(scene, maxCount = 260) {
    this.particles = [];
    this.group = new THREE.Group();
    scene.add(this.group);

    const geo = new THREE.OctahedronGeometry(0.14, 0);
    for (let i = 0; i < maxCount; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        gravity: 0,
        scale: 1,
      });
    }
    this.cursor = 0;
  }

  burst(origin, color, count = 16, speed = 7, scale = 1, gravity = -12) {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.cursor];
      this.cursor = (this.cursor + 1) % this.particles.length;

      p.mesh.position.copy(origin);
      p.mesh.material.color.set(color);
      p.mesh.material.opacity = 1;
      p.mesh.visible = true;
      p.scale = scale * (0.6 + Math.random() * 0.9);
      p.mesh.scale.setScalar(p.scale);

      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.85;
      const sp = speed * (0.35 + Math.random() * 0.85);
      p.vel.set(
        Math.sin(phi) * Math.cos(theta) * sp,
        Math.cos(phi) * sp * 0.9 + 1.8,
        Math.sin(phi) * Math.sin(theta) * sp
      );
      p.maxLife = 0.35 + Math.random() * 0.45;
      p.life = p.maxLife;
      p.gravity = gravity;
    }
  }

  ring(origin, color, count = 24, radiusSpeed = 10) {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.cursor];
      this.cursor = (this.cursor + 1) % this.particles.length;
      const a = (i / count) * Math.PI * 2;
      p.mesh.position.copy(origin);
      p.mesh.material.color.set(color);
      p.mesh.material.opacity = 1;
      p.mesh.visible = true;
      p.scale = 1.45;
      p.mesh.scale.setScalar(p.scale);
      p.vel.set(Math.cos(a) * radiusSpeed, 0.8 + Math.random() * 1.4, Math.sin(a) * radiusSpeed);
      p.maxLife = 0.55;
      p.life = 0.55;
      p.gravity = -1.5;
    }
  }

  update(dt) {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.vel.y += p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      const t = p.life / p.maxLife;
      p.mesh.material.opacity = t;
      p.mesh.scale.setScalar(p.scale * (0.4 + t * 0.7));
      p.mesh.rotation.x += dt * 5;
      p.mesh.rotation.y += dt * 4;
    }
  }
}
