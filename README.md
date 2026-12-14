<h1 align="center">BEYOND THE HORIZON</h1>
<p align="center"><em>A study in light and gravity.</em></p>

<p align="center">
  <a href="https://nicolasyusim.github.io/beyond-the-horizon/">
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcset="media/readme/poster.webp">
      <img src="media/readme/orbit.webp" width="100%" alt="Open Beyond the Horizon. A copper disc sweeps across the shadow of a black hole as the view rises above the disc.">
    </picture>
  </a>
</p>

<p align="center">
  <a href="https://nicolasyusim.github.io/beyond-the-horizon/"><img src="media/readme/launch.svg" width="294" alt="Launch the Observatory"></a>
</p>
<p align="center">
  <strong><a href="https://nicolasyusim.github.io/beyond-the-horizon/?tour=1">23-second tour</a></strong>
  · <a href="#behind-the-light">Light paths</a>
  · <a href="#run-locally">Run locally</a>
</p>

**Why does a flat disc look like a ring?** Follow the bright band across the foreground. Now look above the shadow. Light from the far side of the same disc has travelled *around* the black hole to reach you.

Drag to orbit. Scroll or pinch to zoom. Pick a star near the rim and follow it as you tilt the disc.

## Choose your viewpoint

Each image opens the live scene with time paused. Drag to look around, or press play to set the gas in motion.

| [First Light](https://nicolasyusim.github.io/beyond-the-horizon/?at=0) | [The Arc](https://nicolasyusim.github.io/beyond-the-horizon/?at=10) | [Above the Plane](https://nicolasyusim.github.io/beyond-the-horizon/?at=22) |
| :---: | :---: | :---: |
| [![A bright stream crosses the shadow at a shallow angle.](media/readme/first-light.webp)](https://nicolasyusim.github.io/beyond-the-horizon/?at=0) | [![An almost edge-on disc forms two arcs around the shadow.](media/readme/the-arc.webp)](https://nicolasyusim.github.io/beyond-the-horizon/?at=10) | [![The view from above reveals tightly wound streams of luminous gas.](media/readme/above-the-plane.webp)](https://nicolasyusim.github.io/beyond-the-horizon/?at=22) |

## Where does the arc go?

Open either frame and switch **Settings → Advanced → Lensing** on and off. The camera, gas and stars stay fixed. With straight rays the upper arc disappears, and a small opaque sphere marks the event horizon.

| [Lensing on](https://nicolasyusim.github.io/beyond-the-horizon/?at=5) | [Lensing off · diagnostic](https://nicolasyusim.github.io/beyond-the-horizon/?at=5&lensing=0) |
| :---: | :---: |
| [![Light bends into a broad arc above the shadow.](media/readme/lensing-on.webp)](https://nicolasyusim.github.io/beyond-the-horizon/?at=5) | [![With straight rays, the arc disappears and the disc looks almost flat.](media/readme/lensing-off.webp)](https://nicolasyusim.github.io/beyond-the-horizon/?at=5&lensing=0) |

## Behind the Light

![Side view of a ray from the far side of the disc. Its curved path passes above the event horizon and reaches the observer. The dashed line extends the direction of arrival backwards.](media/readme/path.svg)

Your eye traces the last part of the ray back along a straight line. That places the far side of the disc higher in the sky than it really is. The dashed line shows that apparent direction.

Beyond the Horizon is a **physically inspired real-time visualisation** of a Schwarzschild black hole. The event horizon is the boundary beyond which light cannot escape. The shadow forms where the black hole captures rays that would otherwise reach the background sky. Gas in the foreground can still shine across it.

### Rendering in a browser

<p>
  <img src="media/readme/stack.svg" width="516" alt="WebGL 2, Three.js, GLSL, TypeScript and Vite">
</p>

The camera stays at a fixed radius. That single constraint lets the browser calculate **3,073 light paths once** and reuse them for every orbit. Zoom changes the field of view.

1. [Trace the rays](src/transport.ts). A fourth-order Runge–Kutta solver samples paths most densely near the boundary between capture and escape.
2. [Find the light](src/shaders/light.frag). A fragment shader looks up each ray, combines up to two disc crossings from front to back and samples the sky if the ray escapes.
3. [Develop the image](src/renderer.ts). Bloom is added in linear light before tone mapping and conversion to sRGB.

The gas is a thin procedural surface. Its colours are artistic, and the finest ring approximates higher-order images. The model has no fluid dynamics or observational calibration. [Read the equations and limitations](docs/rendering.md).

## At the controls

| To | Use |
| --- | --- |
| Orbit and zoom | Drag and scroll, pinch on touchscreens, or focus the scene and use the arrow keys and <kbd>+</kbd> / <kbd>−</kbd> |
| Pause or resume | The playback button or <kbd>Space</kbd> with the scene focused |
| Leave the tour | Drag, zoom, select a view or choose **Stop Tour** |
| Adjust the image | **Settings** for exposure, speed, bloom and quality |
| Save a clean PNG | The camera button, then current or high resolution |
| Hide or restore the controls | <kbd>H</kbd> or the eye button |
| Reset the scene | <kbd>R</kbd> or the circular arrow |
| Close a panel | <kbd>Esc</kbd> |

With reduced motion enabled, the scene starts paused and views change instantly. Select **Cinematic Tour** to start the tour manually. Browsers without the required WebGL 2 features show a saved frame.

[Desktop screenshot](media/hero.png) · [Mobile layout](media/mobile.png) · [Camera path](src/presets.ts) · [Input](src/input.ts) · [State](src/state.ts) · [Render loop](src/main.ts)

## Run locally

Use Node.js 24 and npm. Open the URL printed by Vite.

```sh
npm ci
npm run dev
```

Check the types, run the tests and preview a production build.

```sh
npm run typecheck
npm test
npm run build
npm run preview
```

The static site lives in `dist/`. Relative paths support project subdirectories. The font, shaders and procedural textures need no external services or API keys.

## Licence

[MIT](LICENSE) covers the original work. See [third-party notices](THIRD_PARTY_NOTICES.md) for Three.js and Manrope.
