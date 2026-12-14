import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Configurator } from './configurator.js';
import { Fight } from './game.js';
import { AudioKit } from './audio.js';
import { OPPONENTS, DEFAULT_BUILD } from './data.js';

const canvas = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.88;

const audio = new AudioKit();
let currentBuild = { ...DEFAULT_BUILD, mods: [...DEFAULT_BUILD.mods] };
let mode = 'config';
let winStreak = 0;
let oppIndex = 0;
let lastOpp = -1;

const configurator = new Configurator({ audio, onDeploy: (build) => startFight(build) });
const fight = new Fight({ audio, onEnd: (result) => showResult(result) });

const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(configurator.scene, configurator.camera);
composer.addPass(renderPass);
const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.34, 0.65, 1.05);
composer.addPass(bloom);
composer.addPass(new OutputPass());

const screens = {
  config: document.getElementById('screen-config'),
  fight: document.getElementById('screen-fight'),
};
const resultEl = document.getElementById('result');
const loadingEl = document.getElementById('loading');

function setMode(next) {
  mode = next;
  for (const [key, el] of Object.entries(screens)) el.classList.toggle('is-active', key === next);
  if (next === 'config') {
    renderPass.scene = configurator.scene;
    renderPass.camera = configurator.camera;
    configurator.enter(currentBuild);
    fight.stop();
    resultEl.classList.add('hidden');
  } else {
    renderPass.scene = fight.scene;
    renderPass.camera = fight.camera;
    configurator.exit();
    resultEl.classList.add('hidden');
  }
}

function startFight(build) {
  currentBuild = { ...build, mods: [...build.mods] };
  let next = Math.floor(Math.random() * OPPONENTS.length);
  if (next === lastOpp) next = (next + 1) % OPPONENTS.length;
  lastOpp = next;
  oppIndex = next;
  fight.start(currentBuild, oppIndex, 1 + winStreak * 0.05);
  setMode('fight');
  resultEl.classList.add('hidden');
}

function showResult(result) {
  document.getElementById('result-kicker').textContent = result.win ? 'MATCH COMPLETE // VICTORY' : 'MATCH COMPLETE // DEFEAT';
  const title = document.getElementById('result-title');
  title.textContent = result.win ? 'VICTORY' : 'DEFEAT';
  title.classList.toggle('lose', !result.win);
  document.getElementById('result-line').textContent = result.win
    ? `${result.opponent} is down. The crowd is loud.`
    : `${result.opponent} broke your frame. Rework the rig.`;
  document.getElementById('result-stats').innerHTML = `
    <div><b>${result.hits}</b><span>HITS</span></div>
    <div><b>${result.damage}</b><span>DAMAGE</span></div>
    <div><b>${result.maxCombo}</b><span>MAX COMBO</span></div>
    <div><b>${result.time}s</b><span>FIGHT TIME</span></div>`;
  resultEl.classList.remove('hidden');
  if (result.win) winStreak += 1;
  else winStreak = 0;
}

document.getElementById('btn-rematch').addEventListener('click', () => {
  audio.ui();
  startFight(currentBuild);
});
document.getElementById('btn-rebuild').addEventListener('click', () => {
  audio.ui();
  resultEl.classList.add('hidden');
  setMode('config');
});
document.getElementById('btn-quit').addEventListener('click', () => {
  audio.ui();
  fight.stop();
  setMode('config');
});
const soundBtn = document.getElementById('btn-sound');
soundBtn.addEventListener('click', () => {
  audio.init();
  const on = audio.toggle();
  soundBtn.classList.toggle('off', !on);
  soundBtn.textContent = on ? '♪' : '🔇';
});

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloom.setSize(w, h);
  configurator.resize(w, h);
  fight.resize(w, h);
});

// unlock audio on the first gesture
window.addEventListener('pointerdown', () => audio.init(), { once: true });

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(0.1, clock.getDelta());
  if (mode === 'config') configurator.update(dt);
  else fight.update(dt);
  composer.render();
});

setMode('config');
requestAnimationFrame(() => {
  loadingEl.classList.add('hidden');
  setTimeout(() => (loadingEl.style.display = 'none'), 600);
});

// expose a tiny debug handle for the browser console
window.MECH_BRAWL = { startFight, fight, configurator };
