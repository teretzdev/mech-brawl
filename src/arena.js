import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { byId, ENVS } from './data.js';

function canvasTex(draw, size = 512, repeat = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  draw(ctx, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  return t;
}

export class Arena {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.covers = [];
    this.env = 'neutral';
    this.particles = [];
    this.time = 0;
    this.hazardMeshes = new THREE.Group();
    this.group.add(this.hazardMeshes);
    this._sparkPool = [];
    this._sparkIndex = 0;
    this._buildSky();
    this._buildFloor();
    this._buildRing();
    this._buildCrowd();
    this._buildLights();
    this._buildSparks();
    this.spawnCovers();
    this.setEnv('neutral');
  }

  /* ------------------------------- sky ------------------------------- */
  _buildSky() {
    const geo = new THREE.SphereGeometry(140, 24, 16);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        top: { value: new THREE.Color('#050810') },
        bottom: { value: new THREE.Color('#131f33') },
      },
      vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 top; uniform vec3 bottom; varying vec3 vP;
        void main(){ float h = clamp(vP.y/140.0*0.5+0.5,0.0,1.0); vec3 c = mix(bottom, top, pow(h,0.8));
        gl_FragColor = vec4(c,1.0); }`,
    });
    this.sky = new THREE.Mesh(geo, mat);
    this.group.add(this.sky);
  }

  /* ------------------------------ floor ------------------------------ */
  _buildFloor() {
    const tex = canvasTex((ctx, s) => {
      ctx.fillStyle = '#0a0f18';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = 'rgba(70,170,210,0.32)';
      ctx.lineWidth = 2;
      const step = s / 8;
      for (let i = 0; i <= 8; i++) {
        ctx.beginPath(); ctx.moveTo(i * step, 0); ctx.lineTo(i * step, s); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i * step); ctx.lineTo(s, i * step); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.03)';
      for (let i = 0; i < 200; i++) ctx.fillRect(Math.random() * s, Math.random() * s, 3, 3);
    }, 512, 16);
    const mat = new THREE.MeshStandardMaterial({ map: tex, color: 0x2a3a4e, metalness: 0.7, roughness: 0.65, emissive: 0x0b2434, emissiveIntensity: 0.55 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), mat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.floor = floor;
    this.group.add(floor);
  }

  /* ------------------------------- ring ------------------------------- */
  _buildRing() {
    const ringTex = canvasTex((ctx, s) => {
      ctx.fillStyle = '#111a28';
      ctx.beginPath(); ctx.arc(s / 2, s / 2, s / 2, 0, Math.PI * 2); ctx.fill();
      // octagon decal
      ctx.strokeStyle = 'rgba(79,240,255,0.55)';
      ctx.lineWidth = 6;
      for (let r = 0.9; r > 0.2; r -= 0.14) {
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
          const x = s / 2 + Math.cos(a) * (s / 2) * r;
          const y = s / 2 + Math.sin(a) * (s / 2) * r;
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();
      }
      // centre emblem (orientation-free)
      ctx.save();
      ctx.translate(s / 2, s / 2);
      ctx.strokeStyle = 'rgba(255,214,64,0.85)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        const x = Math.cos(a) * s * 0.12;
        const y = Math.sin(a) * s * 0.12;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,214,64,0.24)';
      ctx.fill();
      ctx.fillStyle = 'rgba(255,225,120,0.95)';
      ctx.font = `bold ${s * 0.09}px "Arial Black", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('07', 0, s * 0.006);
      ctx.strokeStyle = 'rgba(79,240,255,0.5)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(Math.cos((i / 4) * Math.PI * 2) * s * 0.15, Math.sin((i / 4) * Math.PI * 2) * s * 0.15);
        ctx.lineTo(Math.cos((i / 4) * Math.PI * 2) * s * 0.3, Math.sin((i / 4) * Math.PI * 2) * s * 0.3);
        ctx.stroke();
      }
      ctx.restore();
      // hazard chevrons
      ctx.strokeStyle = 'rgba(255,214,64,0.35)';
      ctx.lineWidth = 10;
      for (let i = 0; i < 32; i++) {
        const a0 = (i / 32) * Math.PI * 2;
        const a1 = a0 + 0.07;
        ctx.beginPath();
        ctx.arc(s / 2, s / 2, s * 0.47, a0, a1);
        ctx.stroke();
      }
    }, 1024);

    const deck = new THREE.Mesh(
      new THREE.CylinderGeometry(8.4, 8.7, 0.5, 8),
      new THREE.MeshStandardMaterial({ color: 0x1d2735, metalness: 0.6, roughness: 0.6 }),
    );
    deck.position.y = -0.23;
    deck.receiveShadow = true;
    deck.castShadow = true;
    this.group.add(deck);

    const top = new THREE.Mesh(
      new THREE.CircleGeometry(8.38, 8),
      new THREE.MeshStandardMaterial({ map: ringTex, metalness: 0.4, roughness: 0.62, emissive: 0x0a1c28, emissiveIntensity: 0.35 }),
    );
    top.rotation.x = -Math.PI / 2;
    top.rotation.z = Math.PI / 8 + Math.PI;
    top.position.y = 0.026;
    top.receiveShadow = true;
    this.group.add(top);

    // apron skirt glow
    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(8.75, 8.75, 0.34, 8, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x0a1018, emissive: 0x1b6f8a, emissiveIntensity: 0.8, side: THREE.DoubleSide }),
    );
    skirt.position.y = -0.22;
    this.group.add(skirt);

    // posts + ropes
    this.ropeGroup = new THREE.Group();
    this.group.add(this.ropeGroup);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x1a2230, metalness: 0.9, roughness: 0.3 });
    this.ropeMat = new THREE.MeshStandardMaterial({ color: 0x6ff7ff, emissive: 0x2ad8ff, emissiveIntensity: 0.75, metalness: 0.2, roughness: 0.45 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const x = Math.cos(a) * 8.1;
      const z = Math.sin(a) * 8.1;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 3.1, 8), postMat);
      post.position.set(x, 1.55, z);
      post.castShadow = true;
      this.group.add(post);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), this.ropeMat);
      cap.position.set(x, 3.05, z);
      this.group.add(cap);
    }
    for (let r = 0; r < 3; r++) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(8.06, 0.045, 5, 8), this.ropeMat);
      hoop.rotation.x = Math.PI / 2;
      hoop.rotation.z = Math.PI / 8;
      hoop.position.y = 1.1 + r * 0.62;
      this.ropeGroup.add(hoop);
    }

    // overhead rig
    const rig = new THREE.Group();
    this.group.add(rig);
    const beamMat = new THREE.MeshStandardMaterial({ color: 0x141b26, metalness: 0.7, roughness: 0.6 });
    for (const z of [-9, 9]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(22, 0.5, 0.5), beamMat);
      beam.position.set(0, 9.5, z);
      rig.add(beam);
    }
    for (const x of [-10, 10]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 18), beamMat);
      beam.position.set(x, 9.5, 0);
      rig.add(beam);
    }
    const hoop = new THREE.Mesh(
      new THREE.TorusGeometry(6.5, 0.16, 8, 40),
      new THREE.MeshStandardMaterial({ color: 0xc8d4e4, emissive: 0xffe9b8, emissiveIntensity: 1.1 }),
    );
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = 9.2;
    rig.add(hoop);
    this.rigHoop = hoop;

    // hanging light bars
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const lamp = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 0.12, 0.3),
        new THREE.MeshStandardMaterial({ color: 0xc8d4e4, emissive: 0xfff0d0, emissiveIntensity: 1.3 }),
      );
      lamp.position.set(Math.cos(a) * 7, 8.6, Math.sin(a) * 7);
      lamp.lookAt(0, 0, 0);
      rig.add(lamp);
    }

    // corner jumbotrons
    const boardTex = canvasTex((ctx, s) => {
      ctx.fillStyle = '#061019';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = 'rgba(79,240,255,0.55)';
      ctx.lineWidth = 6;
      ctx.strokeRect(18, 18, s - 36, s - 36);
      ctx.fillStyle = '#ffd640';
      ctx.font = `bold ${s * 0.1}px "Arial Black", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('MECH', s / 2, s * 0.34);
      ctx.fillText('BRAWL', s / 2, s * 0.47);
      ctx.fillStyle = 'rgba(140,220,255,0.9)';
      ctx.font = `bold ${s * 0.042}px sans-serif`;
      ctx.fillText('HEAVY DIVISION', s / 2, s * 0.6);
      ctx.fillStyle = 'rgba(255,61,139,0.85)';
      ctx.fillRect(s * 0.2, s * 0.68, s * 0.6, 10);
    }, 512);
    for (const [x, z, rot] of [[-13, -10, 0.5], [13, -10, -0.5]]) {
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(5.2, 3.2),
        new THREE.MeshBasicMaterial({ map: boardTex, toneMapped: false }),
      );
      screen.position.set(x, 4.6, z);
      screen.lookAt(0, 2, 0);
      this.group.add(screen);
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(5.7, 3.3, 0.2),
        new THREE.MeshStandardMaterial({ color: 0x0d1520, metalness: 0.8, roughness: 0.5 }),
      );
      const away = new THREE.Vector3(x, 4.6, z).sub(new THREE.Vector3(0, 2, 0)).normalize();
      frame.position.copy(screen.position).addScaledVector(away, 0.22);
      frame.lookAt(0, 2, 0);
      this.group.add(frame);
    }
  }

  /* ------------------------------ crowd ------------------------------ */
  _buildCrowd() {
    const count = 420;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const palette = [new THREE.Color('#ffd640'), new THREE.Color('#4ff0ff'), new THREE.Color('#ff3d8b'), new THREE.Color('#eaf4ff')];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 16 + Math.random() * 9;
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = 1 + Math.random() * 6;
      positions[i * 3 + 2] = Math.sin(a) * r;
      const c = palette[Math.floor(Math.random() * palette.length)];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({ size: 0.24, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending });
    this.crowd = new THREE.Points(geo, mat);
    this.group.add(this.crowd);

    // tiered stands
    const standMat = new THREE.MeshStandardMaterial({ color: 0x0a1119, metalness: 0.5, roughness: 0.8 });
    for (let i = 0; i < 3; i++) {
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(15 + i * 3, 15 + i * 3, 1.2 + i * 1.2, 24, 1, true), standMat);
      stand.position.y = 1.4 + i * 0.9;
      stand.material.side = THREE.DoubleSide;
      this.group.add(stand);
    }
  }

  /* ------------------------------ lights ----------------------------- */
  _buildLights() {
    this.scene.add(new THREE.HemisphereLight(0x8fd8ff, 0x1a2434, 0.32));
    const key = new THREE.DirectionalLight(0xffffff, 1.55);
    key.position.set(6, 14, 8);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -14;
    key.shadow.camera.right = 14;
    key.shadow.camera.top = 14;
    key.shadow.camera.bottom = -14;
    key.shadow.camera.far = 45;
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.03;
    this.keyLight = key;
    this.scene.add(key);

    const rim1 = new THREE.PointLight(0x59d8ff, 42, 24, 2);
    rim1.position.set(-8, 5, -6);
    this.scene.add(rim1);
    const rim2 = new THREE.PointLight(0xff9a3c, 32, 24, 2);
    rim2.position.set(8, 5, 6);
    this.scene.add(rim2);
    this.rim1 = rim1;
    this.rim2 = rim2;

    this.ringLight = new THREE.SpotLight(0xffffff, 260, 40, 0.7, 0.5, 1.6);
    this.ringLight.position.set(0, 12, 2);
    this.ringLight.target.position.set(0, 0, 0);
    this.scene.add(this.ringLight);
    this.scene.add(this.ringLight.target);
  }

  /* ------------------------------ sparks ----------------------------- */
  _buildSparks() {
    const max = 700;
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(max * 3);
    const colors = new Float32Array(max * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.17,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.sparkGeo = geo;
    this.sparkMat = mat;
    this.sparks = new THREE.Points(geo, mat);
    this.sparks.frustumCulled = false;
    this.group.add(this.sparks);
    this.sparkData = new Array(max).fill(null).map(() => ({ alive: false, life: 0, maxLife: 1, vel: new THREE.Vector3(), pos: new THREE.Vector3(), color: new THREE.Color() }));
    this._posArr = positions;
    this._colArr = colors;
    this.sparkCount = max;
  }

  burst(pos, color = 0xffd640, count = 24, power = 1) {
    let spawned = 0;
    for (let i = 0; i < this.sparkCount && spawned < count; i++) {
      const idx = (this._sparkIndex + i) % this.sparkCount;
      const s = this.sparkData[idx];
      if (s.alive) continue;
      s.alive = true;
      s.life = 0;
      s.maxLife = 0.35 + Math.random() * 0.45;
      s.pos.copy(pos);
      s.vel.set((Math.random() - 0.5) * 9 * power, Math.random() * 6 * power + 1, (Math.random() - 0.5) * 9 * power);
      s.color.set(color).offsetHSL((Math.random() - 0.5) * 0.06, 0, Math.random() * 0.2);
      this._sparkIndex = idx + 1;
      spawned++;
    }
  }

  dustRing(pos, color = 0x8fd8ff, count = 14) {
    for (let i = 0; i < count; i++) {
      const idx = (this._sparkIndex + i) % this.sparkCount;
      const s = this.sparkData[idx];
      if (s.alive) continue;
      const a = Math.random() * Math.PI * 2;
      s.alive = true;
      s.life = 0;
      s.maxLife = 0.5 + Math.random() * 0.5;
      s.pos.set(pos.x + Math.cos(a) * 0.4, pos.y, pos.z + Math.sin(a) * 0.4);
      s.vel.set(Math.cos(a) * 4, 0.8 + Math.random(), Math.sin(a) * 4);
      s.color.set(color);
      this._sparkIndex = idx + 1;
    }
  }

  /* ------------------------------- cover ----------------------------- */
  spawnCovers() {
    for (const c of this.covers) {
      this.group.remove(c.mesh);
      c.mesh.traverse?.((o) => o.geometry?.dispose?.());
    }
    this.covers = [];
    const layout = [
      { x: -3.3, z: -2.2, w: 1.5, h: 1.25, d: 1.5, hp: 150 },
      { x: 3.3, z: -2.2, w: 1.5, h: 1.25, d: 1.5, hp: 150 },
      { x: 0, z: -5.9, w: 3.0, h: 1.0, d: 0.8, hp: 220, barrier: true },
      { x: -5.5, z: 1.2, w: 1.3, h: 2.0, d: 1.3, hp: 260, pillar: true },
      { x: 5.5, z: 1.2, w: 1.3, h: 2.0, d: 1.3, hp: 260, pillar: true },
      { x: -2.9, z: 3.4, w: 1.3, h: 1.2, d: 1.3, hp: 140 },
      { x: 2.9, z: 3.4, w: 1.3, h: 1.2, d: 1.3, hp: 140 },
      { x: 0, z: 6.2, w: 3.0, h: 1.0, d: 0.8, hp: 220, barrier: true },
    ];
    for (const spec of layout) {
      const mesh = this._makeCover(spec);
      this.group.add(mesh);
      const cover = {
        mesh,
        spec,
        hp: spec.hp,
        maxHp: spec.hp,
        alive: true,
        box: {
          minX: spec.x - spec.w / 2,
          maxX: spec.x + spec.w / 2,
          minZ: spec.z - spec.d / 2,
          maxZ: spec.z + spec.d / 2,
        },
      };
      mesh.userData.cover = cover;
      this.covers.push(cover);
    }
  }

  _makeCover(spec) {
    const g = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({ color: 0x38465c, metalness: 0.8, roughness: 0.45 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x161e2a, metalness: 0.6, roughness: 0.6 });
    const accent = new THREE.MeshStandardMaterial({ color: 0xffc23a, emissive: 0xffa21e, emissiveIntensity: 1.2, metalness: 0.4, roughness: 0.4 });
    const body = new THREE.Mesh(new RoundedBoxGeometry(spec.w, spec.h, spec.d, 2, 0.05), metal);
    body.position.set(spec.x, 0.03 + spec.h / 2, spec.z);
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(spec.w * 1.005, 0.1, spec.d * 1.005), accent);
    stripe.position.set(spec.x, 0.03 + spec.h - 0.14, spec.z);
    g.add(stripe);
    for (const s of [-1, 1]) {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(spec.w * 1.01, spec.h * 0.86, 0.05), dark);
      edge.position.set(spec.x, 0.03 + spec.h / 2, spec.z + (s * spec.d) / 2);
      g.add(edge);
    }
    const label = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.02), accent);
    label.position.set(spec.x, 0.03 + spec.h * 0.6, spec.z + spec.d / 2 + 0.01);
    g.add(label);
    return g;
  }

  damageCover(cover, dmg, point) {
    if (!cover.alive) return;
    cover.hp -= dmg;
    cover.mesh.scale.setScalar(1 + Math.min(0.06, dmg / 900));
    setTimeout(() => cover.mesh && cover.mesh.scale.setScalar(1), 70);
    if (cover.hp <= 0) {
      cover.alive = false;
      cover.mesh.visible = false;
      if (point) this.burst(point, 0xffb347, 40, 1.5);
      this.burst(new THREE.Vector3(cover.spec.x, 1, cover.spec.z), 0x9fb3c8, 20, 1);
    }
  }

  coverBlocking(x, z, r = 0.4) {
    for (const c of this.covers) {
      if (!c.alive) continue;
      const b = c.box;
      const nx = THREE.MathUtils.clamp(x, b.minX, b.maxX);
      const nz = THREE.MathUtils.clamp(z, b.minZ, b.maxZ);
      const dx = x - nx;
      const dz = z - nz;
      if (dx * dx + dz * dz < r * r) return c;
    }
    return null;
  }

  /* ------------------------- environment themes ---------------------- */
  setEnv(id) {
    this.env = id;
    const theme = byId(ENVS, id);
    const fogColors = {
      neutral: ['#0a1220', 0.018],
      foundry: ['#2a1206', 0.026],
      storm: ['#08111f', 0.03],
      lowgrav: ['#150f2b', 0.02],
      cryo: ['#0d2230', 0.055],
    };
    const [fogColor, density] = fogColors[theme.id];
    this.scene.fog = new THREE.FogExp2(fogColor, density);
    this.scene.background = new THREE.Color(fogColor);

    const lightByEnv = {
      neutral: [0x8fd8ff, 0xff9a3c, 0x59d8ff],
      foundry: [0xff8a3a, 0xff4a10, 0xffc46a],
      storm: [0x7fa8ff, 0x8a6dff, 0x5f8dff],
      lowgrav: [0xb08aff, 0xff6ad0, 0x8f6aff],
      cryo: [0xa8f4ff, 0x66d8ff, 0xffffff],
    };
    const [hemi, rimA, rimB] = lightByEnv[theme.id];
    this.rim1.color.setHex(rimA);
    this.rim2.color.setHex(rimB);
    this.keyLight.color.setHex(theme.id === 'foundry' ? 0xffd0a0 : 0xffffff);
    this.ropeMat.color.setHex(theme.id === 'foundry' ? 0xffb14a : theme.id === 'lowgrav' ? 0xc08aff : theme.id === 'cryo' ? 0x9ff2ff : 0x6ff7ff);
    this.ropeMat.emissive.copy(this.ropeMat.color);
    this.floor.material.emissive.setHex(theme.id === 'foundry' ? 0x3a1200 : theme.id === 'cryo' ? 0x0a2e3a : theme.id === 'lowgrav' ? 0x1c1436 : 0x0b2434);

    this._buildHazards(theme.id);
  }

  _buildHazards(id) {
    for (let i = this.hazardMeshes.children.length - 1; i >= 0; i--) {
      const c = this.hazardMeshes.children[i];
      c.geometry?.dispose?.();
      c.material?.dispose?.();
      this.hazardMeshes.remove(c);
    }
    this.hazardMeshes.clear();
    this.hazards = [];

    if (id === 'foundry') {
      const vents = [[-4, 3.5], [4.5, -3.8], [0, 0.5]];
      for (const [x, z] of vents) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.7, 1.05, 20),
          new THREE.MeshBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(x, 0.06, z);
        this.hazardMeshes.add(ring);
        const glow = new THREE.PointLight(0xff6a1a, 22, 7, 2);
        glow.position.set(x, 0.8, z);
        this.hazardMeshes.add(glow);
        this.hazards.push({ type: 'vent', x, z, mesh: ring });
      }
    } else if (id === 'lowgrav') {
      for (let i = 0; i < 18; i++) {
        const rock = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.2 + Math.random() * 0.5, 0),
          new THREE.MeshStandardMaterial({ color: 0x5a4a7a, metalness: 0.4, roughness: 0.8 }),
        );
        rock.position.set((Math.random() - 0.5) * 26, 1 + Math.random() * 10, (Math.random() - 0.5) * 26);
        rock.userData.spin = 0.2 + Math.random();
        rock.userData.base = rock.position.y;
        this.hazardMeshes.add(rock);
        this.hazards.push({ type: 'rock', mesh: rock, base: rock.position.y, offset: Math.random() * 10 });
      }
    } else if (id === 'cryo') {
      const snowCount = 500;
      const pos = new Float32Array(snowCount * 3);
      for (let i = 0; i < snowCount; i++) {
        pos[i * 3] = (Math.random() - 0.5) * 40;
        pos[i * 3 + 1] = Math.random() * 16;
        pos[i * 3 + 2] = (Math.random() - 0.5) * 40;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const snow = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xdff8ff, size: 0.11, transparent: true, opacity: 0.8, depthWrite: false }));
      this.hazardMeshes.add(snow);
      this.snow = snow;
    } else if (id === 'storm') {
      for (const [x, z] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) {
        const rod = new THREE.Mesh(
          new THREE.CylinderGeometry(0.05, 0.12, 6.5, 6),
          new THREE.MeshStandardMaterial({ color: 0x2c3e55, emissive: 0x3f7fff, emissiveIntensity: 1.4, metalness: 0.8, roughness: 0.3 }),
        );
        rod.position.set(x, 3.2, z);
        this.hazardMeshes.add(rod);
      }
    }
  }

  /* ------------------------------- frame ----------------------------- */
  update(dt) {
    this.time += dt;
    // sparks
    const pos = this._posArr;
    const col = this._colArr;
    for (let i = 0; i < this.sparkCount; i++) {
      const s = this.sparkData[i];
      if (!s.alive) {
        pos[i * 3 + 1] = -100;
        continue;
      }
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.alive = false;
        pos[i * 3 + 1] = -100;
        continue;
      }
      s.vel.y -= 16 * dt;
      s.pos.addScaledVector(s.vel, dt);
      if (s.pos.y < 0.07) {
        s.pos.y = 0.07;
        s.vel.y *= -0.35;
        s.vel.x *= 0.7;
        s.vel.z *= 0.7;
      }
      pos[i * 3] = s.pos.x;
      pos[i * 3 + 1] = s.pos.y;
      pos[i * 3 + 2] = s.pos.z;
      const f = 1 - s.life / s.maxLife;
      col[i * 3] = s.color.r * f;
      col[i * 3 + 1] = s.color.g * f;
      col[i * 3 + 2] = s.color.b * f;
    }
    this.sparkGeo.attributes.position.needsUpdate = true;
    this.sparkGeo.attributes.color.needsUpdate = true;

    for (const h of this.hazards || []) {
      if (h.type === 'vent') {
        const pulse = 0.45 + Math.sin(this.time * 3 + h.x) * 0.2;
        h.mesh.material.opacity = pulse;
        h.mesh.rotation.z += dt * 0.4;
      } else if (h.type === 'rock') {
        h.mesh.rotation.y += dt * h.mesh.userData.spin;
        h.mesh.position.y = h.base + Math.sin(this.time * 0.6 + h.offset) * 0.7;
      }
    }
    if (this.snow) {
      const arr = this.snow.geometry.attributes.position.array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i + 1] -= dt * (1.4 + (i % 5) * 0.12);
        arr[i] += dt * 0.35;
        if (arr[i + 1] < 0) arr[i + 1] = 16;
      }
      this.snow.geometry.attributes.position.needsUpdate = true;
    }
    if (this.rigHoop) this.rigHoop.rotation.z += dt * 0.12;
    if (this.crowd) this.crowd.rotation.y += dt * 0.01;
  }

  lightningFlash() {
    const prev = this.ringLight.intensity;
    this.ringLight.intensity = prev + 900;
    setTimeout(() => (this.ringLight.intensity = prev), 90);
    setTimeout(() => (this.ringLight.intensity = prev + 400), 160);
    setTimeout(() => (this.ringLight.intensity = prev), 260);
  }

  resetCovers() {
    this.spawnCovers();
  }
}
