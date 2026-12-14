# Mech Brawl

Arcade mecha boxing in three.js. Pick a frame, arms, shoulder pods, back unit,
visor, paint and arena in a full-screen 3D hangar, then fight a 90-second
broadcast match in an octagon ring.

Every part you pick rebuilds the mecha in real time. No glTF assets: the rig,
weapons and animations are procedural three.js code.

## Run

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # static build in dist/
```

## Controls

| Input | Action |
| --- | --- |
| W A S D | Move (relative to the opponent) |
| Mouse left / J | Left arm strike |
| Mouse right / K | Right arm strike |
| Shift | Guard |
| Space | Dash |
| Q | Shoulder weapon |
| E | Back weapon |

## What is in it

- 3 chassis, 6 arm weapons, 4 shoulder pods, 4 back units, 4 visors,
  6 paints, 5 arenas.
- 8 modifiers, pick two; live spec bars for armor, speed, power and heat.
- Fight: guard and guard break, combos, crits, hitspark, hit-stop, camera
  shake, damage numbers, announcer, projectiles and missiles.
- 8 destructible cover pieces, 4 environmental hazards (foundry, ion storm,
  low gravity, cryo), rival AI with three builds.
- Bloom post-processing, Bungee/Outfit UI, clipped arcade panels.

## Layout

- `src/main.js` renderer, composer, screen switching.
- `src/mecha.js` mecha rig, weapons, paint tween, animations.
- `src/game.js` fighters, combat, projectile, abilities, match flow.
- `src/arena.js` arena, sky, ring, crowd, covers, environment effects.
- `src/configurator.js` hangar UI and live rebuild.
- `src/data.js` all part, modifier and arena data plus stat solver.
- `src/audio.js` WebAudio synth sound effects.
