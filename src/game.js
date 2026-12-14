import * as THREE from 'three';
import { Mecha } from './mecha.js';
import { Arena } from './arena.js';
import { solveStats, byId, ENVS, OPPONENTS } from './data.js';

const RING_RADIUS = 7.2;
const MATCH_TIME = 90;
const UP = new THREE.Vector3(0, 1, 0);

class Fighter {
  constructor(build, isPlayer, label) {
    this.build = build;
    this.isPlayer = isPlayer;
    this.label = label;
    this.stats = solveStats(build);
    this.rig = new Mecha(build);
    this.maxHp = this.stats.maxHp;
    this.hp = this.maxHp;
    this.guardMax = this.stats.guardMax;
    this.guard = this.guardMax;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.y = 0;
    this.vy = 0;
    this.facing = 0;
    this.radius = 0.72;
    this.attack = null;
    this.coolL = 0;
    this.coolR = 0;
    this.stun = 0;
    this.guarding = false;
    this.guardWant = false;
    this.shield = 0;
    this.buffT = 0;
    this.anchorT = 0;
    this.repairT = 0;
    this.dashCd = 0;
    this.dashT = 0;
    this.invuln = 0;
    this.abilityCd = 0;
    this.ultCd = 0;
    this.droneCd = 6;
    this.heat = 0;
    this.overheatT = 0;
    this.lockHits = 0;
    this.combo = 0;
    this.comboT = 0;
    this.hitLanded = 0;
    this.damageDone = 0;
    this.maxCombo = 0;
    this.guardRegenDelay = 0;
    this.missileQueue = 0;
    this.missileTimer = 0;
    this.slamPending = false;
    this.jumpSlam = false;
    this.ko = false;
    this.move = new THREE.Vector2();
    this.faceYaw = 0;
  }

  applyRig() {
    this.rig.root.position.set(this.pos.x, this.y, this.pos.z);
  }
}

export class Fight {
  constructor({ audio, onEnd }) {
    this.audio = audio;
    this.onEnd = onEnd;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 260);
    this.camera.position.set(0, 12, 16);
    this.arena = new Arena(this.scene);
    this.state = 'idle';
    this.time = 0;
    this.hitStop = 0;
    this.shake = 0;
    this.timer = MATCH_TIME;
    this.projectiles = [];
    this.stormTimer = 5;
    this.stormWarning = null;
    this.env = 'neutral';
    this.player = null;
    this.opp = null;
    this.active = false;
    this.keys = new Set();
    this.comboTimer = 0;
    this.stats = { hits: 0, damage: 0, maxCombo: 0 };
    this._bindInput();
    this._buildStormMarker();
    this._dom = this._collectDom();
    this._announceTimeout = null;
    this.camPos = new THREE.Vector3(0, 12, 16);
    this.camLook = new THREE.Vector3();
  }

  /* ------------------------------- setup ------------------------------- */
  _collectDom() {
    const $ = (id) => document.getElementById(id);
    return {
      pHp: $('p-hp'),
      pGhost: $('p-hp-ghost'),
      pGd: $('p-gd'),
      oHp: $('o-hp'),
      oGhost: $('o-hp-ghost'),
      oGd: $('o-gd'),
      timer: $('timer'),
      pName: $('p-name'),
      oName: $('o-name'),
      oClass: $('o-class'),
      pAbility: $('p-ability'),
      pUlt: $('p-ult'),
      combo: $('combo'),
      announce: $('announce'),
      envBadge: $('env-badge'),
      dmgLayer: $('damage-layer'),
      abq: $('ab-q'),
      abe: $('ab-e'),
      abs: $('ab-space'),
      screen: $('screen-fight'),
    };
  }

  _buildStormMarker() {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.6, 2.1, 32),
      new THREE.MeshBasicMaterial({ color: 0x6fb6ff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    this.stormMarker = ring;
    this.scene.add(ring);
    this.stormBolt = null;
  }

  start(build, opponentIndex = 0, difficulty = 1) {
    this.clearArena();
    this.build = { ...build };
    this.env = build.env || 'neutral';
    this.arena.setEnv(this.env);

    const spec = OPPONENTS[Math.max(0, Math.min(OPPONENTS.length - 1, opponentIndex))];
    this.opponentSpec = spec;

    this.player = new Fighter(build, true, 'YOU');
    this.opp = new Fighter(spec.build, false, spec.name);
    this.opp.stats.maxHp = Math.round(this.opp.stats.maxHp * difficulty * 0.88);
    this.opp.maxHp = this.opp.stats.maxHp;
    this.opp.hp = this.opp.maxHp;
    this.difficulty = spec.difficulty * difficulty;

    this.scene.add(this.player.rig.root, this.opp.rig.root);
    this.player.pos.set(0, 0, 4.3);
    this.opp.pos.set(0, 0, -4.3);
    this.player.faceYaw = Math.PI;
    this.opp.faceYaw = 0;
    this.player.rig.root.rotation.y = Math.PI;
    this.opp.rig.root.rotation.y = 0;
    this.player.applyRig();
    this.opp.applyRig();

    this.arena.resetCovers();
    this.projectiles.length = 0;
    this.timer = MATCH_TIME;
    this.hitStop = 0;
    this.shake = 0;
    this.comboTimer = 0;
    this.state = 'intro';
    this.introT = 0;
    this.stormTimer = 4 + Math.random() * 3;
    this.stormWarning = null;
    this.stats = { hits: 0, damage: 0, maxCombo: 0 };
    this.active = true;
    this.aiPhase = Math.random() * 6;
    this.aiTimer = 0;
    this.aiStrafe = Math.random() < 0.5 ? 1 : -1;

    this._dom.pName.textContent = (build.chassis || 'vector').toUpperCase() + ' CLASS';
    this._dom.oName.textContent = spec.name;
    this._dom.oClass.textContent = spec.classLabel;
    this.dom = this._dom;
    this.stormMarker.material.opacity = 0;
    const env = byId(ENVS, this.env);
    this._dom.envBadge.textContent = `ARENA MODIFIER · ${env.name} — ${env.tag}`;
    this._updateHUD(true);
    this._announce('ROUND 1', false);
  }

  clearArena() {
    if (this.player) this.scene.remove(this.player.rig.root);
    if (this.opp) this.scene.remove(this.opp.rig.root);
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    this.projectiles.length = 0;
    this.player = null;
    this.opp = null;
    this.state = 'idle';
    this.active = false;
    this.stormMarker.material.opacity = 0;
  }

  /* ------------------------------- input ------------------------------- */
  _bindInput() {
    window.addEventListener('keydown', (e) => {
      if (!this.active) return;
      if (['Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyJ', 'KeyK', 'ShiftLeft', 'ShiftRight'].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      if (this.state !== 'fight') return;
      if (e.code === 'Space') this.tryDash(this.player);
      if (e.code === 'KeyQ') this.useAbility(this.player, this.opp, 'shoulder');
      if (e.code === 'KeyE') this.useAbility(this.player, this.opp, 'back');
      if (e.code === 'KeyJ') this.tryAttack(this.player, this.opp, 'L');
      if (e.code === 'KeyK') this.tryAttack(this.player, this.opp, 'R');
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    const dom = document.getElementById('stage');
    dom.addEventListener('mousedown', (e) => {
      if (!this.active || this.state !== 'fight') return;
      if (e.button === 0) this.tryAttack(this.player, this.opp, 'L');
      if (e.button === 2) this.tryAttack(this.player, this.opp, 'R');
    });
    dom.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /* ------------------------------ helpers ------------------------------ */
  forward(f, target) {
    return new THREE.Vector3().subVectors(target.pos, f.pos).setY(0).normalize();
  }

  dist(a, b) {
    return Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
  }

  insideRing(x, z, margin = 0.6) {
    return Math.hypot(x, z) < RING_RADIUS - margin;
  }

  blocked(x, z) {
    return this.arena.coverBlocking(x, z, 0.55);
  }

  moveFighter(f, desired, dt) {
    // desired is a world-space direction, magnitude 0..1
    const speed = f.stats.speed * (f.guarding ? 0.42 : 1) * (f.overheatT > 0 ? 0.75 : 1) * (f.anchorT > 0 ? 0.35 : 1) * (this.env === 'cryo' ? 0.92 : 1);
    const targetVel = desired.multiplyScalar(speed);
    const accel = f.dashT > 0 ? 30 : 13;
    f.vel.x = THREE.MathUtils.damp(f.vel.x, targetVel.x, accel, dt);
    f.vel.z = THREE.MathUtils.damp(f.vel.z, targetVel.z, accel, dt);

    if (f.dashT > 0) {
      f.vel.x += f.dashDir.x * 9;
      f.vel.z += f.dashDir.z * 9;
      f.dashT -= dt;
    }

    const dx = f.vel.x * dt;
    const dz = f.vel.z * dt;
    const nx = f.pos.x + dx;
    const nz = f.pos.z + dz;
    if (this.insideRing(nx, nz) && !this.blocked(nx, nz)) {
      f.pos.x = nx;
      f.pos.z = nz;
    } else {
      if (this.insideRing(nx, f.pos.z) && !this.blocked(nx, f.pos.z)) f.pos.x = nx;
      else f.vel.x *= -0.1;
      if (this.insideRing(f.pos.x, nz) && !this.blocked(f.pos.x, nz)) f.pos.z = nz;
      else f.vel.z *= -0.1;
    }

    // keep the fighters apart
    const other = f === this.player ? this.opp : this.player;
    if (other) {
      const d = this.dist(f, other);
      const min = f.radius + other.radius + 0.15;
      if (d < min && d > 0.001) {
        const push = (min - d) * 0.5;
        const nx2 = (f.pos.x - other.pos.x) / d;
        const nz2 = (f.pos.z - other.pos.z) / d;
        f.pos.x += nx2 * push;
        f.pos.z += nz2 * push;
        other.pos.x -= nx2 * push;
        other.pos.z -= nz2 * push;
      }
    }
  }

  faceOff(f, target, dt) {
    const d = new THREE.Vector3().subVectors(target.pos, f.pos);
    if (d.lengthSq() < 0.01) return;
    const want = Math.atan2(d.x, d.z);
    let diff = want - f.faceYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    f.faceYaw += diff * Math.min(1, dt * 9);
    f.rig.root.rotation.y = f.faceYaw;
  }

  /* ------------------------------ combat ------------------------------ */
  tryAttack(f, target, side) {
    if (!f || f.ko || !this.active || this.state !== 'fight') return;
    if (f.stun > 0 || f.overheatT > 0 || f.attack || f.jumpSlam) return;
    if ((f.coolL > 0 && side === 'L') || (f.coolR > 0 && side === 'R')) return;

    const arm = side === 'L' ? f.stats.armL : f.stats.armR;
    const dur = Math.max(0.34, 1 / arm.rate);
    f.attack = { side, t: 0, dur, arm, fired: false, hit: false };
    if (side === 'L') f.coolL = dur * 0.92;
    else f.coolR = dur * 0.92;
    f.rig.playAttack(side, dur);
    const dist = this.dist(f, target);
    this.audio.whoosh();
    if (dist < arm.reach + 1.2) {
      // small forward lunge so melee connects
      const fwd = this.forward(f, target);
      f.vel.addScaledVector(fwd, arm.kind === 'melee' ? 3.4 : 0.4);
    }
  }

  resolveAttack(f, target, dt) {
    const a = f.attack;
    if (!a) return;
    a.t += dt;
    const impactAt = a.dur * 0.48;
    if (!a.fired && a.t >= impactAt) {
      a.fired = true;
      const arm = a.arm;
      f.heat = Math.min(120, f.heat + (arm.heat * (this.env === 'foundry' ? 2 : 1)) / f.stats.heatResist);
      if (arm.kind === 'ranged') {
        this.fireProjectile(f, target, arm);
        this.audio.blast();
        this.shake = Math.max(this.shake, 0.12);
      } else {
        const d = this.dist(f, target);
        if (d <= arm.reach + 0.45 && target.y < 1.5) {
          this.hit(f, target, arm, false);
        } else {
          // whiff: little spark in the air
        }
      }
    }
    if (a.t >= a.dur) f.attack = null;
  }

  hit(attacker, defender, arm, ranged, opts = {}) {
    if (defender.ko || defender.invuln > 0) return;
    const hitPos = new THREE.Vector3(
      (attacker.pos.x + defender.pos.x) / 2,
      2.2 + defender.y + Math.random() * 0.5,
      (attacker.pos.z + defender.pos.z) / 2,
    );
    let damage = arm.damage;
    if (attacker.buffT > 0) damage *= 1.45;
    if (attacker.stats.berserk > 0) damage *= 1 + attacker.stats.berserk * (1 - attacker.hp / attacker.maxHp);
    damage *= 1 + Math.min(0.3, attacker.combo * 0.025);

    let crit = Math.random() < arm.crit;
    if (attacker.lockHits > 0) {
      crit = true;
      attacker.lockHits--;
    }
    if (crit) damage *= 1.75;
    if (ranged) damage *= 0.92;

    const guarding = defender.guarding && defender.stun <= 0 && attacker !== defender;
    let block = false;
    if (guarding) {
      const guardPower = defender.anchorT > 0 ? 0.06 : defender.stats.counter > 0 ? 0.2 : 0.33;
      damage *= guardPower;
      block = true;
      defender.guard = Math.max(0, defender.guard - arm.damage * 0.62);
      defender.guardRegenDelay = 0.9;
      if (defender.guard <= 0) {
        defender.stun = 1.7;
        defender.guard = 0;
        this._announce('GUARD BREAK', true);
        this.audio.metalHit();
      }
      if (defender.stats.counter > 0) {
        const reflect = arm.damage * 0.4;
        this.hit(defender, attacker, { ...arm, damage: reflect, crit: 0, stun: 0 }, false, { silent: true });
      }
    }

    if (defender.shield > 0) {
      const absorbed = Math.min(defender.shield, damage);
      defender.shield -= absorbed;
      damage -= absorbed;
      defender.rig.shield = defender.shield;
      block = true;
      if (defender.shield <= 0) {
        defender.rig.shield = 0;
        this.arena.burst(hitPos, 0x6fe6ff, 30, 1.2);
      }
    }

    damage = Math.max(1, Math.round(damage));
    defender.hp = Math.max(0, defender.hp - damage);
    attacker.damageDone += damage;
    attacker.hitLanded++;

    // combo
    attacker.combo = attacker.comboT > 0 ? attacker.combo + 1 : 1;
    attacker.comboT = 1.5;
    attacker.maxCombo = Math.max(attacker.maxCombo, attacker.combo);
    this.comboTimer = 1.6;

    // stun
    if (arm.stun || attacker.stats.stun) {
      if (Math.random() < 0.35 + attacker.stats.stun) defender.stun = Math.max(defender.stun, 0.45);
    }
    if (!block) {
      defender.rig.playHit(Math.min(1.4, damage / 100));
      defender.hitFlinch = 0.2;
      if (arm.damage > 95) defender.stun = Math.max(defender.stun, 0.3);
    }

    // knockback
    const fwd = this.forward(attacker, defender);
    defender.vel.addScaledVector(fwd, (damage / 90) * (block ? 0.5 : 3.6));
    attacker.vel.addScaledVector(fwd, -0.5);

    // fx
    this.arena.burst(hitPos, crit ? 0xffe066 : block ? 0x7fd0ff : 0xffa040, block ? 10 : crit ? 26 : 18, 1);
    if (!block) this.arena.burst(hitPos, 0xffffff, 6, 0.8);
    this.audio.punch(arm.damage > 90);
    this.audio.metalHit();
    this.shake = Math.min(0.8, this.shake + (block ? 0.08 : 0.12 + damage / 500));
    this.hitStop = Math.max(this.hitStop, block ? 0.02 : damage > 80 ? 0.075 : 0.035);
    this._damageNumber(hitPos, damage, crit, block);
    if (attacker.stats.drain > 0) {
      const heal = Math.round(damage * attacker.stats.drain);
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
    }

    if (defender.hp <= 0) this.ko(defender, attacker);
  }

  ko(loser, winner) {
    if (this.state === 'ko' || this.state === 'over') return;
    this.state = 'ko';
    this.koT = 0;
    loser.ko = true;
    loser.rig.playKnockout();
    loser.shield = 0;
    loser.rig.shield = 0;
    this.audio.ko();
    this.shake = 1;
    this.hitStop = 0;
    this._announce('K.O.', false);
    this.arena.burst(new THREE.Vector3(loser.pos.x, 2, loser.pos.z), 0xffc040, 60, 2);
    this.winner = winner;
    this.loser = loser;
    this._resultShown = false;
  }

  endByTime() {
    const pPct = this.player.hp / this.player.maxHp;
    const oPct = this.opp.hp / this.opp.maxHp;
    const winner = pPct >= oPct ? this.player : this.opp;
    const loser = winner === this.player ? this.opp : this.player;
    this.ko(loser, winner);
  }

  /* ---------------------------- abilities ---------------------------- */
  useAbility(f, target, which) {
    if (!this.active || this.state !== 'fight' || f.ko || f.stun > 0) return;
    const ability = which === 'shoulder' ? f.stats.shoulderAbility : f.stats.backAbility;
    const cdKey = which === 'shoulder' ? 'abilityCd' : 'ultCd';
    if (!ability || f[cdKey] > 0) {
      this.audio.beep(200, 0.08, 0.08);
      return;
    }
    f[cdKey] = ability.cooldown * f.stats.cooldown;
    this.audio.beep(880, 0.12, 0.2);
    this.audio.beep(1320, 0.1, 0.12);

    switch (ability.type) {
      case 'shield':
        f.shield = ability.amount;
        f.rig.shield = ability.amount;
        this._announce('AEGIS ONLINE', false);
        this.arena.burst(new THREE.Vector3(f.pos.x, 2.4, f.pos.z), 0x7fe8ff, 26, 1.2);
        break;
      case 'missiles': {
        f.missileQueue = ability.count;
        f.missileTimer = 0;
        this._announce('MISSILE VOLLEY', false);
        break;
      }
      case 'lock':
        f.lockHits = 3;
        this._announce('TARGET LOCKED', false);
        break;
      case 'slam': {
        const fwd = this.forward(f, target);
        f.dashDir = fwd;
        f.dashT = 0.32;
        f.invuln = 0.25;
        f.slamPending = true;
        this._announce('SHOULDER SLAM', false);
        break;
      }
      case 'overdrive':
        f.buffT = ability.time;
        this._announce('OVERDRIVE', false);
        break;
      case 'slamdown':
        if (f.y === 0) {
          f.jumpSlam = true;
          f.vy = this.env === 'lowgrav' ? 15 : 11;
          f.attack = null;
          this._announce('SKY SLAM', false);
        }
        break;
      case 'repair':
        f.repairT = 3;
        this._announce('REPAIRING', false);
        break;
      case 'anchor':
        f.anchorT = ability.time;
        this._announce('ANCHOR DOWN', false);
        break;
      default:
        break;
    }
    this.shake = Math.max(this.shake, 0.12);
  }

  fireProjectile(owner, target, arm, opts = {}) {
    if (!owner || !target) return;
    const start = new THREE.Vector3(owner.pos.x, 2.4 + owner.y, owner.pos.z).addScaledVector(this.forward(owner, target), 1);
    const geo = new THREE.SphereGeometry(opts.big ? 0.28 : 0.17, 10, 8);
    const mat = new THREE.MeshBasicMaterial({ color: opts.color ?? 0x8ff0ff });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(start);
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(opts.big ? 0.5 : 0.34, 10, 8),
      new THREE.MeshBasicMaterial({ color: opts.color ?? 0x8ff0ff, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    mesh.add(halo);
    this.scene.add(mesh);
    const dir = new THREE.Vector3().subVectors(target.pos, start).normalize();
    const projArm = opts.damage
      ? { damage: opts.damage, crit: opts.crit ?? 0.1, stun: opts.stun ?? 0.2 }
      : arm;
    this.projectiles.push({
      mesh,
      owner,
      target,
      pos: start.clone(),
      vel: dir.multiplyScalar(opts.speed ?? 26),
      damage: projArm.damage,
      homing: opts.homing ?? false,
      life: opts.life ?? 1.6,
      radius: opts.big ? 0.6 : 0.4,
      arm: projArm,
    });
    this.arena.burst(start, 0x9ff0ff, 8, 0.6);
  }

  /* ------------------------------- update ----------------------------- */
  update(dtRaw) {
    if (!this.active || !this.player) return;
    let dt = Math.min(dtRaw, 0.05);
    if (this.hitStop > 0) {
      this.hitStop -= dt;
      dt *= 0.22;
    }
    this.time += dt;

    if (this.state === 'intro') {
      this.introT += dtRaw;
      if (this.introT > 1.7) {
        this.state = 'fight';
        this._announce('FIGHT!', false);
        this.audio.beep(880, 0.16, 0.2);
      }
    }

    if (this.state === 'fight') {
      this.timer -= dtRaw;
      if (this.timer <= 0) {
        this.timer = 0;
        this.endByTime();
      }
      this._playerInput(dt);
      this._ai(dt);
    } else {
      this.player.move.set(0, 0);
      this.opp.move.set(0, 0);
      if (this.player.guardWant) this.player.guardWant = false;
      if (this.opp.guardWant) this.opp.guardWant = false;
    }

    this._tickFighter(this.player, this.opp, dt);
    this._tickFighter(this.opp, this.player, dt);

    this._projectiles(dt);
    this._hazards(dt);
    this.arena.update(dtRaw);
    this._camera(dtRaw);
    this._updateHUD();

    if (this.state === 'ko') {
      this.koT += dtRaw;
      if (this.koT > 2.6 && !this._resultShown) {
        this._resultShown = true;
        this.state = 'over';
        this.active = false;
        const win = this.winner === this.player;
        this.onEnd?.({
          win,
          opponent: this.opponentSpec.name,
          hits: this.player.hitLanded,
          damage: Math.round(this.player.damageDone),
          maxCombo: this.player.maxCombo,
          time: Math.round(MATCH_TIME - this.timer),
        });
      }
    }
  }

  _playerInput(dt) {
    const p = this.player;
    const o = this.opp;
    if (!p || p.ko) return;
    const f = this.forward(p, o);
    const right = new THREE.Vector3().crossVectors(f, UP).normalize();
    let fwd = 0;
    let side = 0;
    if (this.keys.has('KeyW')) fwd += 1;
    if (this.keys.has('KeyS')) fwd -= 1;
    if (this.keys.has('KeyD')) side += 1;
    if (this.keys.has('KeyA')) side -= 1;
    const dir = new THREE.Vector3().addScaledVector(f, fwd).addScaledVector(right, side);
    if (dir.lengthSq() > 1) dir.normalize();
    p.move.set(dir.x, dir.z);
    const guard = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    p.guardWant = guard;
    p.rig.setMoveSpeed(dir.length() * (guard ? 0.5 : 1));
  }

  _ai(dt) {
    const ai = this.opp;
    const p = this.player;
    if (!ai || ai.ko || !p || p.ko) return;
    const d = this.dist(ai, p);
    const armL = ai.stats.armL;
    const armR = ai.stats.armR;
    const reach = Math.max(armL.reach, armR.reach) * (armL.kind === 'ranged' ? 1 : 1) * 0.92;
    const diff = this.difficulty;

    this.aiTimer -= dt;
    if (this.aiTimer <= 0) {
      this.aiTimer = 0.5 + Math.random() * 0.9;
      this.aiStrafe = Math.random() < 0.5 ? -1 : 1;
      this.aiStrafeBias = Math.random();
    }

    let fwd = 0;
    if (d > reach + 0.25) fwd = 1;
    else if (d < reach * 0.55) fwd = -0.7;
    let strafe = this.aiStrafe * (0.45 + (this.aiStrafeBias || 0) * 0.5);
    if (d < 2.2 && Math.random() < 0.02) this.aiStrafe *= -1;

    const toPlayer = this.forward(ai, p);
    const right = new THREE.Vector3().crossVectors(toPlayer, UP).normalize();
    const dir = new THREE.Vector3().addScaledVector(toPlayer, fwd).addScaledVector(right, strafe);
    if (dir.lengthSq() > 1) dir.normalize();
    ai.move.set(dir.x, dir.z);
    ai.rig.setMoveSpeed(dir.length());

    // guard against incoming attacks (decide once per enemy swing)
    const threat = !!(p.attack && d < armL.reach + 2.2);
    if (threat && !ai._guardDecided) {
      ai._guardDecided = true;
      ai.guardWant = Math.random() < 0.4 + diff * 0.35;
    }
    if (!threat) {
      ai._guardDecided = false;
      ai.guardWant = false;
    }
    if (ai.guardWant) ai.rig.setMoveSpeed(0.3);

    // attack decisions
    const canAttack = !ai.attack && ai.stun <= 0 && ai.overheatT <= 0 && !ai.jumpSlam;
    if (canAttack) {
      const inRange = d <= reach + 0.4;
      const chance = inRange ? (0.8 + diff * 0.5) * dt * 3.2 : 0;
      if (Math.random() < chance) {
        const useR = armR.kind === 'ranged' && d > 2.6 ? true : Math.random() < 0.5;
        this.tryAttack(ai, p, useR ? 'R' : 'L');
      }
      if (ai.stats.armL.kind === 'ranged' && d > 3 && d < 12 && Math.random() < dt * 1.1) {
        this.tryAttack(ai, p, 'L');
      }
    }

    if (ai.abilityCd <= 0 && Math.random() < dt * 0.22) this.useAbility(ai, p, 'shoulder');
    if (ai.ultCd <= 0 && Math.random() < dt * 0.18) this.useAbility(ai, p, 'back');
  }

  _tickFighter(f, target, dt) {
    if (!f) return;
    f.coolL = Math.max(0, f.coolL - dt);
    f.coolR = Math.max(0, f.coolR - dt);
    f.abilityCd = Math.max(0, f.abilityCd - dt);
    f.ultCd = Math.max(0, f.ultCd - dt);
    f.dashCd = Math.max(0, f.dashCd - dt);
    f.invuln = Math.max(0, f.invuln - dt);
    f.stun = Math.max(0, f.stun - dt);
    f.comboT = Math.max(0, f.comboT - dt);
    f.droneCd = Math.max(0, f.droneCd - dt);
    f.guardRegenDelay = Math.max(0, f.guardRegenDelay - dt);

    if (f.buffT > 0) {
      f.buffT -= dt;
      f.rig.mats.accent.emissiveIntensity = 2.4 + Math.sin(this.time * 12) * 0.6;
    }
    if (f.anchorT > 0) f.anchorT -= dt;
    if (f.repairT > 0) {
      f.repairT -= dt;
      f.hp = Math.min(f.maxHp, f.hp + (45 / 3) * dt);
    }
    if (f.overheatT > 0) f.overheatT -= dt;
    f.heat = Math.max(0, f.heat - dt * 7 * (this.env === 'foundry' ? 0.7 : 1));

    if (f.build.back === 'drone' && f.droneCd <= 0 && f.hp < f.maxHp * 0.98 && this.state === 'fight') {
      f.droneCd = 12;
      const heal = Math.round(f.maxHp * 0.05 + 25);
      f.hp = Math.min(f.maxHp, f.hp + heal);
      this.arena.burst(new THREE.Vector3(f.pos.x, 2.4, f.pos.z), 0x7bff9a, 18, 0.8);
      if (f.isPlayer) this._damageNumber(new THREE.Vector3(f.pos.x, 3, f.pos.z), heal, false, false, true);
    }

    // heat from attacks
    if (f.heat >= 100) {
      f.heat = 0;
      f.overheatT = 2.2;
      f.attack = null;
      if (f.isPlayer) {
        this._announce('OVERHEAT', true);
        this.audio.beep(140, 0.3, 0.2);
      }
      this.arena.burst(new THREE.Vector3(f.pos.x, 2.6, f.pos.z), 0xff6a2a, 24, 1);
    }

    // guard
    f.guarding = f.guardWant && f.stun <= 0 && !f.attack && !f.jumpSlam && f.overheatT <= 0;
    f.rig.setGuard(f.guarding ? 1 : 0);
    if (!f.guarding && f.guardRegenDelay <= 0 && f.stun <= 0) {
      f.guard = Math.min(f.guardMax, f.guard + f.stats.guardRegen * dt);
    }

    // shoulder slam projectile-ish contact
    if (f.slamPending && f.dashT <= 0) {
      f.slamPending = false;
      if (this.dist(f, target) < 2.8) {
        this.hit(f, target, { ...f.stats.armL, damage: 70, crit: 0.1, stun: 0.6 }, false);
        this.arena.burst(new THREE.Vector3(f.pos.x, 1.6, f.pos.z), 0xffd640, 30, 1.4);
        this.shake = Math.max(this.shake, 0.4);
      }
    }

    // jump slam
    if (f.jumpSlam) {
      const grav = this.env === 'lowgrav' ? 16 : 26;
      f.vy -= grav * dt;
      f.y += f.vy * dt;
      if (f.y <= 0) {
        f.y = 0;
        f.vy = 0;
        f.jumpSlam = false;
        this.arena.dustRing(new THREE.Vector3(f.pos.x, 0.08, f.pos.z), 0xffb347, 26);
        this.shake = Math.max(this.shake, 0.55);
        this.audio.blast();
        const d = this.dist(f, target);
        if (d < 3.4) this.hit(f, target, { ...f.stats.armL, damage: 100, crit: 0.1, stun: 0.8 }, false);
        for (const c of this.arena.covers) {
          if (!c.alive) continue;
          if (Math.hypot(c.spec.x - f.pos.x, c.spec.z - f.pos.z) < 3.4) this.arena.damageCover(c, 90, new THREE.Vector3(c.spec.x, 1.4, c.spec.z));
        }
      }
    }

    // movement
    if (!f.ko) {
      const desired = new THREE.Vector3(f.move.x, 0, f.move.y);
      this.moveFighter(f, desired, dt);
      if (f.move.lengthSq() > 0.02 || f.attack) this.faceOff(f, target, dt);
    }
    f.rig.setMoveSpeed(f.move.length() * (f.guarding ? 0.5 : 1));
    if (f.dashT > 0) f.rig.anim.dashT = 0.3;

    // missiles queued
    if (f.missileQueue > 0) {
      f.missileTimer -= dt;
      if (f.missileTimer <= 0) {
        f.missileTimer = 0.16;
        f.missileQueue--;
        this.fireProjectile(f, target, f.stats.armR, { homing: true, big: true, damage: 48, speed: 19, life: 3, color: 0xffb347 });
      }
    }

    // attack resolution
    if (f.attack) this.resolveAttack(f, target, dt);

    // apply transform
    f.rig.root.position.set(f.pos.x, f.y, f.pos.z);
    f.rig.root.rotation.y = f.faceYaw;
    if (f.ko) f.rig.update(dt);
    else f.rig.update(dt);
  }

  tryDash(f) {
    if (!f || f.ko || f.dashCd > 0 || f.stun > 0) return;
    let dir = new THREE.Vector3(f.move.x, 0, f.move.y);
    if (dir.lengthSq() < 0.05) dir = this.forward(f, f === this.player ? this.opp : this.player);
    dir.normalize();
    f.dashDir = dir;
    f.dashT = 0.3;
    f.dashCd = 1.15;
    f.invuln = 0.22;
    f.rig.anim.dashT = 0.3;
    this.audio.whoosh();
    this.arena.dustRing(new THREE.Vector3(f.pos.x, 0.08, f.pos.z), 0x8fd8ff, 10);
  }

  _projectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.homing && p.target && !p.target.ko) {
        const want = new THREE.Vector3(p.target.pos.x, 2.2 + p.target.y, p.target.pos.z).sub(p.mesh.position).normalize();
        p.vel.normalize().lerp(want, 2.2 * dt).normalize().multiplyScalar(19);
      }
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.y += dt * 4;
      p.mesh.lookAt(p.mesh.position.clone().add(p.vel));

      const cover = this.arena.coverBlocking(p.mesh.position.x, p.mesh.position.z, 0.5);
      let dead = p.life <= 0;
      if (cover) {
        this.arena.damageCover(cover, p.damage * 0.9, p.mesh.position.clone());
        this.arena.burst(p.mesh.position, 0xffb347, 14, 0.9);
        dead = true;
      }
      const foe = p.owner === this.player ? this.opp : this.player;
      if (!dead && foe && !foe.ko) {
        const d = Math.hypot(foe.pos.x - p.mesh.position.x, foe.pos.z - p.mesh.position.z);
        if (d < 0.85 && Math.abs(p.mesh.position.y - (2.2 + foe.y)) < 1.6) {
          this.hit(p.owner, foe, p.arm || { damage: p.damage, crit: 0.05, stun: 0 }, true);
          dead = true;
        }
      }
      if (p.mesh.position.y < 0.3) dead = true;
      if (dead) {
        this.arena.burst(p.mesh.position, 0x8fd8ff, 14, 0.8);
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        p.mesh.material.dispose();
        this.projectiles.splice(i, 1);
      }
    }
  }

  _hazards(dt) {
    if (this.env === 'storm' && this.state === 'fight') {
      if (!this.stormWarning) {
        this.stormTimer -= dt;
        if (this.stormTimer <= 0) {
          const a = Math.random() * Math.PI * 2;
          const r = Math.random() * 5.6;
          this.stormWarning = {
            x: Math.cos(a) * r,
            z: Math.sin(a) * r,
            t: 1.15,
          };
          this.stormMarker.position.set(this.stormWarning.x, 0.09, this.stormWarning.z);
          this.stormMarker.material.opacity = 0.9;
        }
      } else {
        this.stormWarning.t -= dt;
        this.stormMarker.material.opacity = 0.4 + Math.abs(Math.sin(this.time * 14)) * 0.6;
        this.stormMarker.rotation.z += dt * 3;
        if (this.stormWarning.t <= 0) {
          const { x, z } = this.stormWarning;
          this.arena.lightningFlash();
          this.arena.burst(new THREE.Vector3(x, 2, z), 0xbfe0ff, 50, 2);
          this.arena.dustRing(new THREE.Vector3(x, 0.08, z), 0x9fd8ff, 22);
          this._bolt(x, z);
          this.audio.blast();
          for (const f of [this.player, this.opp]) {
            if (!f || f.ko) continue;
            if (Math.hypot(f.pos.x - x, f.pos.z - z) < 2.2) {
              this.hit({ pos: new THREE.Vector3(x, 0, z), stats: { stun: 0 }, buffT: 0, combo: 0, comboT: 0, hp: 1, maxHp: 1, lockHits: 0, damageDone: 0, hitLanded: 0, maxCombo: 0 }, f, { damage: 65, crit: 0.1, stun: 0.9 }, false);
            }
          }
          this.stormWarning = null;
          this.stormMarker.material.opacity = 0;
          this.stormTimer = 4.5 + Math.random() * 3.5;
        }
      }
    }
  }

  _bolt(x, z) {
    if (this.stormBolt) {
      this.scene.remove(this.stormBolt);
      this.stormBolt.geometry.dispose();
      this.stormBolt.material.dispose();
    }
    const pts = [];
    let px = x;
    let pz = z;
    for (let i = 0; i <= 8; i++) {
      pts.push(new THREE.Vector3(px + (Math.random() - 0.5) * 0.5, 11 - i * 1.35, pz + (Math.random() - 0.5) * 0.5));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const bolt = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xcfe8ff, transparent: true, opacity: 1 }));
    this.scene.add(bolt);
    this.stormBolt = bolt;
    setTimeout(() => {
      if (this.stormBolt === bolt) this.scene.remove(bolt);
    }, 160);
  }

  /* ------------------------------- camera ----------------------------- */
  _camera(dt) {
    const p = this.player;
    const o = this.opp;
    if (!p || !o) return;
    const dir = this.forward(p, o);
    const right = new THREE.Vector3().crossVectors(dir, UP).normalize();
    let desired = new THREE.Vector3();
    let look = new THREE.Vector3();

    if (this.state === 'intro') {
      const k = Math.min(1, this.introT / 1.7);
      const angle = this.time * 0.7;
      const orbit = new THREE.Vector3(Math.cos(angle) * 12, 5.5 + (1 - k) * 2, Math.sin(angle) * 12);
      const fightCam = p.pos.clone().addScaledVector(dir, -6.9).add(new THREE.Vector3(0, 3.5, 0)).addScaledVector(right, 1.1);
      desired.copy(orbit).lerp(fightCam, k * k);
      look.copy(new THREE.Vector3(0, 2.3, 0)).lerp(o.pos.clone().lerp(p.pos, 0.35).setY(2.2), k);
    } else if (this.state === 'ko' || this.state === 'over') {
      const loser = this.loser || this.opp;
      const a = this.time * 0.6;
      desired.set(loser.pos.x + Math.cos(a) * 5.5, 3.4, loser.pos.z + Math.sin(a) * 5.5);
      look.set(loser.pos.x, 1.2, loser.pos.z);
    } else {
      const mid = p.pos.clone().lerp(o.pos, 0.5);
      const spread = this.dist(p, o);
      // broadcast-style 3/4 side camera: both fighters stay visible
      const back = 4.2 + spread * 0.65;
      desired.copy(mid).addScaledVector(dir, -back).addScaledVector(right, 2.4);
      desired.y = 4.35 + spread * 0.06;
      look.copy(mid).setY(1.85);
      desired.addScaledVector(right, Math.sin(this.time * 0.35) * 0.35);
    }

    this.camPos.lerp(desired, Math.min(1, dt * (this.state === 'intro' ? 4 : 3.2)));
    this.camLook.lerp(look, Math.min(1, dt * 5));
    const shake = this.shake;
    this.camera.position.copy(this.camPos);
    if (shake > 0.001) {
      this.camera.position.x += (Math.random() - 0.5) * shake;
      this.camera.position.y += (Math.random() - 0.5) * shake * 0.7;
      this.camera.position.z += (Math.random() - 0.5) * shake;
      this.shake *= Math.pow(0.02, dt);
    }
    this.camera.lookAt(this.camLook);
    const wantFov = 58 + this.shake * 12;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, wantFov, 6, dt);
    this.camera.updateProjectionMatrix();
  }

  /* --------------------------------- HUD ------------------------------ */
  _updateHUD(force = false) {
    const d = this.dom;
    const p = this.player;
    const o = this.opp;
    if (!d || !p || !o) return;

    d.pHp.style.width = `${(p.hp / p.maxHp) * 100}%`;
    d.pGhost.style.width = `${(p.hp / p.maxHp) * 100}%`;
    d.oHp.style.width = `${(o.hp / o.maxHp) * 100}%`;
    d.oGhost.style.width = `${(o.hp / o.maxHp) * 100}%`;
    d.pGd.style.width = `${(p.guard / p.guardMax) * 100}%`;
    d.oGd.style.width = `${(o.guard / o.guardMax) * 100}%`;
    d.pHp.classList.toggle('low', p.hp / p.maxHp < 0.28);
    d.oHp.classList.toggle('low', o.hp / o.maxHp < 0.28);

    d.timer.textContent = Math.ceil(this.timer);
    d.timer.classList.toggle('urgent', this.timer < 11);

    const q = p.abilityCd;
    const e = p.ultCd;
    d.pAbility.textContent = q > 0 ? `Q ${q.toFixed(1)}` : 'Q READY';
    d.pUlt.textContent = e > 0 ? `E ${e.toFixed(1)}` : 'E READY';
    d.pAbility.classList.toggle('cool', q > 0);
    d.pUlt.classList.toggle('cool', e > 0);
    d.abq.classList.toggle('ready', q <= 0);
    d.abe.classList.toggle('ready', e <= 0);
    d.abs.classList.toggle('ready', p.dashCd <= 0);
    d.abq.querySelector('i').style.width = `${100 - Math.min(100, (q / (p.stats.shoulderAbility?.cooldown || 10)) * 100)}%`;
    d.abe.querySelector('i').style.width = `${100 - Math.min(100, (e / (p.stats.backAbility?.cooldown || 12)) * 100)}%`;
    d.abs.querySelector('i').style.width = `${100 - Math.min(100, (p.dashCd / 1.15) * 100)}%`;

    if (this.comboTimer > 0) {
      const combo = p.combo;
      if (combo > 1) {
        d.combo.innerHTML = `${combo}<small>HIT COMBO</small>`;
        d.combo.classList.add('show');
        d.combo.style.transform = `translate(-50%, -50%) scale(${1 + Math.min(0.25, combo * 0.02)})`;
      } else {
        d.combo.classList.remove('show');
      }
    } else {
      d.combo.classList.remove('show');
    }
  }

  _announce(text, warn = false) {
    const el = this.dom?.announce;
    if (!el) return;
    el.textContent = text;
    el.classList.remove('show', 'warn');
    void el.offsetWidth;
    el.classList.add('show');
    if (warn) el.classList.add('warn');
  }

  _damageNumber(pos, amount, crit, block, heal = false) {
    const layer = this.dom?.dmgLayer;
    if (!layer) return;
    const v = pos.clone().project(this.camera);
    if (v.z > 1) return;
    const el = document.createElement('div');
    el.className = `dmg${crit ? ' crit' : block ? ' block' : heal ? ' heal' : ''}`;
    el.textContent = `${block && !heal ? 'BLOCK ' : heal ? '+' : ''}${amount}`;
    el.style.left = `${(v.x * 0.5 + 0.5) * window.innerWidth + (Math.random() - 0.5) * 40}px`;
    el.style.top = `${(-v.y * 0.5 + 0.5) * window.innerHeight + (Math.random() - 0.5) * 30}px`;
    layer.appendChild(el);
    setTimeout(() => el.remove(), 900);
    while (layer.children.length > 24) layer.firstChild.remove();
  }

  resize(w, h) {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  stop() {
    this.active = false;
  }
}
