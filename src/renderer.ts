import {
  WebGLRenderer,
  WebGLRenderTarget,
  ShaderMaterial,
  Mesh,
  PlaneGeometry,
  Camera,
  Vector2,
  Vector3,
  HalfFloatType,
} from 'three'
import vertexShader from './shaders/screen.vert?raw'
import fragmentShader from './shaders/light.frag?raw'
import blur from './shaders/blur.frag?raw'
import display from './shaders/display.frag?raw'
import { makeTextures } from './textures.ts'
import { distance, maxImpact, critical } from './transport.ts'
import { art, profiles, type Profile } from './config.ts'
import type { Pose } from './presets.ts'

export type Frame = {
  pose: Pose
  time: number
  exposure: number
  bloom: boolean
  lensing: boolean
}

function buffer() {
  return new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false })
}

export function makeRenderer(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false })
  if (
    !context ||
    !context.getExtension('EXT_color_buffer_float') ||
    !context.getExtension('OES_texture_float_linear') ||
    context.getParameter(context.MAX_TEXTURE_SIZE) < 4096
  ) {
    throw new Error('This view needs WebGL 2 with floating-point texture support.')
  }
  const renderer = new WebGLRenderer({ canvas, context })
  renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
    console.error(
      gl.getProgramInfoLog(program),
      gl.getShaderInfoLog(vertex),
      gl.getShaderInfoLog(fragment),
    )
    throw new Error('The graphics driver could not compile the light simulation.')
  }

  const { fan, noise } = makeTextures()
  const hdr = buffer()
  const pyramid = Array.from({ length: 6 }, buffer)
  const camera = new Camera()
  const geometry = new PlaneGeometry(2, 2)
  const uniforms = {
    fan: { value: fan },
    noiseMap: { value: noise },
    radii: { value: new Vector2(art.inner, art.outer) },
    distanceToEye: { value: distance },
    critical: { value: critical },
    maxImpact: { value: maxImpact },
    resolution: { value: new Vector2() },
    centre: { value: new Vector2() },
    eye: { value: new Vector3() },
    east: { value: new Vector3() },
    north: { value: new Vector3() },
    span: { value: 0 },
    clockTime: { value: 0 },
    lensing: { value: true },
    samples: { value: 1 },
  }
  const light = new ShaderMaterial({ vertexShader, fragmentShader, uniforms })
  const filter = new ShaderMaterial({
    vertexShader,
    fragmentShader: blur,
    uniforms: {
      source: { value: hdr.texture },
      offset: { value: new Vector2() },
      threshold: { value: true },
    },
  })
  const output = new ShaderMaterial({
    vertexShader,
    fragmentShader: display,
    uniforms: {
      hdr: { value: hdr.texture },
      glow: { value: pyramid.map((target) => target.texture) },
      levels: { value: 0 },
      exposure: { value: 1 },
      bloom: { value: 0 },
    },
  })
  const screen = new Mesh(geometry, light)
  screen.frustumCulled = false
  function pass(material: ShaderMaterial, target: WebGLRenderTarget | null) {
    screen.material = material
    renderer.setRenderTarget(target)
    renderer.render(screen, camera)
  }

  function draw(frame: Frame, width: number, height: number, profile: Profile) {
    const { samples } = profiles[profile]
    const levels = Math.min(
      profiles[profile].levels,
      Math.max(4, Math.round(Math.log2(Math.min(width, height) / 27))),
    )
    if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false)
    hdr.setSize(width, height)
    const { azimuth: a, elevation: e, roll, span } = frame.pose
    const eye = uniforms.eye.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e))
    const east = uniforms.east.value.set(Math.cos(a), 0, -Math.sin(a)).applyAxisAngle(eye, -roll)
    uniforms.north.value.crossVectors(eye, east)
    uniforms.resolution.value.set(width, height)
    uniforms.centre.value.set(0.5 + 0.04 * Math.min(1, Math.max(0, (width / height - 1) * 2.4)), 0.5)
    uniforms.span.value = span * (0.67 + 0.33 * Math.min(1, width / height))
    uniforms.clockTime.value = frame.time
    uniforms.lensing.value = frame.lensing
    uniforms.samples.value = samples
    pass(light, hdr)
    if (frame.bloom) {
      let source = hdr
      for (let i = 0; i < levels; i++) {
        const target = pyramid[i]
        target.setSize(Math.ceil(source.width / 2), Math.ceil(source.height / 2))
        filter.uniforms.source.value = source.texture
        filter.uniforms.threshold.value = i === 0
        filter.uniforms.offset.value.set(1 / source.width, 1 / source.height)
        pass(filter, target)
        source = target
      }
    }
    output.uniforms.levels.value = levels
    output.uniforms.exposure.value = frame.exposure
    output.uniforms.bloom.value = frame.bloom ? art.glow : 0
    pass(output, null)
  }

  function dispose() {
    for (const resource of [geometry, light, filter, output, hdr, ...pyramid, fan, noise, renderer]) {
      resource.dispose()
    }
  }
  return { draw, dispose }
}
