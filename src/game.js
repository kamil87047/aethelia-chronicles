import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import { createWorld, getTerrainHeight, LANDMARKS, WATER_LEVEL, TIME_PRESETS } from './world.js';
import { createHeroModel, createCompanionModel, createEnemyModel, ParticlePool } from './entities.js';
import { sound } from './audio.js';

const ARTS_CONFIG = [
  {
    id: 'rift',
    key: '1',
    name: 'Rift Slash',
    desc: 'High damage • Back bonus',
    cooldown: 6.5,
    range: 6.4,
    mult: 2.35,
    color: '#4de8ff',
    bonusPos: 'back',
  },
  {
    id: 'edge',
    key: '2',
    name: 'Aether Edge',
    desc: 'Side bonus • Inflicts Break',
    cooldown: 7.5,
    range: 6.6,
    mult: 1.75,
    color: '#6ec0ff',
    bonusPos: 'side',
    inflicts: 'break',
  },
  {
    id: 'crash',
    key: '3',
    name: 'Titan Crash',
    desc: 'Topples Broken foes',
    cooldown: 9.0,
    range: 6.5,
    mult: 2.05,
    color: '#ffd166',
    inflicts: 'topple',
  },
  {
    id: 'solace',
    key: '4',
    name: 'Solace Pulse',
    desc: 'Restore HP • Swift step',
    cooldown: 11.5,
    range: 0,
    mult: 0,
    color: '#5effb6',
    isHeal: true,
  },
];

const ENEMY_TEMPLATES = {
  strider: { name: 'Meadow Strider', level: 2, maxHp: 170, atk: 12, speed: 5.2, xp: 45, aggroRange: 13 },
  stag: { name: 'Aether Stag', level: 4, maxHp: 340, atk: 20, speed: 5.8, xp: 95, aggroRange: 15 },
  sentinel: { name: 'Valkyr Sentinel', level: 7, maxHp: 980, atk: 34, speed: 3.8, xp: 320, aggroRange: 21, isBoss: true },
};

const SPAWN_POINTS = [
  { kind: 'strider', x: 6, z: 10 },
  { kind: 'strider', x: -8, z: 6 },
  { kind: 'strider', x: 18, z: 18 },
  { kind: 'strider', x: -12, z: -12 },
  { kind: 'stag', x: 24, z: -8 },
  { kind: 'stag', x: 42, z: -18 },
  { kind: 'stag', x: -15, z: -28 },
  { kind: 'stag', x: 12, z: -32 },
  { kind: 'sentinel', x: -4, z: -56 },
];

export class AetheliaGame {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.ui = ui;

    this.state = 'title'; // 'title' | 'playing' | 'paused' | 'defeat'
    this.quality = 'high';
    this.timePreset = 'morning';
    this.elapsed = 0;
    this.hitstop = 0;
    this.shake = 0;

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // Scene & Camera
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.25, 600);

    // World
    this.world = createWorld(this.scene, this.quality);
    this.world.applyTimePreset(this.timePreset, this.renderer);

    // Post-processing Bloom
    this.composer = null;
    this.bloomPass = null;
    this._setupPostProcessing();

    // Particles
    this.particles = new ParticlePool(this.scene, 280);

    // Hero
    this.heroModel = createHeroModel();
    this.scene.add(this.heroModel.root);
    const startY = getTerrainHeight(0, 34);
    this.player = {
      pos: new THREE.Vector3(0, startY, 34),
      vel: new THREE.Vector3(),
      yaw: Math.PI, // Facing north toward the ruins & colossal Titan!
      grounded: true,
      level: 1,
      xp: 0,
      xpNext: 100,
      hp: 260,
      maxHp: 260,
      atk: 24,
      speedBuff: 0,
      talent: 30, // 0..100 for Aegis Nova
      comboStep: 0,
      attackTimer: 0,
      swingAnim: 0,
      slashColor: '#63f0ff',
      engaged: false,
      hurtFlash: 0,
    };
    this.heroModel.root.position.copy(this.player.pos);
    this.heroModel.root.rotation.y = this.player.yaw;

    // Companion (Lyra)
    this.compModel = createCompanionModel();
    this.scene.add(this.compModel.root);
    this.companion = {
      pos: new THREE.Vector3(2.8, getTerrainHeight(2.8, 35.5), 35.5),
      yaw: Math.PI,
      hp: 220,
      maxHp: 220,
      healCooldown: 0,
      atkCooldown: 0,
    };
    this.compModel.root.position.copy(this.companion.pos);

    // Target Lock Ring in world space
    this.lockRing = new THREE.Mesh(
      new THREE.RingGeometry(1.4, 1.72, 36),
      new THREE.MeshBasicMaterial({
        color: '#ffd166',
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.lockRing.rotation.x = -Math.PI / 2;
    this.lockRing.visible = false;
    this.scene.add(this.lockRing);

    // Enemies
    this.enemies = [];
    this.target = null;
    this._spawnAllEnemies();

    // Arts state
    this.arts = ARTS_CONFIG.map((a) => ({ ...a, cdRemaining: 0 }));

    // Landmarks discovery
    this.discovered = new Set();
    this.currentLandmark = null;

    // Camera orbit state
    this.camYaw = Math.PI; // Behind player looking north toward Titan
    this.camPitch = 0.34;
    this.camDist = 9.2;
    this.isDragging = false;
    this.dragMoved = false;
    this.lastMouse = { x: 0, y: 0 };

    // Input state
    this.keys = new Set();
    this._bindEvents();

    // Floating damage numbers
    this.popups = [];

    // Minimap static background cache
    this.minimapBg = null;
    this._bakeMinimapBg();

    // Start loop
    this.lastTime = performance.now();
    this.hudTick = 0;
    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  _setupPostProcessing() {
    try {
      const composer = new EffectComposer(this.renderer);
      composer.addPass(new RenderPass(this.scene, this.camera));
      const bloom = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        0.34,
        0.55,
        0.84
      );
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
      this.composer = composer;
      this.bloomPass = bloom;
    } catch {
      this.composer = null;
      this.bloomPass = null;
    }
  }

  _spawnEnemy(spawn) {
    const tpl = ENEMY_TEMPLATES[spawn.kind];
    const model = createEnemyModel(spawn.kind);
    const y = getTerrainHeight(spawn.x, spawn.z);
    model.root.position.set(spawn.x, y, spawn.z);
    this.scene.add(model.root);

    this.enemies.push({
      kind: spawn.kind,
      name: tpl.name,
      level: tpl.level,
      isBoss: !!tpl.isBoss,
      home: new THREE.Vector3(spawn.x, y, spawn.z),
      pos: new THREE.Vector3(spawn.x, y, spawn.z),
      yaw: Math.random() * Math.PI * 2,
      hp: tpl.maxHp,
      maxHp: tpl.maxHp,
      atk: tpl.atk,
      speed: tpl.speed,
      xp: tpl.xp,
      aggroRange: tpl.aggroRange,
      model,
      alive: true,
      respawnTimer: 0,
      aggro: false,
      atkTimer: 1.5 + Math.random(),
      telegraphTimer: 0,
      breakTimer: 0,
      toppleTimer: 0,
      wanderTarget: new THREE.Vector3(spawn.x, y, spawn.z),
      wanderTimer: 2 + Math.random() * 4,
      hitFlash: 0,
    });
  }

  _spawnAllEnemies() {
    SPAWN_POINTS.forEach((sp) => this._spawnEnemy(sp));
  }

  _bindEvents() {
    window.addEventListener('resize', () => this._onResize());

    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(k)) {
        e.preventDefault();
      }
      this.keys.add(k);

      if (this.state !== 'playing') return;

      if (k === 'tab') this.cycleTarget();
      else if (k === '1') this.useArt(0);
      else if (k === '2') this.useArt(1);
      else if (k === '3') this.useArt(2);
      else if (k === '4') this.useArt(3);
      else if (k === '5' || k === 'q') this.useTalentArt();
      else if (k === 'f') this.triggerManualStrike();
      else if (k === 't') this.cycleTimeOfDay();
      else if (k === 'escape') this.togglePause();
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (this.state !== 'playing') return;
      this.isDragging = true;
      this.dragMoved = false;
      this.lastMouse = { x: e.clientX, y: e.clientY };
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.isDragging || this.state !== 'playing') return;
      const dx = e.clientX - this.lastMouse.x;
      const dy = e.clientY - this.lastMouse.y;
      if (Math.hypot(dx, dy) > 3) this.dragMoved = true;
      this.camYaw -= dx * 0.0055;
      this.camPitch = Math.max(0.08, Math.min(1.08, this.camPitch + dy * 0.0045));
      this.lastMouse = { x: e.clientX, y: e.clientY };
    });

    window.addEventListener('mouseup', (e) => {
      if (this.isDragging && !this.dragMoved && this.state === 'playing' && e.button === 0) {
        this._tryPickEnemy(e.clientX, e.clientY);
      }
      this.isDragging = false;
    });

    this.canvas.addEventListener('wheel', (e) => {
      if (this.state !== 'playing') return;
      this.camDist = Math.max(4.8, Math.min(18, this.camDist + e.deltaY * 0.01));
    }, { passive: true });
  }

  _tryPickEnemy(clientX, clientY) {
    const ndc = new THREE.Vector2(
      (clientX / window.innerWidth) * 2 - 1,
      -(clientY / window.innerHeight) * 2 + 1
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    let picked = null;
    let bestDist = Infinity;
    for (const en of this.enemies) {
      if (!en.alive) continue;
      const center = en.pos.clone().add(new THREE.Vector3(0, en.model.height * 0.5, 0));
      const d = ray.ray.distanceToPoint(center);
      if (d < en.model.radius * 1.45) {
        const camD = center.distanceTo(this.camera.position);
        if (camD < bestDist) {
          bestDist = camD;
          picked = en;
        }
      }
    }
    if (picked) {
      this.setTarget(picked);
      this.player.engaged = true;
    } else {
      this.triggerManualStrike();
    }
  }

  _onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) this.composer.setSize(w, h);
    if (this.bloomPass) this.bloomPass.setSize(w, h);
  }

  startGame() {
    sound.init();
    sound.resume();
    this.state = 'playing';
    this.camYaw = this.player.yaw;
    this.camPitch = 0.34;
    this.camDist = 9.2;
    this.ui.onStateChange('playing');
    sound.playLandmark();
    this._showLandmarkToast('Suncrest Overlook', 'Upper Highlands');
    this.discovered.add('Suncrest Overlook');
  }

  restart() {
    this.player.pos.set(0, getTerrainHeight(0, 34), 34);
    this.player.vel.set(0, 0, 0);
    this.player.yaw = Math.PI;
    this.player.hp = this.player.maxHp;
    this.player.engaged = false;
    this.companion.hp = this.companion.maxHp;
    this.companion.pos.set(2.8, getTerrainHeight(2.8, 35.5), 35.5);
    this.target = null;
    this.lockRing.visible = false;
    this.arts.forEach((a) => (a.cdRemaining = 0));
    this.enemies.forEach((en) => {
      en.aggro = false;
      en.telegraphTimer = 0;
      en.breakTimer = 0;
      en.toppleTimer = 0;
      en.hp = en.maxHp;
      en.pos.copy(en.home);
      en.model.root.position.copy(en.home);
      en.model.root.rotation.z = 0;
      en.model.root.visible = true;
      en.alive = true;
    });
    this.state = 'playing';
    this.ui.onStateChange('playing');
  }

  togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.ui.onStateChange('paused');
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.ui.onStateChange('playing');
    }
  }

  setQuality(q) {
    this.quality = q;
    const pr = q === 'low' ? 1 : q === 'medium' ? Math.min(window.devicePixelRatio, 1.5) : Math.min(window.devicePixelRatio, 2);
    this.renderer.setPixelRatio(pr);
    this.world.setGrassVisible(q !== 'low');
    if (this.bloomPass) {
      this.bloomPass.enabled = q !== 'low';
    }
  }

  setTimePreset(key) {
    this.timePreset = key;
    this.world.applyTimePreset(key, this.renderer);
    this.ui.onTimeChange(key, TIME_PRESETS[key].label);
  }

  cycleTimeOfDay() {
    const order = ['morning', 'noon', 'dusk'];
    const idx = (order.indexOf(this.timePreset) + 1) % order.length;
    this.setTimePreset(order[idx]);
  }

  setTarget(en) {
    this.target = en;
    this.lockRing.visible = !!en;
    if (en) sound.playLock();
  }

  cycleTarget() {
    const candidates = this.enemies
      .filter((e) => e.alive && e.pos.distanceTo(this.player.pos) < 42)
      .sort((a, b) => a.pos.distanceTo(this.player.pos) - b.pos.distanceTo(this.player.pos));
    if (candidates.length === 0) {
      this.setTarget(null);
      return;
    }
    const idx = this.target ? candidates.indexOf(this.target) : -1;
    this.setTarget(candidates[(idx + 1) % candidates.length]);
    this.player.engaged = true;
  }

  getPositionalRelation(enemy) {
    if (!enemy) return 'front';
    const toPlayer = new THREE.Vector3().subVectors(this.player.pos, enemy.pos);
    toPlayer.y = 0;
    if (toPlayer.lengthSq() < 0.001) return 'front';
    toPlayer.normalize();
    const enemyForward = new THREE.Vector3(Math.sin(enemy.yaw), 0, Math.cos(enemy.yaw));
    const dot = enemyForward.dot(toPlayer);
    if (dot < -0.45) return 'back';
    if (dot > 0.45) return 'front';
    return 'side';
  }

  triggerManualStrike() {
    if (!this.target || !this.target.alive) {
      this.cycleTarget();
    }
    if (this.target && this.target.pos.distanceTo(this.player.pos) < 6.8) {
      this.player.engaged = true;
      if (this.player.attackTimer <= 0.15) {
        this._performAutoAttack();
      }
    } else {
      // Decorative practice swing
      this.player.swingAnim = 0.32;
      this.player.slashColor = '#63f0ff';
      sound.playSlash(1.0);
    }
  }

  _performAutoAttack() {
    const en = this.target;
    if (!en || !en.alive) return;
    this.player.comboStep = (this.player.comboStep + 1) % 3;
    const isFinisher = this.player.comboStep === 2;
    this.player.attackTimer = isFinisher ? 1.2 : 0.95;
    this.player.swingAnim = 0.32;
    this.player.slashColor = isFinisher ? '#ffe07d' : '#63f0ff';
    this.player.yaw = Math.atan2(en.pos.x - this.player.pos.x, en.pos.z - this.player.pos.z);

    sound.playSlash(isFinisher ? 0.88 : 1.05 + this.player.comboStep * 0.08);
    const dmg = Math.round(this.player.atk * (isFinisher ? 1.38 : 1.0) * (0.9 + Math.random() * 0.2));
    const crit = Math.random() < (en.toppleTimer > 0 ? 1.0 : 0.18);
    this._applyDamage(en, dmg, crit, null, isFinisher ? '#ffe07d' : '#63f0ff');
    this.player.talent = Math.min(100, this.player.talent + (isFinisher ? 16 : 11));
  }

  useArt(index) {
    if (this.state !== 'playing') return;
    const art = this.arts[index];
    if (!art || art.cdRemaining > 0) return;

    if (art.isHeal) {
      art.cdRemaining = art.cooldown;
      const healAmt = Math.round(this.player.maxHp * 0.36);
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmt);
      this.companion.hp = Math.min(this.companion.maxHp, this.companion.hp + healAmt);
      this.player.speedBuff = 6.0;
      this.compModel.auraTimer = 1.1;
      sound.playArt('heal');
      this.particles.ring(this.player.pos.clone().add(new THREE.Vector3(0, 0.8, 0)), '#5effb6', 26, 7);
      this._spawnPopup(this.player.pos.clone().add(new THREE.Vector3(0, 2.7, 0)), `+${healAmt}`, 'heal');
      return;
    }

    if (!this.target || !this.target.alive) {
      this.cycleTarget();
    }
    const en = this.target;
    if (!en || !en.alive || en.pos.distanceTo(this.player.pos) > art.range + en.model.radius) {
      this._spawnPopup(this.player.pos.clone().add(new THREE.Vector3(0, 2.8, 0)), 'OUT OF RANGE', 'meta');
      return;
    }

    art.cdRemaining = art.cooldown;
    this.player.engaged = true;
    this.player.yaw = Math.atan2(en.pos.x - this.player.pos.x, en.pos.z - this.player.pos.z);
    this.player.swingAnim = 0.42;
    this.player.slashColor = art.color;

    const posRel = this.getPositionalRelation(en);
    let bonusLabel = null;
    let mult = art.mult;
    if (art.bonusPos && posRel === art.bonusPos) {
      mult *= art.bonusPos === 'back' ? 1.8 : 1.6;
      bonusLabel = art.bonusPos === 'back' ? 'BACKSLASH!' : 'FLANK!';
    }

    let triggeredStatus = null;
    if (art.inflicts === 'break' && en.breakTimer <= 0 && en.toppleTimer <= 0) {
      en.breakTimer = 7.0;
      triggeredStatus = 'BREAK!';
      sound.playArt('break');
    } else if (art.inflicts === 'topple' && en.breakTimer > 0) {
      en.breakTimer = 0;
      en.toppleTimer = 4.6;
      en.telegraphTimer = 0;
      triggeredStatus = 'TOPPLE!';
      this.shake = 0.48;
      this.hitstop = 0.06;
      sound.playArt('topple');
      this.particles.ring(en.pos.clone().add(new THREE.Vector3(0, 0.4, 0)), '#ffd166', 32, 11);
    } else {
      sound.playArt('slash');
    }

    const dmg = Math.round(this.player.atk * mult * (0.94 + Math.random() * 0.14));
    const crit = en.toppleTimer > 0 || Math.random() < 0.24 || !!bonusLabel;
    this._applyDamage(en, dmg, crit, triggeredStatus || bonusLabel, art.color);
    this.player.talent = Math.min(100, this.player.talent + (bonusLabel ? 22 : 14));
  }

  useTalentArt() {
    if (this.state !== 'playing') return;
    if (this.player.talent < 100) return;

    this.player.talent = 0;
    this.player.swingAnim = 0.55;
    this.player.slashColor = '#ffe999';
    this.shake = 0.65;
    this.hitstop = 0.07;
    sound.playArt('nova');

    const center = this.player.pos.clone().add(new THREE.Vector3(0, 1.4, 0));
    this.particles.ring(center, '#52e8ff', 40, 15);
    this.particles.ring(center, '#ffe066', 32, 11);
    this.particles.burst(center, '#ffffff', 28, 12, 1.5, -6);
    this._spawnPopup(this.player.pos.clone().add(new THREE.Vector3(0, 3.2, 0)), 'AEGIS NOVA!', 'nova');

    const radius = 14.5;
    for (const en of this.enemies) {
      if (!en.alive) continue;
      if (en.pos.distanceTo(this.player.pos) <= radius) {
        const dmg = Math.round(this.player.atk * 4.8 * (0.95 + Math.random() * 0.15));
        this._applyDamage(en, dmg, true, en.breakTimer > 0 ? 'TOPPLE!' : null, '#ffe066');
        if (en.breakTimer > 0) {
          en.breakTimer = 0;
          en.toppleTimer = 4.5;
        }
      }
    }
  }

  _applyDamage(en, dmg, isCrit, callout, color) {
    const finalDmg = isCrit ? Math.round(dmg * 1.45) : dmg;
    en.hp -= finalDmg;
    en.aggro = true;
    en.hitFlash = 0.14;
    if (isCrit) {
      this.hitstop = Math.max(this.hitstop, 0.035);
      this.shake = Math.max(this.shake, 0.22);
    }

    sound.playHit(isCrit, !!callout);
    const hitPos = en.pos.clone().add(new THREE.Vector3(0, en.model.height * 0.55, 0));
    this.particles.burst(hitPos, color, isCrit ? 22 : 12, isCrit ? 9 : 6, isCrit ? 1.3 : 1.0);

    this._spawnPopup(hitPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.2, 0.8, 0)), `${finalDmg}`, isCrit ? 'crit' : 'normal');
    if (callout) {
      this._spawnPopup(hitPos.clone().add(new THREE.Vector3(0, 1.55, 0)), callout, 'callout');
    }

    if (en.hp <= 0) {
      this._defeatEnemy(en);
    }
  }

  _defeatEnemy(en) {
    en.alive = false;
    en.respawnTimer = en.isBoss ? 40 : 22;
    en.model.root.visible = false;
    en.aggro = false;
    en.breakTimer = 0;
    en.toppleTimer = 0;
    this.particles.burst(en.pos.clone().add(new THREE.Vector3(0, 1.4, 0)), '#63f0ff', 32, 10, 1.5, -5);
    if (this.target === en) {
      this.setTarget(null);
      this.player.engaged = false;
    }

    // Grant XP
    this.player.xp += en.xp;
    this._spawnPopup(en.pos.clone().add(new THREE.Vector3(0, 2.2, 0)), `+${en.xp} XP`, 'xp');

    while (this.player.xp >= this.player.xpNext) {
      this.player.xp -= this.player.xpNext;
      this.player.level += 1;
      this.player.xpNext = Math.round(this.player.xpNext * 1.38);
      this.player.maxHp += 55;
      this.player.hp = this.player.maxHp;
      this.player.atk += 8;
      this.companion.maxHp += 40;
      this.companion.hp = this.companion.maxHp;
      sound.playLevelUp();
      this.particles.ring(this.player.pos.clone().add(new THREE.Vector3(0, 0.6, 0)), '#ffe066', 36, 9);
      this._showLandmarkToast(`Level ${this.player.level}`, 'Strength & Aether Resonance Increased');
    }

    if (en.isBoss) {
      this._showLandmarkToast('Valkyr Sentinel Vanquished', 'Peace returns to the Forgotten Sanctum');
    }
  }

  _spawnPopup(worldPos, text, kind) {
    this.popups.push({
      worldPos,
      text,
      kind,
      life: kind === 'callout' || kind === 'nova' ? 1.15 : 0.9,
      maxLife: kind === 'callout' || kind === 'nova' ? 1.15 : 0.9,
    });
  }

  _showLandmarkToast(title, subtitle) {
    this.ui.showToast(title, subtitle);
  }

  _updatePlayer(dt) {
    const p = this.player;
    if (p.speedBuff > 0) p.speedBuff = Math.max(0, p.speedBuff - dt);
    if (p.hurtFlash > 0) p.hurtFlash = Math.max(0, p.hurtFlash - dt);

    // Camera-relative movement input
    let moveF = 0;
    let moveR = 0;
    if (this.keys.has('w') || this.keys.has('arrowup')) moveF += 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) moveF -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) moveR += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) moveR -= 1;

    const moving = moveF !== 0 || moveR !== 0;
    const isSprint = this.keys.has('shift') || p.speedBuff > 0;
    const moveSpeed = isSprint ? 13.8 : 9.2;

    if (moving) {
      const forward = new THREE.Vector3(Math.sin(this.camYaw), 0, Math.cos(this.camYaw));
      const right = new THREE.Vector3(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
      const dir = forward.multiplyScalar(moveF).add(right.multiplyScalar(moveR)).normalize();
      p.pos.x += dir.x * moveSpeed * dt;
      p.pos.z += dir.z * moveSpeed * dt;

      const targetYaw = Math.atan2(dir.x, dir.z);
      let diff = targetYaw - p.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.yaw += diff * Math.min(1, dt * 11);

      // Gentle camera follow when running straight without dragging
      if (!this.isDragging && moveF > 0 && moveR === 0 && !this.target) {
        let cDiff = targetYaw - this.camYaw;
        while (cDiff > Math.PI) cDiff -= Math.PI * 2;
        while (cDiff < -Math.PI) cDiff += Math.PI * 2;
        this.camYaw += cDiff * dt * 1.4;
      }
    }

    // World boundary clamp
    const d = Math.hypot(p.pos.x, p.pos.z);
    if (d > 82) {
      p.pos.x = (p.pos.x / d) * 82;
      p.pos.z = (p.pos.z / d) * 82;
    }

    // Simple cylinder collision push-out
    for (const col of this.world.colliders) {
      const dx = p.pos.x - col.x;
      const dz = p.pos.z - col.z;
      const dist = Math.hypot(dx, dz);
      const minD = col.r + 0.55;
      if (dist < minD && dist > 0.001) {
        p.pos.x = col.x + (dx / dist) * minD;
        p.pos.z = col.z + (dz / dist) * minD;
      }
    }

    // Jump & gravity
    if (this.keys.has(' ') && p.grounded) {
      p.vel.y = 10.5;
      p.grounded = false;
      sound.playJump();
    }
    p.vel.y -= 26 * dt;
    p.pos.y += p.vel.y * dt;

    const groundY = Math.max(WATER_LEVEL - 0.5, getTerrainHeight(p.pos.x, p.pos.z));
    if (p.pos.y <= groundY) {
      p.pos.y = groundY;
      p.vel.y = 0;
      p.grounded = true;
    }

    // Out-of-combat HP regeneration
    const anyAggro = this.enemies.some((e) => e.alive && e.aggro);
    if (!anyAggro && p.hp < p.maxHp) {
      p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.06 * dt);
    }

    // Cooldowns & Auto-attacks
    this.arts.forEach((a) => {
      if (a.cdRemaining > 0) a.cdRemaining = Math.max(0, a.cdRemaining - dt);
    });

    if (p.attackTimer > 0) p.attackTimer -= dt;
    if (this.target && this.target.alive) {
      const tDist = this.target.pos.distanceTo(p.pos);
      if (tDist < 6.0 + this.target.model.radius && (p.engaged || anyAggro)) {
        if (p.attackTimer <= 0) this._performAutoAttack();
      }
    }

    // Update Hero 3D Model animations
    const hm = this.heroModel;
    hm.root.position.copy(p.pos);
    hm.root.rotation.y = p.yaw;

    const runCycle = this.elapsed * (isSprint ? 13 : 9.5);
    if (moving && p.grounded) {
      hm.legL.rotation.x = Math.sin(runCycle) * 0.65;
      hm.legR.rotation.x = -Math.sin(runCycle) * 0.65;
      hm.armL.rotation.x = -Math.sin(runCycle) * 0.5;
      if (p.swingAnim <= 0) hm.armR.rotation.x = Math.sin(runCycle) * 0.3;
    } else {
      hm.legL.rotation.x *= 0.85;
      hm.legR.rotation.x *= 0.85;
      hm.armL.rotation.x = Math.sin(this.elapsed * 2) * 0.05;
    }

    // Sword swing animation & slash arc
    if (p.swingAnim > 0) {
      p.swingAnim -= dt;
      const t = 1 - Math.max(0, p.swingAnim / 0.38);
      hm.armR.rotation.x = -1.35 + t * 2.4;
      hm.armR.rotation.z = -0.5 + t * 1.1;
      hm.slashArc.material.color.set(p.slashColor);
      hm.slashArc.material.opacity = Math.sin(t * Math.PI) * 0.82;
      hm.slashArc.rotation.z = t * 2.2 - 1.1;
      hm.bladeCoreMat.color.set(p.slashColor);
      hm.bladeCoreMat.emissive.set(p.slashColor);
    } else {
      hm.armR.rotation.x *= 0.85;
      hm.armR.rotation.z *= 0.85;
      hm.slashArc.material.opacity = 0;
      const idleCol = p.talent >= 100 ? '#ffe066' : '#63f0ff';
      hm.bladeCoreMat.color.set(idleCol);
      hm.bladeCoreMat.emissive.set(idleCol);
    }

    // Dynamic scarf flutter
    const sp = hm.scarf.geometry.attributes.position;
    const base = hm.baseScarfPos;
    const wind = moving ? 1.8 : 0.7;
    for (let i = 0; i < sp.count; i++) {
      const by = base[i * 3 + 1];
      const factor = Math.max(0, -by / 1.35);
      sp.setZ(i, base[i * 3 + 2] - factor * (moving ? 0.65 : 0.15) + Math.sin(this.elapsed * 5.2 + by * 3.8) * 0.12 * wind * factor);
    }
    sp.needsUpdate = true;

    // Landmark discovery check
    for (const lm of LANDMARKS) {
      const ld = Math.hypot(p.pos.x - lm.x, p.pos.z - lm.z);
      if (ld < lm.radius && !this.discovered.has(lm.name)) {
        this.discovered.add(lm.name);
        sound.playLandmark();
        this._showLandmarkToast(lm.name, lm.subtitle);
        this.player.xp += 35;
      }
    }
  }

  _updateCompanion(dt) {
    const c = this.companion;
    const p = this.player;
    const followOffset = new THREE.Vector3(Math.cos(p.yaw) * 2.8, 0, -Math.sin(p.yaw) * 2.8);
    const desired = p.pos.clone().add(followOffset);
    const dx = desired.x - c.pos.x;
    const dz = desired.z - c.pos.z;
    const dist = Math.hypot(dx, dz);

    if (dist > 1.2) {
      const step = Math.min(dist, (dist > 12 ? 15 : 8.8) * dt);
      c.pos.x += (dx / dist) * step;
      c.pos.z += (dz / dist) * step;
      c.yaw = Math.atan2(dx, dz);
    }
    c.pos.y = Math.max(WATER_LEVEL - 0.3, getTerrainHeight(c.pos.x, c.pos.z));

    this.compModel.root.position.copy(c.pos);
    this.compModel.root.rotation.y = c.yaw;
    this.compModel.orb.position.y = 1.85 + Math.sin(this.elapsed * 3.2) * 0.18;
    this.compModel.orb.rotation.y += dt * 1.8;

    if (this.compModel.auraTimer > 0) {
      this.compModel.auraTimer -= dt;
      this.compModel.aura.material.opacity = Math.max(0, this.compModel.auraTimer * 0.7);
      const s = 1 + (1.1 - this.compModel.auraTimer) * 0.8;
      this.compModel.aura.scale.set(s, s, 1);
    } else {
      this.compModel.aura.material.opacity = 0;
    }

    // Companion heal AI
    if (c.healCooldown > 0) c.healCooldown -= dt;
    if (p.hp < p.maxHp * 0.58 && c.healCooldown <= 0) {
      c.healCooldown = 12.0;
      const heal = Math.round(p.maxHp * 0.25);
      p.hp = Math.min(p.maxHp, p.hp + heal);
      this.compModel.auraTimer = 1.1;
      sound.playArt('heal');
      this._spawnPopup(p.pos.clone().add(new THREE.Vector3(0, 2.7, 0)), `+${heal}`, 'heal');
    }

    // Companion support chip damage
    if (c.atkCooldown > 0) c.atkCooldown -= dt;
    if (this.target && this.target.alive && p.engaged && c.atkCooldown <= 0) {
      c.atkCooldown = 2.4;
      const dmg = Math.round(p.atk * 0.45);
      this.target.hp -= dmg;
      this.particles.burst(
        this.target.pos.clone().add(new THREE.Vector3(0, this.target.model.height * 0.6, 0)),
        '#73ffd1',
        6,
        4.5,
        0.8
      );
      if (this.target.hp <= 0) this._defeatEnemy(this.target);
    }
  }

  _updateEnemies(dt) {
    const p = this.player;
    for (const en of this.enemies) {
      if (!en.alive) {
        en.respawnTimer -= dt;
        if (en.respawnTimer <= 0) {
          en.alive = true;
          en.hp = en.maxHp;
          en.pos.copy(en.home);
          en.model.root.position.copy(en.home);
          en.model.root.rotation.z = 0;
          en.model.root.visible = true;
          en.aggro = false;
        }
        continue;
      }

      if (en.breakTimer > 0) en.breakTimer = Math.max(0, en.breakTimer - dt);
      if (en.hitFlash > 0) en.hitFlash -= dt;

      if (en.model.root.userData.coreRing) {
        en.model.root.userData.coreRing.rotation.z += dt * 1.4;
      }

      // Toppled state: knocked onto side, stunned
      if (en.toppleTimer > 0) {
        en.toppleTimer = Math.max(0, en.toppleTimer - dt);
        en.model.root.rotation.z = THREE.MathUtils.lerp(en.model.root.rotation.z, Math.PI * 0.45, dt * 9);
        en.model.teleRing.material.opacity = 0;
        continue;
      } else {
        en.model.root.rotation.z = THREE.MathUtils.lerp(en.model.root.rotation.z, 0, dt * 8);
      }

      const distToPlayer = en.pos.distanceTo(p.pos);
      if (!en.aggro && distToPlayer < en.aggroRange && this.state === 'playing') {
        en.aggro = true;
      }
      if (en.aggro && distToPlayer > en.aggroRange * 2.2) {
        en.aggro = false;
        en.telegraphTimer = 0;
      }

      if (en.aggro && this.state === 'playing') {
        const dx = p.pos.x - en.pos.x;
        const dz = p.pos.z - en.pos.z;
        en.yaw = Math.atan2(dx, dz);

        const attackRange = en.model.radius + 2.6;
        if (en.telegraphTimer > 0) {
          en.telegraphTimer -= dt;
          const pulse = 1 + (1 - en.telegraphTimer / 0.85) * 0.35;
          en.model.teleRing.scale.set(pulse, pulse, 1);
          en.model.teleRing.material.opacity = 0.75;
          if (en.telegraphTimer <= 0) {
            en.model.teleRing.material.opacity = 0;
            if (distToPlayer < attackRange + 1.8) {
              const dmg = Math.round(en.atk * (0.88 + Math.random() * 0.24));
              p.hp = Math.max(0, p.hp - dmg);
              p.hurtFlash = 0.3;
              this.shake = Math.max(this.shake, 0.28);
              sound.playPlayerHurt();
              this._spawnPopup(p.pos.clone().add(new THREE.Vector3(0, 2.3, 0)), `-${dmg}`, 'hurt');
              if (p.hp <= 0) {
                this.state = 'defeat';
                this.ui.onStateChange('defeat');
              }
            }
          }
        } else {
          en.model.teleRing.material.opacity = 0;
          if (distToPlayer > attackRange) {
            const move = en.speed * dt;
            en.pos.x += (dx / distToPlayer) * move;
            en.pos.z += (dz / distToPlayer) * move;
          } else {
            en.atkTimer -= dt;
            if (en.atkTimer <= 0) {
              en.atkTimer = en.isBoss ? 2.6 : 2.3 + Math.random() * 0.6;
              en.telegraphTimer = 0.85;
            }
          }
        }
      } else {
        // Peaceful patrol near home (stay on dry land)
        en.wanderTimer -= dt;
        if (en.wanderTimer <= 0) {
          en.wanderTimer = 3.5 + Math.random() * 4;
          for (let attempt = 0; attempt < 5; attempt++) {
            const a = Math.random() * Math.PI * 2;
            const r = Math.random() * 6;
            const tx = en.home.x + Math.cos(a) * r;
            const tz = en.home.z + Math.sin(a) * r;
            if (getTerrainHeight(tx, tz) > WATER_LEVEL + 0.35) {
              en.wanderTarget.set(tx, 0, tz);
              break;
            }
          }
        }
        const dx = en.wanderTarget.x - en.pos.x;
        const dz = en.wanderTarget.z - en.pos.z;
        const wd = Math.hypot(dx, dz);
        if (wd > 0.6) {
          const nx = en.pos.x + (dx / wd) * 1.9 * dt;
          const nz = en.pos.z + (dz / wd) * 1.9 * dt;
          if (getTerrainHeight(nx, nz) > WATER_LEVEL + 0.25) {
            en.pos.x = nx;
            en.pos.z = nz;
            en.yaw = Math.atan2(dx, dz);
          }
        }
      }

      en.pos.y = getTerrainHeight(en.pos.x, en.pos.z);
      en.model.root.position.copy(en.pos);
      en.model.root.rotation.y = en.yaw;
      if (en.hitFlash > 0) {
        en.model.root.position.y += Math.sin(en.hitFlash * 55) * 0.14;
      }
    }

    if (this.target && this.target.alive) {
      this.lockRing.position.set(this.target.pos.x, this.target.pos.y + 0.18, this.target.pos.z);
      const s = this.target.model.radius * 0.92 + Math.sin(this.elapsed * 5) * 0.08;
      this.lockRing.scale.set(s, s, 1);
      this.lockRing.rotation.z += dt * 1.1;
      this.lockRing.material.color.set(
        this.target.toppleTimer > 0 ? '#ff6b4a' : this.target.breakTimer > 0 ? '#ff66cc' : '#ffd166'
      );
    } else {
      this.lockRing.visible = false;
    }
  }

  _updateCamera(dt) {
    if (this.state === 'title') {
      // Sweeping cinematic vista orbiting Kael, the valley, and colossal Titan
      const angle = Math.sin(this.elapsed * 0.11) * 0.38;
      const dist = 12.5;
      const camX = this.player.pos.x + Math.sin(angle) * dist;
      const camZ = this.player.pos.z + Math.cos(angle) * dist;
      const camY = getTerrainHeight(camX, camZ) + 4.4;
      this.camera.position.set(camX, camY, camZ);
      this.camera.lookAt(0, this.player.pos.y + 3.2, -26);
      return;
    }

    const focus = this.player.pos.clone().add(new THREE.Vector3(0, 2.15, 0));
    const backX = -Math.sin(this.camYaw) * Math.cos(this.camPitch) * this.camDist;
    const backZ = -Math.cos(this.camYaw) * Math.cos(this.camPitch) * this.camDist;
    const backY = Math.sin(this.camPitch) * this.camDist;

    const targetCam = new THREE.Vector3(focus.x + backX, focus.y + backY, focus.z + backZ);
    const minGround = getTerrainHeight(targetCam.x, targetCam.z) + 1.4;
    if (targetCam.y < minGround) targetCam.y = minGround;

    this.camera.position.lerp(targetCam, Math.min(1, dt * 12));

    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 2.2);
      this.camera.position.x += (Math.random() - 0.5) * this.shake * 0.8;
      this.camera.position.y += (Math.random() - 0.5) * this.shake * 0.8;
    }

    this.camera.lookAt(focus);
  }

  _bakeMinimapBg() {
    const size = 148;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const data = img.data;
    const range = 95;

    for (let py = 0; py < size; py++) {
      for (let px = 0; px < size; px++) {
        const wx = ((px / size) - 0.5) * 2 * range;
        const wz = ((py / size) - 0.5) * 2 * range;
        const h = getTerrainHeight(wx, wz);
        let r = 56, g = 98, b = 56;
        if (h < WATER_LEVEL) {
          r = 32; g = 108; b = 138;
        } else if (h > 10) {
          r = 102; g = 108; b = 102;
        } else if (h > 4) {
          r = 82; g = 128; b = 68;
        }
        const i = (py * size + px) * 4;
        data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 220;
      }
    }
    ctx.putImageData(img, 0, 0);
    this.minimapBg = c;
  }

  _renderMinimap(ctx) {
    if (!ctx || !this.minimapBg) return;
    const size = ctx.canvas.width;
    const half = size / 2;
    const range = 95;
    const toMap = (x, z) => [half + (x / range) * half, half + (z / range) * half];

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(this.minimapBg, 0, 0, size, size);

    // Landmarks
    ctx.fillStyle = '#5ceeff';
    for (const lm of LANDMARKS) {
      const [lx, ly] = toMap(lm.x, lm.z);
      ctx.beginPath();
      ctx.arc(lx, ly, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Enemies
    for (const en of this.enemies) {
      if (!en.alive) continue;
      const [ex, ey] = toMap(en.pos.x, en.pos.z);
      ctx.fillStyle = en.isBoss ? '#ff4a4a' : '#ffb84d';
      ctx.beginPath();
      ctx.arc(ex, ey, en.isBoss ? 4.2 : 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Companion
    const [cx, cy] = toMap(this.companion.pos.x, this.companion.pos.z);
    ctx.fillStyle = '#5effb6';
    ctx.beginPath();
    ctx.arc(cx, cy, 3, 0, Math.PI * 2);
    ctx.fill();

    // Player & directional wedge
    const [px, py] = toMap(this.player.pos.x, this.player.pos.z);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.arc(px, py, 20, -this.camYaw + Math.PI * 0.5 - 0.5, -this.camYaw + Math.PI * 0.5 + 0.5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px, py, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _updatePopups(dt) {
    const projected = [];
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life -= dt;
      if (pop.life <= 0) {
        this.popups.splice(i, 1);
        continue;
      }
      pop.worldPos.y += dt * 1.45;
      const v = pop.worldPos.clone().project(this.camera);
      if (v.z > 1) continue;
      projected.push({
        text: pop.text,
        kind: pop.kind,
        x: (v.x * 0.5 + 0.5) * window.innerWidth,
        y: (-v.y * 0.5 + 0.5) * window.innerHeight,
        alpha: Math.min(1, pop.life / (pop.maxLife * 0.45)),
      });
    }
    this.ui.renderPopups(projected);
  }

  _loop(now) {
    requestAnimationFrame(this._loop);
    let dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (this.state === 'paused') {
      this._render();
      return;
    }

    if (this.hitstop > 0) {
      this.hitstop -= dt;
      this._render();
      return;
    }

    this.elapsed += dt;
    this.world.update(this.elapsed, dt);

    if (this.state === 'playing') {
      this._updatePlayer(dt);
      this._updateCompanion(dt);
      this._updateEnemies(dt);
    } else {
      // Gentle idle animation on title screen
      this.compModel.orb.position.y = 1.85 + Math.sin(this.elapsed * 3) * 0.16;
      const sp = this.heroModel.scarf.geometry.attributes.position;
      const base = this.heroModel.baseScarfPos;
      for (let i = 0; i < sp.count; i++) {
        const by = base[i * 3 + 1];
        const factor = Math.max(0, -by / 1.35);
        sp.setZ(i, base[i * 3 + 2] - factor * 0.28 + Math.sin(this.elapsed * 4 + by * 3.5) * 0.1 * factor);
      }
      sp.needsUpdate = true;
    }

    this.particles.update(dt);
    this._updateCamera(dt);
    this._render();

    this.hudTick += dt;
    if (this.state === 'playing' && this.hudTick >= 0.05) {
      this.hudTick = 0;
      const posRel = this.target ? this.getPositionalRelation(this.target) : null;
      this.ui.updateHud({
        player: this.player,
        companion: this.companion,
        target: this.target,
        posRel,
        arts: this.arts,
      });
      this._renderMinimap(this.ui.minimapCtx);
    }

    if (this.state === 'playing') {
      this._updatePopups(dt);
    }
  }

  _render() {
    if (this.composer && this.quality !== 'low') {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }
}
