# BEYOND THE HORIZON

*A study in light and gravity.*

![First Light. A copper accretion disc crosses the foreground and curves above the shadow.](media/hero.png)

**[Launch the Observatory](https://nicolasyusim.github.io/beyond-the-horizon/)** · [Run locally](#run-locally) · [Mobile view](media/mobile.png) · [Rendering notes](docs/rendering.md)

The observatory link becomes available with the first GitHub Pages deployment.

## Where does the upper arc come from?

Choose **The Arc** and follow the thin band of gas across the foreground. The light above the shadow comes from the far side of that same disc. Pause the scene and switch off **Lensing** in **Settings → Advanced** to see where the gas would appear if its light travelled in straight lines.

Beyond the Horizon is a physically inspired real-time visualisation of a Schwarzschild black hole. The browser generates the light paths, gas and star field locally. The 23-second **Cinematic Tour** moves from **First Light** through **The Arc** to **Above the Plane**.

## Controls

| Action | Input |
| --- | --- |
| Orbit | Drag with a mouse or finger, or focus the scene and press the arrow keys |
| Zoom | Scroll, pinch or press + / − |
| Pause or resume | Playback button or Space with the scene focused |
| Leave the tour | Drag, zoom, choose a view or select **Stop Tour** |
| Adjust the image | **Settings** offers exposure, animation speed, bloom and quality |
| Export | Camera button, then current or high resolution. The PNG excludes controls |
| Hide or restore the interface | H or the eye button |
| Reset the scene and settings | R or the circular arrow |
| Close a panel | Escape |

Reduced motion starts the scene paused. Selecting a preset then changes the view immediately. A saved still and an explanation appear if the browser lacks the required WebGL 2 features.

## Run locally

Use Node.js 24 and npm. Open the URL printed by Vite.

```sh
npm ci
npm run dev
```

For checks, a production build and a local preview, run

```sh
npm run typecheck
npm test
npm run build
npm run preview
```

The static site lives in `dist/`. Relative asset URLs support project subdirectories. The site uses a local font and needs no credentials or external services.

## How it works

- [Light paths](src/transport.ts) — a fixed observer radius lets the browser integrate a family of planar light paths once. Zoom changes the field of view.
- [Disc and sky](src/shaders/light.frag) — a GLSL shader looks up the paths, composites disc crossings in order and follows escaping light to a procedural sky.
- [Rendering](src/renderer.ts) — Three.js handles the WebGL 2 passes. Linear light is combined with bloom before tone mapping and sRGB conversion.
- [Interaction](src/state.ts) — the [preset path](src/presets.ts), [gestures](src/input.ts) and [controls](src/ui.ts) share one [animation loop](src/main.ts).

The gas is a thin procedural surface. Colours are artistic and the finest ring approximates unresolved higher-order images. See the [model and limitations](docs/rendering.md) for details.

## Licence

[MIT](LICENSE) for the original work. [Third-party notices](THIRD_PARTY_NOTICES.md) cover Three.js and Manrope.
