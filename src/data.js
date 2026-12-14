// Catalogue of every configurable part, plus the stat solver.

export const CHASSIS = [
  {
    id: 'vector',
    name: 'VECTOR',
    tag: 'BALANCED FRAME',
    desc: 'Standard arena frame. Clean handling, no weak spot.',
    bulk: 1,
    height: 1,
    armor: 1,
    speed: 1,
    power: 1,
    guard: 1,
    tagline: 'ALL-ROUNDER',
  },
  {
    id: 'bulwark',
    name: 'BULWARK',
    tag: 'HEAVY FRAME',
    desc: 'Armored slab. Slow feet, huge chin, hits like a truck.',
    bulk: 1.2,
    height: 0.96,
    armor: 1.34,
    speed: 0.8,
    power: 1.14,
    guard: 1.25,
    tagline: 'TANK',
  },
  {
    id: 'wraith',
    name: 'WRAITH',
    tag: 'LIGHT FRAME',
    desc: 'Slim strike frame. Fast hands, thin plating.',
    bulk: 0.88,
    height: 1.04,
    armor: 0.8,
    speed: 1.24,
    power: 0.94,
    guard: 0.82,
    tagline: 'SPEEDSTER',
  },
];

export const ARMS = [
  {
    id: 'glove',
    name: 'KINETIC GLOVE',
    tag: 'MELEE · BALANCED',
    desc: 'Standard arena boxing glove. Fast, clean, reliable.',
    kind: 'melee',
    dmg: 68,
    reach: 2.5,
    rate: 1.5,
    heat: 6,
    stun: 0.05,
  },
  {
    id: 'piston',
    name: 'PISTON FIST',
    tag: 'MELEE · HEAVY',
    desc: 'Hydraulic ram. Slow windup, brutal payoff.',
    kind: 'melee',
    dmg: 128,
    reach: 2.3,
    rate: 0.72,
    heat: 15,
    stun: 0.18,
  },
  {
    id: 'plasma',
    name: 'PLASMA EDGE',
    tag: 'MELEE · FAST',
    desc: 'Superheated blade. Sharp reach, hot on the reactor.',
    kind: 'melee',
    dmg: 84,
    reach: 2.95,
    rate: 1.7,
    heat: 17,
    stun: 0.06,
    crit: 0.12,
  },
  {
    id: 'flail',
    name: 'CHAIN FLAIL',
    tag: 'MELEE · LONG',
    desc: 'Whirling spiked ball. Huge reach, awkward recovery.',
    kind: 'melee',
    dmg: 104,
    reach: 3.7,
    rate: 0.9,
    heat: 8,
    stun: 0.14,
  },
  {
    id: 'arc',
    name: 'SHOCK GAUNTLET',
    tag: 'MELEE · STUN',
    desc: 'Arc welder knuckles. Short damage, long stun.',
    kind: 'melee',
    dmg: 58,
    reach: 2.4,
    rate: 1.9,
    heat: 12,
    stun: 0.5,
  },
  {
    id: 'cannon',
    name: 'BURST CANNON',
    tag: 'RANGED · PROJECTILE',
    desc: 'Arm-mounted autocannon. Fire from behind cover.',
    kind: 'ranged',
    dmg: 46,
    reach: 18,
    rate: 2.1,
    heat: 10,
    stun: 0.05,
  },
];

export const SHOULDER = [
  {
    id: 'aegis',
    name: 'AEGIS EMITTER',
    tag: 'DEFENSE · Q',
    desc: 'Bubble shield. Absorbs 160 damage for 6 seconds.',
    stats: { armor: 60, guard: 14 },
    ability: { type: 'shield', amount: 160, time: 6, cooldown: 11, label: 'AEGIS' },
  },
  {
    id: 'pod',
    name: 'MISSILE POD',
    tag: 'OFFENSE · Q',
    desc: 'Three homing rockets. Good from mid range.',
    stats: { armor: 20 },
    ability: { type: 'missiles', count: 3, dmg: 54, cooldown: 9, label: 'VOLLEY' },
  },
  {
    id: 'sensor',
    name: 'SENSOR ARRAY',
    tag: 'TECH · Q',
    desc: 'Target lock. Next three hits are critical.',
    stats: { crit: 0.1 },
    ability: { type: 'lock', cooldown: 10, label: 'LOCK ON' },
  },
  {
    id: 'thruster',
    name: 'THRUSTER FIN',
    tag: 'MOBILITY · Q',
    desc: 'Side boost. Quick dash with a damaging shoulder slam.',
    stats: { speed: 0.14, armor: 10 },
    ability: { type: 'slam', dmg: 70, cooldown: 8, label: 'SLAM' },
  },
];

export const BACK = [
  {
    id: 'reactor',
    name: 'FUSION CORE',
    tag: 'POWER · E',
    desc: 'Overdrive: +45% damage and speed for 6 seconds.',
    stats: { armor: 30, heat: -8 },
    ability: { type: 'overdrive', time: 6, cooldown: 16, label: 'OVERDRIVE' },
  },
  {
    id: 'wings',
    name: 'BOOSTER WINGS',
    tag: 'MOBILITY · E',
    desc: 'Jump and slam the ground. Big area damage.',
    stats: { speed: 0.1 },
    ability: { type: 'slamdown', dmg: 100, cooldown: 12, label: 'SKY SLAM' },
  },
  {
    id: 'drone',
    name: 'REPAIR DRONE',
    tag: 'SUPPORT · E',
    desc: 'Auto-repairs 45 hull every 12 seconds.',
    stats: { armor: 20 },
    ability: { type: 'repair', amount: 45, cooldown: 12, label: 'REPAIR' },
  },
  {
    id: 'ballast',
    name: 'BALLAST RIG',
    tag: 'DEFENSE · E',
    desc: 'Anchor down. Guard absorbs everything for 4 seconds.',
    stats: { armor: 90, guard: 20 },
    ability: { type: 'anchor', time: 4, cooldown: 14, label: 'ANCHOR' },
  },
];

export const VISOR = [
  { id: 'standard', name: 'STANDARD VISOR', tag: 'HEAD · BASIC', desc: 'Clear optics. Small crit boost.', stats: { crit: 0.05 } },
  { id: 'targeting', name: 'TARGETING LENS', tag: 'HEAD · ACCURACY', desc: 'Rangefinder. +12% crit and better tracking.', stats: { crit: 0.12 } },
  { id: 'horn', name: 'RAM HORN', tag: 'HEAD · IMPACT', desc: 'Headbutt crest. +8% melee damage.', stats: { melee: 0.08, armor: 20 } },
  { id: 'command', name: 'COMMAND CROWN', tag: 'HEAD · SUPPORT', desc: 'Command uplink. +10% guard and faster cooldowns.', stats: { guard: 16, cooldown: 0.12 } },
];

export const PAINTS = [
  { id: 'crimson', name: 'CRIMSON VANGUARD', primary: '#d92a3d', secondary: '#1b2030', accent: '#ffd24a', swatch: ['#d92a3d', '#1b2030', '#ffd24a'] },
  { id: 'azure', name: 'AZURE WARDEN', primary: '#2d7ff0', secondary: '#e7eef8', accent: '#5ff0ff', swatch: ['#2d7ff0', '#e7eef8', '#5ff0ff'] },
  { id: 'toxic', name: 'TOXIC CIRCUIT', primary: '#9be822', secondary: '#161c18', accent: '#c6ff38', swatch: ['#9be822', '#161c18', '#c6ff38'] },
  { id: 'void', name: 'VOID CHROME', primary: '#2a2740', secondary: '#0c0d14', accent: '#b96cff', swatch: ['#2a2740', '#0c0d14', '#b96cff'] },
  { id: 'desert', name: 'DESERT FANG', primary: '#d8a15a', secondary: '#3a2a1e', accent: '#ff8a3c', swatch: ['#d8a15a', '#3a2a1e', '#ff8a3c'] },
  { id: 'ghost', name: 'GHOST STEEL', primary: '#dbe6f2', secondary: '#4b5566', accent: '#3ad6ff', swatch: ['#dbe6f2', '#4b5566', '#3ad6ff'] },
];

export const MODS = [
  { id: 'overclock', name: 'OVERCLOCK', desc: '+22% damage, +25% heat.', stats: { damage: 0.22, heat: 25 } },
  { id: 'plating', name: 'REINFORCED PLATING', desc: '+25% hull, -8% speed.', stats: { armor: 0.25, speed: -0.08 } },
  { id: 'feather', name: 'FEATHERWEIGHT', desc: '+18% speed, -10% hull.', stats: { speed: 0.18, armor: -0.1 } },
  { id: 'counter', name: 'COUNTERPUNCHER', desc: 'Guarded hits refill guard and +40% counter damage.', stats: { counter: 0.4 } },
  { id: 'shock', name: 'SHOCK PLATING', desc: 'Hits can stun. +2 stun on every blow.', stats: { stun: 0.2 } },
  { id: 'vampire', name: 'SIPHON COILS', desc: 'Heal for 8% of damage you deal.', stats: { drain: 0.08 } },
  { id: 'berserk', name: 'BERSERKER', desc: 'Up to +45% damage as hull drops.', stats: { berserk: 0.45 } },
  { id: 'coolant', name: 'CRYO COOLANT', desc: 'Heat builds 40% slower.', stats: { heat: -40 } },
];

export const ENVS = [
  { id: 'neutral', name: 'NEUTRAL GRID', tag: 'CLEAN RING', desc: 'No hazard. Pure boxing.' },
  { id: 'foundry', name: 'FOUNDRY FLOOR', tag: 'HEAT', desc: 'Heat builds twice as fast. Vents glow.' },
  { id: 'storm', name: 'ION STORM', tag: 'LIGHTNING', desc: 'Lightning strikes the ring every few seconds.' },
  { id: 'lowgrav', name: 'LOW GRAVITY', tag: 'FLOATING', desc: 'Bigger jumps. Long floaty falls.' },
  { id: 'cryo', name: 'CRYO FOG', tag: 'VISIBILITY', desc: 'Thick fog. Slower feet, slick floor.' },
];

export const OPPONENTS = [
  {
    id: 'scrapjaw',
    name: 'SCRAPJAW',
    classLabel: 'BULWARK',
    taunt: 'COME GET SCRAPPED.',
    difficulty: 0.8,
    build: {
      chassis: 'bulwark',
      armL: 'piston',
      armR: 'glove',
      shoulder: 'pod',
      back: 'ballast',
      visor: 'horn',
      paint: 'desert',
      mods: ['plating', 'shock'],
      env: 'foundry',
    },
  },
  {
    id: 'ironchorus',
    name: 'IRON CHORUS',
    classLabel: 'VECTOR',
    taunt: 'SING FOR ME, PILOT.',
    difficulty: 1,
    build: {
      chassis: 'vector',
      armL: 'plasma',
      armR: 'arc',
      shoulder: 'thruster',
      back: 'wings',
      visor: 'targeting',
      paint: 'azure',
      mods: ['feather', 'counter'],
      env: 'storm',
    },
  },
  {
    id: 'nullprime',
    name: 'NULL PRIME',
    classLabel: 'WRAITH',
    taunt: 'DELETE. DELETE. DELETE.',
    difficulty: 1.2,
    build: {
      chassis: 'wraith',
      armL: 'cannon',
      armR: 'flail',
      shoulder: 'sensor',
      back: 'reactor',
      visor: 'command',
      paint: 'void',
      mods: ['overclock', 'vampire'],
      env: 'lowgrav',
    },
  },
];

export const DEFAULT_BUILD = {
  chassis: 'vector',
  armL: 'glove',
  armR: 'glove',
  shoulder: 'aegis',
  back: 'reactor',
  visor: 'standard',
  paint: 'crimson',
  mods: ['counter', 'plating'],
  env: 'neutral',
};

export const byId = (list, id) => list.find((item) => item.id === id) || list[0];

export const BUILD_KEYS = ['chassis', 'armL', 'armR', 'shoulder', 'back', 'visor', 'paint', 'env'];

/** Combine every choice into one stat block. */
export function solveStats(build) {
  const chassis = byId(CHASSIS, build.chassis);
  const armL = byId(ARMS, build.armL);
  const armR = byId(ARMS, build.armR);
  const shoulder = byId(SHOULDER, build.shoulder);
  const back = byId(BACK, build.back);
  const visor = byId(VISOR, build.visor);
  const mods = (build.mods || []).map((id) => byId(MODS, id));

  const add = (acc, src, key) => acc + (src?.[key] || 0);

  let armorPct = 0;
  let speedPct = 0;
  let damagePct = 0;
  let guardPct = 0;
  let heatPct = 0;
  let crit = 0;
  let meleePct = 0;
  let drain = 0;
  let counter = 0;
  let berserk = 0;
  let stun = 0;
  let cooldown = 1;

  for (const source of [shoulder.stats, back.stats, visor.stats, ...mods.map((m) => m.stats)]) {
    if (!source) continue;
    armorPct += source.armor && Math.abs(source.armor) <= 1 ? source.armor : 0;
    speedPct += source.speed && Math.abs(source.speed) <= 1 ? source.speed : 0;
    damagePct += source.damage || 0;
    guardPct += source.guard || 0;
    heatPct += source.heat || 0;
    crit += source.crit || 0;
    meleePct += source.melee || 0;
    drain += source.drain || 0;
    counter += source.counter || 0;
    berserk += source.berserk || 0;
    stun += source.stun || 0;
    if (source.cooldown) cooldown -= source.cooldown;
  }

  // Flat armor / guard from gear.
  const flatArmor = [shoulder, back, visor].reduce((sum, g) => sum + (g.stats?.armor > 1 ? g.stats.armor : 0), 0);
  const flatGuard = [shoulder, back, visor].reduce((sum, g) => sum + (g.stats?.guard || 0), 0);

  const maxHp = Math.round((900 * chassis.armor + flatArmor) * (1 + armorPct));
  const speed = 3.5 * chassis.speed * (1 + speedPct);
  const guardMax = Math.round((95 + flatGuard * 1.4) * chassis.guard);
  const guardRegen = 15 + guardMax * 0.09;

  const armStats = (arm) => {
    const melee = arm.kind === 'melee' ? 1 + meleePct : 1;
    return {
      id: arm.id,
      name: arm.name,
      kind: arm.kind,
      damage: Math.round(arm.dmg * chassis.power * (1 + damagePct) * melee),
      reach: arm.reach,
      rate: arm.rate,
      heat: Math.max(1, arm.heat * (1 + heatPct / 100)),
      stun: arm.stun || 0,
      crit: Math.min(0.75, (arm.crit || 0) + crit),
      base: arm,
    };
  };

  return {
    chassis,
    armL: armStats(armL),
    armR: armStats(armR),
    maxHp,
    speed,
    guardMax,
    guardRegen,
    crit: Math.min(0.8, crit),
    drain,
    counter,
    berserk,
    stun,
    cooldown: Math.max(0.55, cooldown),
    heatResist: Math.max(0.25, 1 + heatPct / 100),
    power: chassis.power,
    shoulderAbility: shoulder.ability,
    backAbility: back.ability,
    shoulderName: shoulder.name,
    backName: back.name,
  };
}

/** Normalised bars for the spec readout. */
export function statBars(stats) {
  const dmg = Math.max(stats.armL.damage, stats.armR.damage);
  return [
    { key: 'ARMOR', value: stats.maxHp, max: 1900, hot: true },
    { key: 'POWER', value: dmg, max: 220, hot: true },
    { key: 'SPEED', value: stats.speed, max: 5.2 },
    { key: 'REACH', value: Math.max(stats.armL.reach, stats.armR.reach), max: 19 },
    { key: 'GUARD', value: stats.guardMax, max: 260 },
    { key: 'CRIT', value: stats.crit * 100, max: 70, hot: true },
  ];
}
