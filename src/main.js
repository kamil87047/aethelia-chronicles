import './style.css';
import { AetheliaGame } from './game.js';
import { sound } from './audio.js';

const canvas = document.getElementById('game-canvas');
const titleScreen = document.getElementById('title-screen');
const hud = document.getElementById('hud');
const pauseScreen = document.getElementById('pause-screen');
const defeatScreen = document.getElementById('defeat-screen');
const hurtVignette = document.getElementById('hurt-vignette');
const popupLayer = document.getElementById('popup-layer');
const landmarkToast = document.getElementById('landmark-toast');
const toastTitle = document.getElementById('toast-title');
const toastSub = document.getElementById('toast-sub');

const heroLv = document.getElementById('hero-lv');
const heroHpBar = document.getElementById('hero-hp-bar');
const heroHpText = document.getElementById('hero-hp-text');
const heroXpBar = document.getElementById('hero-xp-bar');
const compHpBar = document.getElementById('comp-hp-bar');
const buffSwift = document.getElementById('buff-swift');

const targetBanner = document.getElementById('target-banner');
const targetLv = document.getElementById('target-lv');
const targetName = document.getElementById('target-name');
const targetHpBar = document.getElementById('target-hp-bar');
const posBadge = document.getElementById('pos-badge');
const statusBreak = document.getElementById('status-break');
const statusTopple = document.getElementById('status-topple');

const minimapCanvas = document.getElementById('minimap-canvas');
const minimapCtx = minimapCanvas.getContext('2d');

const artBtns = Array.from(document.querySelectorAll('.art-btn'));
const artCdEls = [0, 1, 2, 3].map((i) => document.getElementById(`art-cd-${i}`));
const btnTalent = document.getElementById('btn-talent');
const talentRingFg = document.getElementById('talent-ring-fg');
const talentPct = document.getElementById('talent-pct');

const timeLabel = document.getElementById('time-label');
const btnMute = document.getElementById('btn-mute');

let toastTimer = null;

const ui = {
  minimapCtx,

  onStateChange(state) {
    titleScreen.classList.toggle('hidden', state !== 'title');
    hud.classList.toggle('hidden', state === 'title');
    pauseScreen.classList.toggle('hidden', state !== 'paused');
    defeatScreen.classList.toggle('hidden', state !== 'defeat');
  },

  onTimeChange(_key, label) {
    timeLabel.textContent = label;
  },

  showToast(title, subtitle) {
    toastTitle.textContent = title;
    toastSub.textContent = subtitle;
    landmarkToast.classList.add('hidden');
    void landmarkToast.offsetWidth; // restart keyframe animation
    landmarkToast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => landmarkToast.classList.add('hidden'), 3500);
  },

  updateHud({ player, companion, target, posRel, arts }) {
    heroLv.textContent = `Lv. ${player.level}`;
    const hpPct = Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100));
    heroHpBar.style.width = `${hpPct}%`;
    heroHpText.textContent = `${Math.ceil(player.hp)} / ${player.maxHp}`;
    heroXpBar.style.width = `${Math.min(100, (player.xp / player.xpNext) * 100)}%`;
    compHpBar.style.width = `${Math.max(0, Math.min(100, (companion.hp / companion.maxHp) * 100))}%`;
    buffSwift.classList.toggle('hidden', player.speedBuff <= 0);
    hurtVignette.style.opacity = player.hurtFlash > 0 ? Math.min(1, player.hurtFlash * 3.2) : 0;

    if (target && target.alive) {
      targetBanner.classList.remove('hidden');
      targetLv.textContent = `Lv. ${target.level}`;
      targetName.textContent = target.name;
      targetHpBar.style.width = `${Math.max(0, (target.hp / target.maxHp) * 100)}%`;

      posBadge.textContent = posRel === 'back' ? 'REAR' : posRel === 'side' ? 'FLANK' : 'FRONT';
      posBadge.className = `pos-badge ${posRel === 'back' ? 'rear' : posRel === 'side' ? 'flank' : ''}`;

      statusBreak.classList.toggle('hidden', target.breakTimer <= 0);
      statusTopple.classList.toggle('hidden', target.toppleTimer <= 0);
    } else {
      targetBanner.classList.add('hidden');
    }

    // Arts bar update
    arts.forEach((art, i) => {
      const btn = artBtns[i];
      const cdEl = artCdEls[i];
      const onCd = art.cdRemaining > 0;
      btn.classList.toggle('on-cd', onCd);
      if (onCd) {
        cdEl.style.height = `${Math.min(100, (art.cdRemaining / art.cooldown) * 100)}%`;
        cdEl.textContent = art.cdRemaining.toFixed(1);
      } else {
        cdEl.style.height = '0%';
        cdEl.textContent = '';
      }

      const bonusReady =
        !onCd &&
        target &&
        target.alive &&
        ((art.bonusPos === 'back' && posRel === 'back') ||
          (art.bonusPos === 'side' && posRel === 'side') ||
          (art.inflicts === 'topple' && target.breakTimer > 0));
      btn.classList.toggle('bonus-ready', !!bonusReady);
    });

    // Talent Art Orb
    const tPct = Math.round(player.talent);
    const circ = 220;
    talentRingFg.style.strokeDashoffset = `${circ - (circ * tPct) / 100}`;
    talentPct.textContent = tPct >= 100 ? 'READY' : `${tPct}%`;
    btnTalent.classList.toggle('ready', tPct >= 100);
  },

  renderPopups(popups) {
    if (popups.length === 0) {
      if (popupLayer.childElementCount > 0) popupLayer.innerHTML = '';
      return;
    }
    const frag = document.createDocumentFragment();
    for (const p of popups) {
      const el = document.createElement('div');
      el.className = `dmg-pop ${p.kind}`;
      el.textContent = p.text;
      el.style.left = `${p.x}px`;
      el.style.top = `${p.y}px`;
      el.style.opacity = p.alpha;
      frag.appendChild(el);
    }
    popupLayer.innerHTML = '';
    popupLayer.appendChild(frag);
  },
};

const game = new AetheliaGame(canvas, ui);

// UI Bindings
document.getElementById('btn-start').addEventListener('click', () => game.startGame());
document.getElementById('btn-resume').addEventListener('click', () => game.togglePause());
document.getElementById('btn-restart').addEventListener('click', () => game.restart());
document.getElementById('btn-revive').addEventListener('click', () => game.restart());
document.getElementById('btn-pause').addEventListener('click', () => game.togglePause());
document.getElementById('btn-time').addEventListener('click', () => game.cycleTimeOfDay());

btnMute.addEventListener('click', () => {
  sound.init();
  const muted = sound.toggleMute();
  btnMute.textContent = muted ? 'Muted' : 'Sound';
});

artBtns.forEach((btn, i) => {
  btn.addEventListener('click', () => game.useArt(i));
});
btnTalent.addEventListener('click', () => game.useTalentArt());

document.querySelectorAll('.chip[data-quality]').forEach((chip) => {
  chip.addEventListener('click', () => {
    const q = chip.dataset.quality;
    document.querySelectorAll('.chip[data-quality]').forEach((c) => {
      c.classList.toggle('active', c.dataset.quality === q);
    });
    game.setQuality(q);
  });
});
