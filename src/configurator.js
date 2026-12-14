import * as THREE from 'three';
import { Mecha } from './mecha.js';
import {
  CHASSIS, ARMS, SHOULDER, BACK, VISOR, PAINTS, ENVS, MODS, DEFAULT_BUILD,
  byId, solveStats, statBars,
} from './data.js';

const CATS = [
  { key: 'chassis', title: 'FRAME', icon: '⬢', list: CHASSIS, desc: 'The body. Armor, speed and power change the whole rig.' },
  { key: 'armL', title: 'LEFT ARM', icon: '◣', list: ARMS, desc: 'Primary weapon. Click the cards — the arm swaps live.' },
  { key: 'armR', title: 'RIGHT ARM', icon: '◢', list: ARMS, desc: 'Secondary weapon. Mix melee and ranged for options.' },
  { key: 'shoulder', title: 'SHOULDER GEAR', icon: '✚', list: SHOULDER, desc: 'Mounted ability, fired with Q.' },
  { key: 'back', title: 'BACK GEAR', icon: '▣', list: BACK, desc: 'Reactor, wings or drone. Fired with E.' },
  { key: 'visor', title: 'HEAD MODULE', icon: '▼', list: VISOR, desc: 'Optics and crest. Small stat shifts.' },
  { key: 'paint', title: 'PAINT', icon: '◈', list: PAINTS, desc: 'Livery. Colors blend in real time.' },
  { key: 'env', title: 'ARENA MODIFIER', icon: '☢', list: ENVS, desc: 'Hazard applied to the ring for both fighters.' },
];

const THEMES = {
  neutral: { bg: '#060a12', fog: 0.014, key: 0xffffff, a: 0x59d8ff, b: 0xff9a3c, floor: 0x0a1624, accent: 0x2ad8ff },
  foundry: { bg: '#1a0a04', fog: 0.026, key: 0xffd0a0, a: 0xff6a1a, b: 0xffb14a, floor: 0x2a1206, accent: 0xff8a3c },
  storm: { bg: '#070f1e', fog: 0.024, key: 0xcfd8ff, a: 0x5f8dff, b: 0x8a6dff, floor: 0x0a1428, accent: 0x7fa8ff },
  lowgrav: { bg: '#120c22', fog: 0.02, key: 0xe8d8ff, a: 0xb08aff, b: 0xff6ad0, floor: 0x181030, accent: 0xb08aff },
  cryo: { bg: '#08161e', fog: 0.04, key: 0xe8ffff, a: 0x9ff2ff, b: 0x66d8ff, floor: 0x0b2230, accent: 0x9ff2ff },
};

export class Configurator {
  constructor({ audio, onDeploy }) {
    this.audio = audio;
    this.onDeploy = onDeploy;
    this.active = false;
    this.build = { ...DEFAULT_BUILD, mods: [...DEFAULT_BUILD.mods] };
    this.cat = 'chassis';
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 120);
    this.camera.position.set(3.4, 3.6, 8.6);
    this.scene.fog = new THREE.FogExp2('#060a12', 0.014);

    this.orbit = { yaw: 0.32, pitch: 0.18, dist: 10.2, targetYaw: 0.32, targetPitch: 0.18, targetDist: 10.2, drag: false, lx: 0, ly: 0 };
    this.demoT = 2.2;
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.shake = 0;

    this._buildScene();
    this.mecha = new Mecha(this.build);
    this.mecha.setDisplayStance(true);
    this.scene.add(this.mecha.root);

    this._buildUI();
    this._applyTheme(this.build.env);
    this._select('chassis');
    this._refreshAll();
    this._bindPointer();
  }

  /* --------------------------------- scene -------------------------------- */
  _buildScene() {
    this.scene.add(new THREE.HemisphereLight(0x9fd8ff, 0x121a26, 0.45));

    const key = new THREE.DirectionalLight(0xffffff, 1.7);
    key.position.set(4, 7, 6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -6;
    key.shadow.camera.right = 6;
    key.shadow.camera.top = 6;
    key.shadow.camera.bottom = -6;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    this.scene.add(key);
    this.key = key;

    this.rimA = new THREE.PointLight(0x59d8ff, 45, 24, 2);
    this.rimA.position.set(-5, 3, -3);
    this.scene.add(this.rimA);
    this.rimB = new THREE.PointLight(0xff9a3c, 35, 24, 2);
    this.rimB.position.set(5, 2.2, -2);
    this.scene.add(this.rimB);
    this.top = new THREE.PointLight(0xffffff, 26, 20, 2);
    this.top.position.set(0, 6.5, 1.5);
    this.scene.add(this.top);

    const rimLight = new THREE.DirectionalLight(0x8fe6ff, 1.1);
    rimLight.position.set(-5, 4.5, -6);
    this.scene.add(rimLight);
    this.rimLight = rimLight;

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(3.1, 3.35, 0.5, 8),
      new THREE.MeshStandardMaterial({ color: 0x101a26, metalness: 0.85, roughness: 0.38 }),
    );
    base.position.y = -0.26;
    base.receiveShadow = true;
    this.scene.add(base);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(3.02, 0.055, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x2ad8ff, emissive: 0x2ad8ff, emissiveIntensity: 2 }),
    );
    rim.rotation.x = Math.PI / 2;
    rim.rotation.z = Math.PI / 8;
    rim.position.y = 0.01;
    this.platformRim = rim;
    this.scene.add(rim);

    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(3, 48),
      new THREE.MeshStandardMaterial({ color: 0x0a121c, metalness: 0.5, roughness: 0.6 }),
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.005;
    disc.receiveShadow = true;
    this.scene.add(disc);

    const grid = new THREE.GridHelper(46, 46, 0x2a6a88, 0x123044);
    grid.position.y = -0.5;
    grid.material.transparent = true;
    grid.material.opacity = 0.4;
    this.scene.add(grid);
    this.grid = grid;

    // back light bars
    this.bars = new THREE.Group();
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.07, 2.6 + Math.random() * 2.4, 0.07),
        new THREE.MeshStandardMaterial({ color: 0x102430, emissive: 0x2ad8ff, emissiveIntensity: 1.6 }),
      );
      bar.position.set(Math.cos(a) * 7.2, 1.4 + Math.random(), Math.sin(a) * 7.2);
      this.bars.add(bar);
    }
    this.scene.add(this.bars);

    // floating dust
    const count = 260;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 2 + Math.random() * 6;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = Math.random() * 6;
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dust = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ color: 0x7fd8ff, size: 0.045, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    this.scene.add(this.dust);

    // backdrop ring
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(4.4, 0.03, 6, 64),
      new THREE.MeshBasicMaterial({ color: 0x2ad8ff, transparent: true, opacity: 0.35 }),
    );
    halo.position.y = 2.4;
    halo.rotation.x = 0.12;
    this.halo = halo;
    this.scene.add(halo);
  }

  _applyTheme(envId) {
    const t = THEMES[envId] || THEMES.neutral;
    this.scene.background = new THREE.Color(t.bg);
    this.scene.fog.color.set(t.bg);
    this.scene.fog.density = t.fog;
    this.key.color.setHex(t.key);
    this.rimA.color.setHex(t.a);
    this.rimB.color.setHex(t.b);
    this.platformRim.material.color.setHex(t.accent);
    this.platformRim.material.emissive.setHex(t.accent);
    this.bars.children.forEach((b, i) => {
      b.material.emissive.setHex(i % 3 === 0 ? t.b : t.accent);
    });
    this.dust.material.color.setHex(t.accent);
    this.halo.material.color.setHex(t.accent);
    this.grid.material.color.setHex(t.accent);
  }

  /* ---------------------------------- UI ---------------------------------- */
  _buildUI() {
    this.el = {
      cats: document.getElementById('cats'),
      cards: document.getElementById('cards'),
      catTitle: document.getElementById('cat-title'),
      catDesc: document.getElementById('cat-desc'),
      bars: document.getElementById('stat-bars'),
      mods: document.getElementById('mods'),
      modCount: document.getElementById('mod-count'),
      armor: document.getElementById('stat-armor'),
      tag: document.getElementById('stat-tag'),
      deploy: document.getElementById('btn-deploy'),
      deploySub: document.getElementById('deploy-sub'),
      sound: document.getElementById('btn-sound'),
      screen: document.getElementById('screen-config'),
    };

    this.el.cats.innerHTML = CATS.map(
      (c) => `<button class="cat" data-cat="${c.key}"><span class="ico">${c.icon}</span><span>${c.title}<small>${this._catSub(c.key)}</small></span></button>`,
    ).join('');

    this.el.cats.addEventListener('click', (e) => {
      const btn = e.target.closest('.cat');
      if (!btn) return;
      this._select(btn.dataset.cat);
      this.audio.ui();
    });

    this.el.bars.innerHTML = statBars(solveStats(this.build))
      .map((b) => `<div class="stat" data-stat="${b.key}"><span>${b.key}</span><div class="track"><i></i></div><b>0</b></div>`)
      .join('');

    this.el.deploy.addEventListener('click', () => {
      this.audio.init();
      this.audio.ui();
      this.mecha.playAttack('L', 0.42);
      this.mecha.playAttack('R', 0.42);
      this.shake = 0.2;
      this.onDeploy?.({ ...this.build, mods: [...this.build.mods] });
    });

    this._buildMods();
  }

  _catSub(key) {
    const map = {
      chassis: byId(CHASSIS, this.build.chassis).name,
      armL: byId(ARMS, this.build.armL).name,
      armR: byId(ARMS, this.build.armR).name,
      shoulder: byId(SHOULDER, this.build.shoulder).name,
      back: byId(BACK, this.build.back).name,
      visor: byId(VISOR, this.build.visor).name,
      paint: byId(PAINTS, this.build.paint).name,
      env: byId(ENVS, this.build.env).name,
    };
    return map[key] || '';
  }

  _buildMods() {
    this.el.mods.innerHTML = MODS.map(
      (m) => `<button class="chip" data-mod="${m.id}" title="${m.desc}">${m.name}</button>`,
    ).join('');
    this.el.mods.addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      const id = chip.dataset.mod;
      const has = this.build.mods.includes(id);
      if (has) this.build.mods = this.build.mods.filter((m) => m !== id);
      else {
        if (this.build.mods.length >= 2) this.build.mods.shift();
        this.build.mods.push(id);
      }
      this.audio.ui();
      this.mecha.anim.flexT = 0.6;
      this._refreshAll();
    });
  }

  _select(key) {
    this.cat = key;
    const cat = CATS.find((c) => c.key === key);
    this.el.catTitle.textContent = cat.title;
    this.el.catDesc.textContent = cat.desc;
    for (const b of this.el.cats.children) b.classList.toggle('active', b.dataset.cat === key);

    const current = this.build[key];
    this.el.cards.innerHTML = cat.list
      .map((item) => {
        const active = item.id === current;
        let micro = '';
        let sw = '';
        let tag = item.tag || '';
        if (key === 'chassis') {
          micro = `<span>ARMOR <b>${Math.round(item.armor * 100)}</b></span><span>SPEED <b>${Math.round(item.speed * 100)}</b></span><span>POWER <b>${Math.round(item.power * 100)}</b></span>`;
        } else if (key === 'armL' || key === 'armR') {
          micro = `<span>DMG <b>${item.dmg}</b></span><span>REACH <b>${item.reach}</b></span><span>RATE <b>${item.rate}</b></span>`;
        } else if (key === 'shoulder' || key === 'back') {
          micro = `<span>Q/E ABILITY</span><span><b>${item.ability?.label || 'PASSIVE'}</b></span>`;
        } else if (key === 'paint') {
          sw = `<div class="swatches">${item.swatch.map((c) => `<i style="background:${c};color:${c}"></i>`).join('')}</div>`;
        }
        return `<button class="card ${active ? 'active' : ''}" data-id="${item.id}">
            <div class="tag">${tag}</div>
            <h3>${item.name}</h3>
            <p>${item.desc || ''}</p>
            ${micro ? `<div class="micro">${micro}</div>` : ''}
            ${sw}
          </button>`;
      })
      .join('');

    for (const card of this.el.cards.children) {
      card.addEventListener('click', () => this._choose(card.dataset.id));
      card.addEventListener('mouseenter', () => this.mecha.highlight(this._focusFor(key)));
      card.addEventListener('mouseleave', () => this.mecha.highlight(null));
    }
  }

  _focusFor(key) {
    if (key === 'armL' || key === 'armR') return key;
    if (key === 'shoulder') return 'shoulder';
    if (key === 'back') return 'back';
    if (key === 'visor') return 'head';
    return 'chassis';
  }

  _choose(id) {
    if (this.build[this.cat] === id) return;
    this.build[this.cat] = id;
    this.audio.ui();
    if (this.cat === 'env') this._applyTheme(id);
    this.mecha.setBuild(this.build);
    if (this.cat === 'armL' || this.cat === 'armR') {
      this.mecha.playAttack(this.cat === 'armL' ? 'L' : 'R', 0.45);
      this.audio.whoosh();
    }
    this._select(this.cat);
    this._refreshAll();
  }

  _refreshAll() {
    this._updateStats();
    // compact labels in the rail
    for (const b of this.el.cats.children) {
      const key = b.dataset.cat;
      const small = b.querySelector('small');
      if (small) small.textContent = this._catSub(key);
    }
    this.el.modCount.textContent = `${this.build.mods.length}/2`;
    for (const chip of this.el.mods.children) {
      const on = this.build.mods.includes(chip.dataset.mod);
      chip.classList.toggle('on', on);
      chip.classList.toggle('disabled', !on && this.build.mods.length >= 2);
    }
    this.el.deploySub.textContent = `${byId(CHASSIS, this.build.chassis).name} · ${byId(ENVS, this.build.env).name}`;
  }

  _updateStats() {
    const stats = solveStats(this.build);
    const bars = statBars(stats);
    for (const row of this.el.bars.children) {
      const key = row.dataset.stat;
      const data = bars.find((b) => b.key === key);
      if (!data) continue;
      const pct = Math.max(3, Math.min(100, (data.value / data.max) * 100));
      const fill = row.querySelector('i');
      const valueEl = row.querySelector('b');
      fill.style.width = `${pct}%`;
      if (data.hot) row.classList.add('up');
      valueEl.textContent = key === 'CRIT' ? `${Math.round(data.value)}%` : Math.round(data.value);
    }
    this.el.armor.textContent = `ARMOR ${Math.round(stats.maxHp)}`;
    const chassis = byId(CHASSIS, this.build.chassis);
    this.el.tag.textContent = `${chassis.tagline} · ${Math.round(stats.speed * 10) / 10} M/S`;
  }

  /* ------------------------------- interaction ---------------------------- */
  _bindPointer() {
    const canvas = document.getElementById('stage');
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      this.orbit.drag = true;
      this.orbit.lx = e.clientX;
      this.orbit.ly = e.clientY;
      this.downAt = performance.now();
      this.downPos = { x: e.clientX, y: e.clientY };
      canvas.setPointerCapture?.(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!this.active) return;
      if (!this.orbit.drag) {
        const rect = canvas.getBoundingClientRect();
        this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        this._hoverPart();
        return;
      }
      const dx = e.clientX - this.orbit.lx;
      const dy = e.clientY - this.orbit.ly;
      this.orbit.targetYaw += dx * 0.006;
      this.orbit.targetPitch = THREE.MathUtils.clamp(this.orbit.targetPitch + dy * 0.004, -0.15, 0.55);
      this.orbit.lx = e.clientX;
      this.orbit.ly = e.clientY;
      this.orbit.auto = false;
    });
    const end = (e) => {
      if (!this.active) return;
      const wasDrag = this.downPos && Math.hypot(e.clientX - this.downPos.x, e.clientY - this.downPos.y) > 6;
      this.orbit.drag = false;
      if (!wasDrag) this._pokeMecha();
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointerleave', () => {
      this.orbit.drag = false;
      this.mecha.highlight(null);
    });
    canvas.addEventListener(
      'wheel',
      (e) => {
        if (!this.active) return;
        e.preventDefault();
        this.orbit.targetDist = THREE.MathUtils.clamp(this.orbit.targetDist + e.deltaY * 0.006, 6.2, 15);
      },
      { passive: false },
    );
  }

  _hoverPart() {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObject(this.mecha.root, true);
    document.getElementById('stage').style.cursor = hits.length ? 'pointer' : 'grab';
  }

  _pokeMecha() {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObject(this.mecha.root, true);
    if (!hits.length) return;
    const side = Math.random() < 0.5 ? 'L' : 'R';
    this.mecha.playAttack(side, 0.5);
    this.mecha.anim.flexT = 0.4;
    this.shake = 0.12;
    this.audio.whoosh();
    this.audio.beep(660, 0.06, 0.1);
  }

  enter(build) {
    this.active = true;
    if (build) this.build = { ...build, mods: [...build.mods] };
    this.mecha.setBuild(this.build);
    this._applyTheme(this.build.env);
    this._select(this.cat);
    this._refreshAll();
    this.orbit.auto = true;
  }

  exit() {
    this.active = false;
    this.orbit.drag = false;
  }

  update(dt) {
    const o = this.orbit;
    if (!o.drag && o.auto !== false) o.targetYaw += dt * 0.16;
    o.yaw = THREE.MathUtils.damp(o.yaw, o.targetYaw, 8, dt);
    o.pitch = THREE.MathUtils.damp(o.pitch, o.targetPitch, 8, dt);
    o.dist = THREE.MathUtils.damp(o.dist, o.targetDist, 8, dt);

    const cy = 2.12;
    this.camera.position.set(
      Math.sin(o.yaw) * Math.cos(o.pitch) * o.dist,
      cy + Math.sin(o.pitch) * o.dist,
      Math.cos(o.yaw) * Math.cos(o.pitch) * o.dist,
    );
    this.camera.lookAt(0, cy, 0);
    if (this.shake > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.shake;
      this.camera.position.y += (Math.random() - 0.5) * this.shake;
      this.shake *= Math.pow(0.02, dt);
    }

    this.demoT -= dt;
    if (this.demoT <= 0) {
      this.demoT = 3.6 + Math.random() * 2.6;
      const side = Math.random() < 0.5 ? 'L' : 'R';
      this.mecha.playAttack(side, 0.46);
      this.audio.whoosh();
    }

    this.mecha.update(dt);
    this.bars.rotation.y += dt * 0.05;
    this.halo.rotation.z += dt * 0.12;
    this.dust.rotation.y += dt * 0.02;
    this.platformRim.rotation.z += dt * 0.05;
  }

  resize(w, h) {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
