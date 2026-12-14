import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { byId, CHASSIS, ARMS, SHOULDER, BACK, VISOR, PAINTS } from './data.js';

/* ------------------------------------------------------------------ *
 * Small geometry helpers, cached so repeated parts share buffers.
 * ------------------------------------------------------------------ */
const geoCache = new Map();
function rbox(w, h, d, r = 0.06) {
  const key = `b${w.toFixed(2)}_${h.toFixed(2)}_${d.toFixed(2)}_${r.toFixed(2)}`;
  if (!geoCache.has(key)) geoCache.set(key, new RoundedBoxGeometry(w, h, d, 2, r));
  return geoCache.get(key);
}
function cyl(rt, rb, h, seg = 10) {
  const key = `c${rt.toFixed(2)}_${rb.toFixed(2)}_${h.toFixed(2)}_${seg}`;
  if (!geoCache.has(key)) geoCache.set(key, new THREE.CylinderGeometry(rt, rb, h, seg));
  return geoCache.get(key);
}
function ball(r, seg = 14) {
  const key = `s${r.toFixed(2)}_${seg}`;
  if (!geoCache.has(key)) geoCache.set(key, new THREE.SphereGeometry(r, seg, Math.max(6, seg / 2)));
  return geoCache.get(key);
}
function ico(r) {
  const key = `i${r.toFixed(2)}`;
  if (!geoCache.has(key)) geoCache.set(key, new THREE.IcosahedronGeometry(r, 0));
  return geoCache.get(key);
}

const shadowTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(0,0,0,0.72)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.34)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
})();

function add(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/* ------------------------------------------------------------------ */

export class Mecha {
  constructor(build, { shadow = true } = {}) {
    this.build = { ...build };
    this.root = new THREE.Group();
    this.root.name = 'mecha';
    this.velocity = new THREE.Vector3();
    this.anim = {
      t: Math.random() * 10,
      attack: null, // { side, t, dur, hitAt }
      attackT: 0,
      hitT: 0,
      koT: 0,
      dashT: 0,
      guard: 0,
      moveSpeed: 0,
      walkPhase: 0,
      flexT: 0,
    };
    this.look = { primary: new THREE.Color('#d92a3d'), secondary: new THREE.Color('#1b2030'), accent: new THREE.Color('#ffd24a') };
    this.targetLook = { ...this.look };
    this.shield = 0;
    this.guard = 0;
    this.guardTarget = 0;
    this.weaponAnims = new Map();
    this._buildMaterials();
    this._buildRig();
    this._applyBuild(this.build, true);

    this.shadow = null;
    if (shadow) {
      const g = new THREE.PlaneGeometry(3.1, 3.1);
      const m = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.85 });
      this.shadow = new THREE.Mesh(g, m);
      this.shadow.rotation.x = -Math.PI / 2;
      this.shadow.position.y = 0.04;
      this.shadow.renderOrder = 1;
      this.root.add(this.shadow);
    }

    this._buildFocusRing();
    this._buildShield();
  }

  /* ---------------- materials ---------------- */
  _buildMaterials() {
    const p = this.look;
    this.mats = {
      primary: new THREE.MeshStandardMaterial({ color: p.primary, metalness: 0.55, roughness: 0.34, emissive: 0x000000 }),
      secondary: new THREE.MeshStandardMaterial({ color: p.secondary, metalness: 0.65, roughness: 0.5 }),
      accent: new THREE.MeshStandardMaterial({
        color: p.accent,
        emissive: p.accent,
        emissiveIntensity: 0.85,
        metalness: 0.35,
        roughness: 0.3,
      }),
      steel: new THREE.MeshStandardMaterial({ color: 0xa9b6c9, metalness: 0.95, roughness: 0.32 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x151a24, metalness: 0.6, roughness: 0.66 }),
      glass: new THREE.MeshStandardMaterial({
        color: p.accent,
        emissive: p.accent,
        emissiveIntensity: 1.25,
        metalness: 0.2,
        roughness: 0.12,
        transparent: true,
        opacity: 0.92,
      }),
      energy: new THREE.MeshBasicMaterial({
        color: p.accent,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      glow: new THREE.MeshBasicMaterial({ color: p.accent, transparent: true, opacity: 0.8, depthWrite: false }),
    };
    this.mats.accent.emissiveIntensity = 1.15;
  }

  _buildRig() {
    const M = this.mats;

    this.body = new THREE.Group();
    this.root.add(this.body);

    // ---- pelvis / waist ----
    this.pelvis = new THREE.Group();
    this.pelvis.position.y = 1.95;
    this.body.add(this.pelvis);
    add(this.pelvis, rbox(0.82, 0.36, 0.62, 0.1), M.dark);
    add(this.pelvis, rbox(0.58, 0.22, 0.5, 0.06), M.primary, 0, 0.13, 0.02);
    add(this.pelvis, rbox(0.2, 0.16, 0.1, 0.03), M.accent, 0, 0.02, 0.32);
    // hip skirts
    add(this.pelvis, rbox(0.3, 0.5, 0.16, 0.05), M.primary, -0.46, -0.1, 0.12).rotation.z = 0.22;
    add(this.pelvis, rbox(0.3, 0.5, 0.16, 0.05), M.primary, 0.46, -0.1, 0.12).rotation.z = -0.22;

    // ---- torso ----
    this.torso = new THREE.Group();
    this.torso.position.y = 0.2;
    this.pelvis.add(this.torso);

    add(this.torso, rbox(0.66, 0.42, 0.5, 0.1), M.secondary, 0, 0.14, 0);
    add(this.torso, rbox(1.14, 0.82, 0.66, 0.16), M.primary, 0, 0.72, 0);
    add(this.torso, rbox(0.94, 0.3, 0.68, 0.1), M.secondary, 0, 0.33, 0.02);
    // reactor / cockpit window
    add(this.torso, rbox(0.4, 0.3, 0.08, 0.03), M.glass, 0, 0.82, 0.34);
    add(this.torso, rbox(0.5, 0.06, 0.09, 0.02), M.accent, 0, 0.62, 0.35);
    // collar
    add(this.torso, rbox(0.8, 0.13, 0.4, 0.04), M.dark, 0, 1.13, -0.02);
    // shoulder pads
    for (const s of [-1, 1]) {
      const pad = new THREE.Group();
      pad.position.set(s * 0.8, 0.94, 0);
      pad.rotation.z = -s * 0.16;
      this.torso.add(pad);
      add(pad, rbox(0.52, 0.42, 0.66, 0.12), M.primary, 0, 0.06, 0);
      add(pad, rbox(0.54, 0.1, 0.68, 0.04), M.accent, 0, -0.12, 0);
      add(pad, rbox(0.36, 0.16, 0.18, 0.04), M.dark, s * 0.04, 0.26, -0.06);
      this[`pad${s < 0 ? 'L' : 'R'}`] = pad;
    }
    // chest side vents
    add(this.torso, rbox(0.1, 0.34, 0.28, 0.03), M.dark, -0.45, 0.85, 0.2).rotation.z = 0.1;
    add(this.torso, rbox(0.1, 0.34, 0.28, 0.03), M.dark, 0.45, 0.85, 0.2).rotation.z = -0.1;

    // ---- head ----
    this.head = new THREE.Group();
    this.head.position.set(0, 1.38, 0.02);
    this.head.scale.setScalar(1.3);
    this.torso.add(this.head);
    add(this.head, cyl(0.09, 0.12, 0.16), M.dark, 0, -0.04, 0);
    add(this.head, rbox(0.4, 0.32, 0.38, 0.08), M.secondary, 0, 0.1, 0);
    add(this.head, rbox(0.44, 0.1, 0.34, 0.03), M.primary, 0, 0.24, -0.01);
    add(this.head, rbox(0.32, 0.09, 0.06, 0.02), M.glass, 0, 0.1, 0.199);
    add(this.head, rbox(0.06, 0.2, 0.1, 0.02), M.dark, -0.22, 0.04, 0.12);
    add(this.head, rbox(0.06, 0.2, 0.1, 0.02), M.dark, 0.22, 0.04, 0.12);
    this.headMount = new THREE.Group();
    this.headMount.position.set(0, 0.24, 0.02);
    this.head.add(this.headMount);

    // ---- backpack ----
    this.backMount = new THREE.Group();
    this.backMount.position.set(0, 0.8, -0.46);
    this.torso.add(this.backMount);
    add(this.backMount, rbox(0.9, 0.68, 0.26, 0.08), M.dark, 0, 0, -0.05);
    add(this.backMount, rbox(0.78, 0.1, 0.24, 0.03), M.accent, 0, 0.22, -0.04);

    // ---- shoulder gear mounts ----
    this.shoulderMountL = new THREE.Group();
    this.shoulderMountL.position.set(-0.8, 1.14, 0.02);
    this.torso.add(this.shoulderMountL);
    this.shoulderMountR = new THREE.Group();
    this.shoulderMountR.position.set(0.8, 1.14, 0.02);
    this.torso.add(this.shoulderMountR);

    // ---- arms ----
    this.armL = this._buildArm(-1);
    this.armR = this._buildArm(1);

    // ---- legs ----
    this.legL = this._buildLeg(-1);
    this.legR = this._buildLeg(1);

    this.joints = {
      torso: this.torso,
      head: this.head,
      shoulderL: this.armL.shoulder,
      elbowL: this.armL.elbow,
      wristL: this.armL.wrist,
      shoulderR: this.armR.shoulder,
      elbowR: this.armR.elbow,
      wristR: this.armR.wrist,
      hipL: this.legL.hip,
      kneeL: this.legL.knee,
      ankleL: this.legL.ankle,
      hipR: this.legR.hip,
      kneeR: this.legR.knee,
      ankleR: this.legR.ankle,
    };

    const base = this._basePose();
    this.pose = {};
    for (const [key, joint] of Object.entries(this.joints)) {
      this.pose[key] = { x: base[key][0], y: base[key][1], z: base[key][2] };
      joint.rotation.set(base[key][0], base[key][1], base[key][2]);
    }
  }

  _buildArm(side) {
    const M = this.mats;
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.68, 0.94, 0);
    this.torso.add(shoulder);

    add(shoulder, ball(0.17, 12), M.steel);
    add(shoulder, cyl(0.15, 0.14, 0.5), M.secondary, 0, -0.27, 0);
    add(shoulder, rbox(0.3, 0.4, 0.34, 0.07), M.primary, 0, -0.3, 0.03);
    add(shoulder, rbox(0.32, 0.08, 0.36, 0.02), M.accent, 0, -0.12, 0.03);

    const elbow = new THREE.Group();
    elbow.position.y = -0.56;
    shoulder.add(elbow);
    add(elbow, ball(0.14, 10), M.steel);

    add(elbow, cyl(0.14, 0.12, 0.44), M.secondary, 0, -0.24, 0);
    add(elbow, rbox(0.34, 0.42, 0.38, 0.08), M.primary, 0, -0.26, 0);
    add(elbow, rbox(0.1, 0.34, 0.12, 0.03), M.accent, side * -0.19, -0.24, 0.06);

    const wrist = new THREE.Group();
    wrist.position.y = -0.5;
    elbow.add(wrist);
    add(wrist, cyl(0.13, 0.15, 0.14), M.dark);
    add(wrist, rbox(0.3, 0.24, 0.28, 0.07), M.secondary, 0, -0.14, 0.05);
    this[`weaponMount${side < 0 ? 'L' : 'R'}`] = new THREE.Group();
    this[`weaponMount${side < 0 ? 'L' : 'R'}`].position.set(0, -0.2, 0.1);
    wrist.add(this[`weaponMount${side < 0 ? 'L' : 'R'}`]);

    return { shoulder, elbow, wrist, side };
  }

  _buildLeg(side) {
    const M = this.mats;
    const hip = new THREE.Group();
    hip.position.set(side * 0.34, -0.1, 0);
    this.pelvis.add(hip);
    add(hip, ball(0.18, 12), M.steel);
    add(hip, rbox(0.4, 0.7, 0.46, 0.1), M.primary, 0, -0.38, 0.01);
    add(hip, rbox(0.42, 0.12, 0.48, 0.03), M.accent, 0, -0.12, 0.01);
    add(hip, cyl(0.14, 0.12, 0.34), M.secondary, 0, -0.36, -0.2);

    const knee = new THREE.Group();
    knee.position.y = -0.8;
    hip.add(knee);
    add(knee, ball(0.16, 10), M.steel);
    add(knee, rbox(0.2, 0.2, 0.18, 0.05), M.accent, 0, -0.02, 0.2);
    add(knee, rbox(0.36, 0.66, 0.4, 0.09), M.primary, 0, -0.36, 0);
    add(knee, cyl(0.1, 0.09, 0.5), M.secondary, 0, -0.4, -0.16);

    const ankle = new THREE.Group();
    ankle.position.y = -0.76;
    knee.add(ankle);
    add(ankle, ball(0.12, 8), M.steel);
    add(ankle, rbox(0.44, 0.26, 0.72, 0.08), M.secondary, 0, -0.12, 0.12);
    add(ankle, rbox(0.46, 0.08, 0.3, 0.03), M.accent, 0, -0.02, 0.3);

    return { hip, knee, ankle, side };
  }

  _buildFocusRing() {
    const g = new THREE.RingGeometry(0.55, 0.62, 32);
    const m = new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    this.focusRing = new THREE.Mesh(g, m);
    this.focusRing.rotation.x = -Math.PI / 2;
    this.root.add(this.focusRing);
    this.focusPart = null;
    this.focusPulse = 0;
  }

  _buildShield() {
    const g = new THREE.IcosahedronGeometry(1.95, 1);
    const m = new THREE.MeshBasicMaterial({
      color: 0x66e2ff,
      transparent: true,
      opacity: 0,
      wireframe: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.shieldMesh = new THREE.Mesh(g, m);
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(1.8, 24, 16),
      new THREE.MeshBasicMaterial({ color: 0x66e2ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    );
    this.shieldMesh.add(shell);
    this.shieldShell = shell;
    this.shieldMesh.position.y = 1.95;
    this.shieldMesh.visible = false;
    this.root.add(this.shieldMesh);
  }

  /* ---------------- build application ---------------- */
  setBuild(build) {
    const chassisChanged = build.chassis !== this.build.chassis;
    this.build = { ...build };
    if (chassisChanged) {
      this._rebuild();
    } else {
      this._applyBuild(this.build, false);
    }
    this._applyPaint();
    this.anim.flexT = 0.75;
  }

  _rebuild() {
    // Rebuild the frame but keep the transform, shadow and FX nodes.
    const keep = new Set([this.shadow, this.focusRing, this.shieldMesh]);
    const children = [...this.root.children];
    for (const child of children) if (!keep.has(child)) this.root.remove(child);
    this._buildRig();
    this._applyBuild(this.build, true);
    this._applyPaint();
  }

  _applyBuild(build, full) {
    if (full) {
      const chassis = byId(CHASSIS, build.chassis);
      this.body.scale.set(chassis.bulk, chassis.height, chassis.bulk);
      this.mats.primary.emissiveIntensity = 1;
    }
    this._mountWeapon('L', build.armL);
    this._mountWeapon('R', build.armR);
    this._mountShoulderGear(build.shoulder);
    this._mountBackGear(build.back);
    this._mountVisor(build.visor);
    this._applyPaint();
  }

  _clear(group) {
    for (let i = group.children.length - 1; i >= 0; i--) {
      group.remove(group.children[i]);
    }
  }

  _mountWeapon(side, armId) {
    const mount = this[`weaponMount${side}`];
    this._clear(mount);
    const key = `weapon${side}`;
    const group = new THREE.Group();
    mount.add(group);

    const M = this.mats;
    const arm = byId(ARMS, armId);
    const s = side === 'L' ? -1 : 1;

    switch (arm.id) {
      case 'piston': {
        add(group, rbox(0.5, 0.5, 0.56, 0.1), M.primary, 0, -0.02, 0.24);
        add(group, rbox(0.56, 0.5, 0.2, 0.04), M.steel, 0, -0.02, 0.52);
        for (let i = -1; i <= 1; i += 2) {
          add(group, cyl(0.06, 0.06, 0.34), M.steel, i * 0.17, 0.24, 0.26);
          add(group, cyl(0.08, 0.08, 0.1), M.accent, i * 0.17, 0.42, 0.26);
        }
        break;
      }
      case 'plasma': {
        add(group, rbox(0.42, 0.44, 0.4, 0.09), M.secondary, 0, -0.02, 0.18);
        add(group, rbox(0.5, 0.08, 0.2, 0.02), M.accent, 0, 0.22, 0.2);
        const bladeGeo = new THREE.ConeGeometry(0.13, 1.1, 4);
        const blade = add(group, bladeGeo, M.energy, 0, 0.04, 0.8);
        blade.rotation.x = Math.PI / 2;
        blade.scale.set(1, 1, 0.4);
        blade.castShadow = false;
        const core = add(group, new THREE.ConeGeometry(0.05, 1.0, 4), M.accent, 0, 0.04, 0.78);
        core.rotation.x = Math.PI / 2;
        core.castShadow = false;
        add(group, rbox(0.16, 0.3, 0.16, 0.03), M.dark, 0, 0.16, 0.02);
        this.weaponAnims.set(group, 'blade');
        break;
      }
      case 'flail': {
        add(group, rbox(0.42, 0.46, 0.4, 0.09), M.primary, 0, -0.02, 0.16);
        add(group, rbox(0.46, 0.1, 0.24, 0.03), M.accent, 0, 0.2, 0.16);
        const chain = new THREE.Group();
        chain.position.set(0, 0, 0.34);
        group.add(chain);
        for (let i = 0; i < 3; i++) {
          add(chain, ball(0.07, 7), M.steel, 0, 0, 0.1 + i * 0.16);
        }
        const ballGroup = new THREE.Group();
        ballGroup.position.set(0, 0, 0.66);
        chain.add(ballGroup);
        add(ballGroup, ico(0.24), M.steel);
        for (let i = 0; i < 6; i++) {
          const spike = add(ballGroup, new THREE.ConeGeometry(0.06, 0.22, 4), M.accent);
          spike.position.set(Math.cos((i / 6) * Math.PI * 2) * 0.24, 0, Math.sin((i / 6) * Math.PI * 2) * 0.24);
          spike.rotation.z = Math.PI / 2;
          spike.rotation.y = -(i / 6) * Math.PI * 2;
        }
        this.weaponAnims.set(group, 'flail');
        group.userData.chain = chain;
        break;
      }
      case 'arc': {
        add(group, rbox(0.46, 0.46, 0.44, 0.1), M.secondary, 0, -0.02, 0.2);
        add(group, rbox(0.5, 0.12, 0.2, 0.03), M.accent, 0, 0.18, 0.3);
        for (let i = -1; i <= 1; i += 2) {
          const rod = add(group, cyl(0.035, 0.05, 0.4), M.steel, i * 0.15, 0.02, 0.44);
          rod.rotation.x = Math.PI / 2;
          add(group, ball(0.07, 8), M.accent, i * 0.15, 0.02, 0.64);
        }
        this.weaponAnims.set(group, 'arc');
        break;
      }
      case 'cannon': {
        add(group, rbox(0.44, 0.46, 0.5, 0.09), M.primary, 0, -0.02, 0.2);
        const barrel = add(group, cyl(0.13, 0.15, 0.9), M.steel, 0, 0.04, 0.72);
        barrel.rotation.x = Math.PI / 2;
        add(group, cyl(0.18, 0.18, 0.1), M.dark, 0, 0.04, 1.16).rotation.x = Math.PI / 2;
        add(group, rbox(0.2, 0.16, 0.24, 0.03), M.accent, 0, 0.26, 0.24);
        this.weaponAnims.set(group, 'cannon');
        break;
      }
      default: {
        // kinetic glove
        add(group, rbox(0.52, 0.5, 0.54, 0.16), M.primary, 0, -0.02, 0.28);
        add(group, rbox(0.54, 0.2, 0.28, 0.08), M.secondary, 0, 0.2, 0.3);
        for (let i = -1; i <= 1; i++) {
          add(group, rbox(0.14, 0.14, 0.06, 0.02), M.accent, i * 0.15, 0, 0.55);
        }
        add(group, rbox(0.36, 0.14, 0.1, 0.02), M.dark, 0, -0.28, 0.18);
      }
    }
    this[`${key}`] = group;
    this[`${key}Arm`] = arm;
  }

  _mountShoulderGear(id) {
    const M = this.mats;
    const gear = byId(SHOULDER, id);
    for (const mount of [this.shoulderMountL, this.shoulderMountR]) {
      this._clear(mount);
      const g = new THREE.Group();
      mount.add(g);
      switch (gear.id) {
        case 'pod': {
          add(g, rbox(0.5, 0.36, 0.5, 0.08), M.secondary, 0, 0.14, 0);
          for (let i = -1; i <= 1; i++) {
            const tube = add(g, cyl(0.07, 0.08, 0.3), M.dark, i * 0.14, 0.32, 0.12);
            tube.rotation.x = Math.PI / 2;
            add(g, ball(0.055, 8), M.accent, i * 0.14, 0.32, 0.28);
          }
          break;
        }
        case 'aegis': {
          add(g, cyl(0.26, 0.3, 0.12, 6), M.dark, 0, 0.08, 0.04);
          add(g, cyl(0.19, 0.19, 0.05, 6), M.accent, 0, 0.16, 0.04);
          add(g, rbox(0.09, 0.2, 0.26, 0.03), M.steel, 0, 0.26, 0.04).rotation.z = 0.12;
          break;
        }
        case 'sensor': {
          add(g, cyl(0.06, 0.06, 0.5, 8), M.steel, 0, 0.28, 0);
          const dish = add(g, new THREE.ConeGeometry(0.26, 0.16, 12, 1, true), M.steel, 0, 0.52, 0.02);
          dish.rotation.x = -0.5;
          add(g, ball(0.06, 8), M.accent, 0, 0.55, 0.1);
          break;
        }
        default: {
          add(g, rbox(0.34, 0.4, 0.5, 0.08), M.primary, 0, 0.16, -0.04);
          for (let i = -1; i <= 1; i += 2) {
            const fin = add(g, rbox(0.06, 0.42, 0.36, 0.02), M.accent, 0, 0.2, 0);
            fin.position.x = i * 0.18;
            fin.rotation.z = i * 0.2;
          }
        }
      }
    }
  }

  _mountBackGear(id) {
    const M = this.mats;
    const gear = byId(BACK, id);
    this._clear(this.backMount);
    const g = new THREE.Group();
    this.backMount.add(g);
    switch (gear.id) {
      case 'reactor': {
        add(g, rbox(0.56, 0.6, 0.34, 0.08), M.dark, 0, 0, -0.16);
        const core = add(g, cyl(0.22, 0.22, 0.36, 14), M.glass, 0, 0, -0.34);
        core.rotation.x = Math.PI / 2;
        for (let i = 0; i < 3; i++) {
          const fin = add(g, rbox(0.5, 0.08, 0.3, 0.02), M.accent, 0, -0.24 + i * 0.24, -0.3);
          fin.scale.x = 0.7 + i * 0.12;
        }
        break;
      }
      case 'wings': {
        add(g, rbox(0.6, 0.44, 0.3, 0.07), M.secondary, 0, 0, -0.16);
        for (let s = -1; s <= 1; s += 2) {
          const wing = new THREE.Group();
          wing.position.set(s * 0.3, 0.16, -0.2);
          wing.rotation.z = s * 0.5;
          wing.rotation.x = 0.2;
          g.add(wing);
          add(wing, rbox(0.16, 0.9, 0.1, 0.03), M.primary, 0, 0.4, 0);
          add(wing, rbox(0.1, 0.7, 0.04, 0.01), M.accent, s * 0.12, 0.4, 0);
          add(wing, cyl(0.07, 0.05, 0.36), M.steel, 0, -0.14, 0);
        }
        break;
      }
      case 'drone': {
        add(g, rbox(0.56, 0.4, 0.3, 0.07), M.dark, 0, 0, -0.16);
        const drone = new THREE.Group();
        drone.position.set(0.5, 0.5, 0.1);
        g.add(drone);
        add(drone, ball(0.16, 10), M.steel);
        add(drone, new THREE.TorusGeometry(0.24, 0.035, 6, 14), M.accent, 0, 0, 0).rotation.x = Math.PI / 2;
        add(drone, ball(0.05, 6), M.glass, 0, 0, 0.16);
        this.drone = drone;
        this.weaponAnims.set(drone, 'drone');
        break;
      }
      default: {
        add(g, rbox(0.6, 0.5, 0.3, 0.07), M.secondary, 0, 0, -0.16);
        for (let s = -1; s <= 1; s += 2) {
          const tank = add(g, cyl(0.14, 0.14, 0.62, 12), M.primary, s * 0.32, 0, -0.26);
          tank.rotation.x = 0.18;
          add(g, cyl(0.15, 0.15, 0.08, 12), M.accent, s * 0.32, 0.28, -0.24).rotation.x = 0.18;
        }
      }
    }
  }

  _mountVisor(id) {
    const M = this.mats;
    const visor = byId(VISOR, id);
    this._clear(this.headMount);
    const g = new THREE.Group();
    this.headMount.add(g);
    switch (visor.id) {
      case 'targeting': {
        add(g, rbox(0.46, 0.09, 0.16, 0.02), M.dark, 0, -0.04, 0.06);
        add(g, rbox(0.22, 0.05, 0.06, 0.01), M.glass, 0, -0.04, 0.15);
        add(g, rbox(0.06, 0.16, 0.2, 0.02), M.accent, 0.24, 0.02, 0.02);
        break;
      }
      case 'horn': {
        add(g, rbox(0.36, 0.08, 0.2, 0.02), M.accent, 0, -0.04, 0.05);
        const horn = add(g, new THREE.ConeGeometry(0.09, 0.46, 5), M.steel, 0, 0.12, 0.02);
        horn.rotation.x = -0.3;
        break;
      }
      case 'command': {
        add(g, rbox(0.5, 0.1, 0.18, 0.02), M.accent, 0, -0.04, 0.04);
        for (let i = -1; i <= 1; i += 2) {
          add(g, cyl(0.02, 0.02, 0.34, 6), M.steel, i * 0.2, 0.14, -0.02);
          add(g, ball(0.05, 6), M.glass, i * 0.2, 0.3, -0.02);
        }
        break;
      }
      default: {
        add(g, rbox(0.46, 0.1, 0.2, 0.03), M.secondary, 0, -0.04, 0.04);
        add(g, rbox(0.3, 0.05, 0.06, 0.01), M.glass, 0, -0.04, 0.14);
      }
    }
  }

  _applyPaint() {
    const paint = byId(PAINTS, this.build.paint);
    this.targetLook = {
      primary: new THREE.Color(paint.primary),
      secondary: new THREE.Color(paint.secondary),
      accent: new THREE.Color(paint.accent),
    };
    if (!this._paintInit) {
      this._paintInit = true;
      this.look.primary.copy(this.targetLook.primary);
      this.look.secondary.copy(this.targetLook.secondary);
      this.look.accent.copy(this.targetLook.accent);
      this.mats.primary.color.copy(this.look.primary);
      this.mats.secondary.color.copy(this.look.secondary);
      this.mats.accent.color.copy(this.look.accent);
      this.mats.accent.emissive.copy(this.look.accent);
      this.mats.glass.color.copy(this.look.accent);
      this.mats.glass.emissive.copy(this.look.accent);
      this.mats.energy.color.copy(this.look.accent);
      this.mats.glow.color.copy(this.look.accent);
    }
  }

  /* ---------------- animation ---------------- */
  _basePose() {
    return {
      torso: [-0.04, 0, 0],
      head: [0.04, 0, 0],
      shoulderL: [-0.62, 0.06, -0.2],
      elbowL: [-1.45, 0, 0],
      wristL: [0.3, 0, 0],
      shoulderR: [-0.62, -0.06, 0.2],
      elbowR: [-1.45, 0, 0],
      wristR: [0.3, 0, 0],
      hipL: [0.16, 0.05, -0.09],
      kneeL: [-0.34, 0, 0],
      ankleL: [0.19, 0, 0.09],
      hipR: [-0.14, -0.05, 0.09],
      kneeR: [-0.28, 0, 0],
      ankleR: [0.16, 0, -0.09],
    };
  }

  setDisplayStance(on) {
    this.displayStance = on;
  }

  playAttack(side, duration) {
    if (this.anim.koT > 0) return;
    this.anim.attack = { side, t: 0, dur: duration };
  }

  playHit(strength = 1) {
    this.anim.hitT = Math.min(0.6, 0.25 + strength * 0.25);
    this.hitStrength = strength;
  }

  playKnockout() {
    this.anim.koT = 0.001;
  }

  setGuard(on) {
    this.guardTarget = on ? 1 : 0;
  }

  setMoveSpeed(v) {
    this.anim.moveSpeed = v;
  }

  highlight(part) {
    this.focusPart = part || null;
    this.focusPulse = 1;
  }

  faceTarget(yaw) {
    this.root.rotation.y = yaw;
  }

  update(dt) {
    const a = this.anim;
    a.t += dt;

    // --- paint tween ---
    const c = this.look;
    c.primary.lerp(this.targetLook.primary, Math.min(1, dt * 5));
    c.secondary.lerp(this.targetLook.secondary, Math.min(1, dt * 5));
    c.accent.lerp(this.targetLook.accent, Math.min(1, dt * 5));
    this.mats.primary.color.copy(c.primary);
    this.mats.secondary.color.copy(c.secondary);
    this.mats.accent.color.copy(c.accent);
    this.mats.accent.emissive.copy(c.accent);
    this.mats.glass.color.copy(c.accent);
    this.mats.glass.emissive.copy(c.accent);
    this.mats.energy.color.copy(c.accent);
    this.mats.glow.color.copy(c.accent);

    const accentPulse = 0.72 + Math.sin(a.t * 2.4) * 0.1 + this.focusPulse * 0.9;
    this.mats.accent.emissiveIntensity = accentPulse;

    // --- timers ---
    if (a.attack) {
      a.attack.t += dt;
      if (a.attack.t >= a.attack.dur) a.attack = null;
    }
    if (a.hitT > 0) a.hitT = Math.max(0, a.hitT - dt);
    if (a.flexT > 0) a.flexT = Math.max(0, a.flexT - dt);
    if (a.dashT > 0) a.dashT = Math.max(0, a.dashT - dt);
    if (this.focusPulse > 0) this.focusPulse = Math.max(0, this.focusPulse - dt * 1.6);

    this.guard = THREE.MathUtils.damp(this.guard || 0, this.guardTarget === undefined ? 0 : this.guardTarget, 12, dt);

    // --- base pose ---
    const base = this._basePose();
    const p = {};
    for (const k in base) p[k] = [...base[k]];

    const t = a.t;
    const breathe = Math.sin(t * 1.9) * 0.03;
    const sway = Math.sin(t * 1.3) * 0.035;

    p.torso[0] += breathe * 0.4;
    p.torso[1] += sway;
    p.head[1] += Math.sin(t * 0.55) * 0.16;
    p.head[0] += Math.sin(t * 1.1) * 0.02;

    // showroom stance: arms wide so the mounted weapons read clearly
    if (this.displayStance) {
      p.shoulderL = [-0.3, 0.1, -0.52];
      p.shoulderR = [-0.3, -0.1, 0.52];
      p.elbowL = [-1.05, 0, 0];
      p.elbowR = [-1.05, 0, 0];
      p.wristL = [0.15, 0, 0];
      p.wristR = [0.15, 0, 0];
      p.hipL = [0.06, 0.08, -0.13];
      p.hipR = [-0.06, -0.08, 0.13];
    }

    // guard stance
    if (this.guard > 0.01) {
      const g = this.guard;
      p.shoulderL[0] = THREE.MathUtils.lerp(p.shoulderL[0], -0.95, g);
      p.shoulderR[0] = THREE.MathUtils.lerp(p.shoulderR[0], -0.95, g);
      p.shoulderL[2] = THREE.MathUtils.lerp(p.shoulderL[2], -0.42, g);
      p.shoulderR[2] = THREE.MathUtils.lerp(p.shoulderR[2], 0.42, g);
      p.elbowL[0] = THREE.MathUtils.lerp(p.elbowL[0], -2.05, g);
      p.elbowR[0] = THREE.MathUtils.lerp(p.elbowR[0], -2.05, g);
      p.torso[0] += 0.1 * g;
    }

    // movement
    const mv = Math.min(1, a.moveSpeed);
    if (mv > 0.02) {
      a.walkPhase += dt * (7 + mv * 7);
      const ph = a.walkPhase;
      p.hipL[0] = 0.16 + Math.sin(ph) * 0.42 * mv;
      p.hipR[0] = -0.14 - Math.sin(ph) * 0.42 * mv;
      p.kneeL[0] = -0.34 - Math.max(0, Math.sin(ph + 0.7)) * 0.5 * mv;
      p.kneeR[0] = -0.28 - Math.max(0, Math.sin(ph + Math.PI + 0.7)) * 0.5 * mv;
      p.ankleL[0] = 0.19 + Math.sin(ph + 1.4) * 0.2 * mv;
      p.ankleR[0] = 0.16 + Math.sin(ph + Math.PI + 1.4) * 0.2 * mv;
      p.torso[1] += Math.sin(ph) * 0.1 * mv;
      p.pelvisY = Math.abs(Math.sin(ph)) * 0.05 * mv;
    } else {
      p.pelvisY = 0;
    }
    p.pelvisY = (p.pelvisY || 0) + Math.sin(t * 1.9) * 0.015;

    // attack
    let lunge = 0;
    if (a.attack) {
      const k = a.attack.t / a.attack.dur;
      const ext = Math.sin(Math.min(1, k * 1.15) * Math.PI);
      const side = a.attack.side;
      const sh = side === 'L' ? p.shoulderL : p.shoulderR;
      const el = side === 'L' ? p.elbowL : p.elbowR;
      const wr = side === 'L' ? p.wristL : p.wristR;
      const dir = side === 'L' ? 1 : -1;
      sh[0] = THREE.MathUtils.lerp(sh[0], -1.62, ext);
      sh[2] = THREE.MathUtils.lerp(sh[2], dir * 0.04, ext);
      el[0] = THREE.MathUtils.lerp(el[0], -0.12, ext);
      wr[0] = THREE.MathUtils.lerp(wr[0], 0, ext);
      p.torso[1] = THREE.MathUtils.lerp(p.torso[1], dir * -0.4, ext);
      p.torso[0] = THREE.MathUtils.lerp(p.torso[0], 0.18, ext);
      const other = side === 'L' ? p.shoulderR : p.shoulderL;
      other[0] = THREE.MathUtils.lerp(other[0], -0.8, ext);
      lunge = ext * 0.22;
    }

    // hit reaction
    if (a.hitT > 0) {
      const h = Math.min(1, a.hitT * 3) * (this.hitStrength || 1);
      p.torso[0] = THREE.MathUtils.lerp(p.torso[0], 0.34, h);
      p.torso[1] = THREE.MathUtils.lerp(p.torso[1], Math.sin(t * 40) * 0.12, h);
      p.head[0] = THREE.MathUtils.lerp(p.head[0], 0.3, h);
    }

    // flex / config change flourish
    if (a.flexT > 0) {
      const f = Math.sin((a.flexT / 0.75) * Math.PI);
      p.shoulderL[0] -= f * 0.5;
      p.shoulderR[0] -= f * 0.5;
      p.shoulderL[2] -= f * 0.28;
      p.shoulderR[2] += f * 0.28;
      p.elbowL[0] -= f * 0.2;
      p.elbowR[0] -= f * 0.2;
      p.torso[0] -= f * 0.1;
    }

    // dash lean
    if (a.dashT > 0) {
      p.torso[0] += 0.3 * (a.dashT / 0.35);
    }

    // knockout: slump then tip over
    if (a.koT > 0) {
      a.koT += dt;
      const k = Math.min(1, (a.koT - 0.001) / 1.15);
      const ease = 1 - Math.pow(1 - k, 3);
      this.root.rotation.x = -ease * 1.45;
      this.root.position.y = Math.sin(ease * Math.PI) * 0.15;
      p.torso[0] = 0.3;
      p.head[0] = 0.4;
      for (const s of ['shoulderL', 'shoulderR']) {
        p[s][0] = THREE.MathUtils.lerp(p[s][0], 0.1, ease);
        p[s][2] *= 1 - ease;
      }
      for (const s of ['elbowL', 'elbowR']) p[s][0] = THREE.MathUtils.lerp(p[s][0], -0.2, ease);
      for (const s of ['kneeL', 'kneeR']) p[s][0] = -0.9 * ease;
      p.hipL[0] = 0.2 * ease;
      p.hipR[0] = 0.2 * ease;
      // hold the final frame
      a.attack = null;
    } else {
      // lunge offsets
      this.torso.position.z = THREE.MathUtils.damp(this.torso.position.z, lunge, 22, dt);
    }

    // apply with damping
    const lambda = a.attack ? 26 : 13;
    for (const [key, joint] of Object.entries(this.joints)) {
      const target = p[key];
      const cur = this.pose[key];
      cur.x = THREE.MathUtils.damp(cur.x, target[0], lambda, dt);
      cur.y = THREE.MathUtils.damp(cur.y, target[1], lambda, dt);
      cur.z = THREE.MathUtils.damp(cur.z, target[2], lambda, dt);
      joint.rotation.set(cur.x, cur.y, cur.z);
    }

    this.pelvis.position.y = 1.95 + (p.pelvisY || 0);

    // weapon flourishes
    if (this.weaponAnims) {
      const idle = Math.sin(t * 3) * 0.1;
      for (const [obj, type] of this.weaponAnims) {
        if (!obj.parent) {
          this.weaponAnims.delete(obj);
          continue;
        }
        if (type === 'flail') {
          const chain = obj.userData.chain;
          if (chain) {
            const swing = a.attack ? Math.sin((a.attack.t / a.attack.dur) * Math.PI) : 0;
            chain.rotation.x = idle * 0.4 + swing * 1.2;
            chain.rotation.z = Math.cos(t * 2.2) * 0.2 + swing * 0.4;
          }
        } else if (type === 'drone') {
          obj.position.y = 0.5 + Math.sin(t * 1.8) * 0.09;
          obj.rotation.y += dt * 1.6;
        } else if (type === 'blade') {
          obj.scale.y = 1 + Math.sin(t * 8) * 0.05;
        }
      }
    }

    // shield bubble
    if (this.shieldMesh) {
      const on = this.shield > 0;
      this.shieldMesh.visible = on;
      if (on) {
        const m = this.shieldMesh.material;
        m.opacity = THREE.MathUtils.damp(m.opacity, 0.09 + Math.sin(t * 6) * 0.02, 10, dt);
        this.shieldShell.material.opacity = THREE.MathUtils.damp(this.shieldShell.material.opacity, 0.05, 8, dt);
        this.shieldMesh.rotation.y += dt * 0.5;
        this.shieldMesh.scale.setScalar(1 + Math.sin(t * 3) * 0.02);
      }
    }

    // focus ring on hovered part
    if (this.focusRing) {
      if (this.focusPart) {
        const target = { armL: this.weaponMountL, armR: this.weaponMountR, shoulder: this.shoulderMountL, back: this.backMount, head: this.headMount, chassis: this.torso, paint: this.torso, mods: this.torso, env: this.torso }[this.focusPart];
        if (target) {
          const wp = new THREE.Vector3();
          target.getWorldPosition(wp);
          this.focusRing.position.lerp(new THREE.Vector3(wp.x, wp.y, wp.z), Math.min(1, dt * 10));
          this.focusRing.material.opacity = THREE.MathUtils.damp(this.focusRing.material.opacity, 0.55, 10, dt);
          this.focusRing.lookAt(wp.x, wp.y + 5, wp.z);
        }
      } else {
        this.focusRing.material.opacity = THREE.MathUtils.damp(this.focusRing.material.opacity, 0, 8, dt);
      }
    }

    if (this.shadow) {
      this.shadow.material.opacity = 0.8 - Math.max(0, this.root.position.y) * 0.2;
    }
  }

  dispose() {
    this.root.traverse((o) => {
      if (o.isMesh) {
        o.geometry.dispose?.();
      }
    });
    for (const m of Object.values(this.mats)) m.dispose();
  }
}
