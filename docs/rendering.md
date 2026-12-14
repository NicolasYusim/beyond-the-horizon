# Rendering light around a Schwarzschild black hole

This is a physically inspired real-time visualisation. The ray equation has a physical basis. The emitting material, colour, fine ring and optical response involve artistic choices. No observational calibration or independent numerical validation has been performed.

## One family of rays

Distances use the Schwarzschild radius as the unit. The event horizon is at *r* = 1. A static camera orbits at *r* = 19. Dragging changes the observer's position on that sphere. Zoom changes the lens field of view. The viewer stays above the disc plane, between 0.021 and 1.50 radians of elevation.

Spherical symmetry keeps each light path in a plane through the centre. The shader constructs that plane from the radial camera direction and a tangent determined by the pixel. Let α be the local angle from the inward radial direction, φ the angle swept around the centre, *b* the impact parameter and *u* = 1/*r*. In these units the Schwarzschild null orbit obeys

```text
b = R sin(α) / sqrt(1 − 1/R)
u(0) = 1/R
u′(0) = cos(α) / b
u″(φ) = 1.5 u² − u
```

[transport.ts](../src/transport.ts) integrates 3,073 representative impact parameters once at start-up using fourth-order Runge–Kutta. A quadratic spacing on each side concentrates samples near *b* = √27/2, the critical impact parameter. A small positive divisor bounds the radial limit. Each ray gets at most 384 steps over 4π. The table stores inverse radius, with one additional row for the asymptotic exit angle or a negative status.

- At *u* ≥ 1 the ray is captured. The remaining entries stay at 1.
- At *u* ≤ 0 the ray escapes. A linear interpolation estimates the crossing of zero and the remaining entries stay at zero.
- A ray still in flight at the angular limit is unresolved. Its known foreground intersections remain available. The shader omits background light unless **both** neighbouring columns escaped. This conservative choice can darken a narrow band near the critical curve.

## The image

[light.frag](../src/shaders/light.frag) finds the first disc-plane crossing from the vertical components of the radial and tangent vectors. The next crossing lies π further along the ray. It samples the radial table at both angles, evaluates emission between 2.52 and 14 radii and composites front to back. The dense middle of the disc is opaque and the inner and outer edges fade. The sky uses the same ray's outgoing direction.

The **shadow** is a region of the view deprived of background light by capture. The **event horizon** is a physical boundary in space-time. A foreground emitter can still put light in front of the shadow. The large upper and lower arcs come from different views of the same disc. A narrow, filtered emission band just outside the critical impact parameter represents higher-order images that the two-crossing calculation cannot resolve. Its brightness and width are illustrative. It also respects foreground opacity.

With **Lensing** off, straight lines use the same camera, disc, animation and sky. A unit-radius opaque sphere blocks the background. This diagnostic view removes the higher-order band and all bending. Open `?at=5&lensing=0` for a paused comparison with `?at=5`. Reset restores lensing.

## Gas and stars

Seed 41771 initialises a periodic noise texture in [textures.ts](../src/textures.ts). Stretched noise, warped radial lanes and smaller eddies use coordinates on the disc. A low-frequency flow field bends the lanes. Small concentrations of emission move along them, and a separate falloff dims the outer gas before it becomes transparent. Two overlapping phases limit accumulated shear and give a 22-second pattern cycle. Angular speed scales with radius to the power −3/2. A softened beaming factor uses the projected orbital velocity along each ray, so the asymmetry weakens towards a polar view.

The disc has no vertical structure, fluid dynamics, travel-time delays or spectral transport. Some emission extends within the innermost stable circular orbit at three Schwarzschild radii. This is an artistic continuation of the pattern into a region where stable circular motion would be inappropriate. The copper-to-cream palette encodes relative emission, without inferring temperature.

Stars are seeded in three three-dimensional grids evaluated on the outgoing direction. A local elliptical filter uses neighbouring ray derivatives to spread compressed points. Strongly undersampled stars fade. The faintest population is denser near a procedural band of galactic dust. Neither layer depicts a real catalogue. Extreme magnification, very low resolutions and rapid orbits can still produce small variations in brightness.

## Light and cost

[renderer.ts](../src/renderer.ts) draws one full-screen plane through Three.js and WebGL 2. Linear radiance goes into a half-float target. With bloom enabled, [blur.frag](../src/shaders/blur.frag) thresholds bright regions and downsamples them into four to six levels. [display.frag](../src/shaders/display.frag) adds the filtered light, applies exposure and a per-channel Reinhard curve once, then uses the Three.js sRGB output conversion. HTML sits outside this chain.

[config.ts](../src/config.ts) sets the pixel, pixel ratio, sample and bloom limits. Low, Medium and High use one, two and three spatial samples. The trajectory table and the two disc crossings remain the same. Auto smooths frame intervals, waits at least four seconds between adjustments and delays upgrades for 30 seconds after a downgrade. Auto starts on Medium, allowing up to two internal pixels per CSS pixel on each axis. On coarse-pointer devices it targets a longer frame interval and caps automatic upgrades at Medium. High remains available manually. The tab stops scheduling frames when hidden, and a paused, stationary view only redraws after changes.

The 23-second tour holds First Light until 2.6 seconds and The Arc from 8.6 to 11.2 seconds. The lens begins to pull back before the main rise. Above the Plane settles at 21.5 seconds. The camera and disc clocks can be sampled with `?at=15&capture=1` for a clean, paused frame. Press H to restore the controls.

The PNG path redraws the final pass immediately before `toBlob`. High resolution uses a temporary budget of about 8.3 megapixels and a maximum edge of 4,096 pixels. The original size and settings are restored immediately. The drawing buffer is discarded normally between frames.

## Reading

- [NASA on a warped accretion disc](https://www.nasa.gov/universe/nasa-visualization-shows-a-black-holes-warped-world/) illustrates near-edge-on views and the brightness asymmetry.
- [Eric Bruneton's paper](https://arxiv.org/abs/2010.08735) and [project overview](https://ebruneton.github.io/black_hole_shader/) informed the use of planar rays and precomputation. This implementation uses a fixed observer radius, its own radial table and a simpler star filter.
- The Three.js guides on [colour management](https://threejs.org/manual/pages/color-management.html) and [post-processing](https://threejs.org/manual/pages/post-processing.html) describe the separation between linear lighting and display conversion.
