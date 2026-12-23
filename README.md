# Aethelia: Chronicles of the Titan

A 3D open-world action RPG website inspired by *Xenoblade Chronicles*, built with **Three.js**, custom **GLSL shaders**, **UnrealBloomPass** post-processing, and procedural **Web Audio**.

## Features

- **Sweeping Highland World**: Rolling sunlit meadows, a winding shimmering river (Fresnel + animated ripples), ancient stone ruins, glowing Aether crystals, drifting pollen motes, floating sky islands, and a colossal ancient Titan silhouette on the horizon.
- **Custom Shaders & Atmosphere**: Dynamic GLSL sky dome with drifting painted clouds and three time-of-day presets (**Morning**, **High Noon**, **Amber Dusk**), plus thousands of instanced wind-swaying grass blades.
- **Positional Arts Combat**:
  - Seamless auto-attacks + `1`–`4` Arts bar + central **Aegis Nova** Talent Art (`Q` / `5`).
  - Positional bonuses (**REAR +80%**, **FLANK +60%**).
  - **Break → Topple** combo system that knocks enemies down and guarantees critical strikes.
  - Companion AI (**Lyra**) who follows you, chips in damage, and casts healing auras when HP runs low.
- **Procedural Audio**: Synthesized ambient highland wind, sword slashes, crystal hits, combo chimes, level-up fanfares, and landmark discovery harp chords.
- **Quality Presets**: Live **Low / Medium / High** graphics toggle adjusting pixel ratio, grass density, and bloom.

## Controls

| Action | Key / Input |
| :--- | :--- |
| Move | `W` `A` `S` `D` / Arrow Keys |
| Sprint | `Shift` |
| Jump | `Space` |
| Rotate Camera | Click & Drag Mouse |
| Zoom | Mouse Wheel |
| Lock / Cycle Target | `Tab` or Click Enemy |
| Quick Strike | `F` or Click |
| Arts | `1` Rift Slash, `2` Aether Edge, `3` Titan Crash, `4` Solace Pulse |
| Talent Art (Aegis Nova) | `Q` or `5` |
| Cycle Time of Day | `T` |
| Pause / Controls | `Esc` |

## Run Locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```
