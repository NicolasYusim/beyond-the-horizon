import {
  DataTexture,
  RedFormat,
  FloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
} from 'three'
import { columns, intervals, makeFan } from './transport.ts'
import { art } from './config.ts'

export function makeTextures() {
  let seed = art.seed
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }

  const fan = new DataTexture(makeFan(), columns, intervals + 2, RedFormat, FloatType)
  fan.magFilter = fan.minFilter = LinearFilter
  fan.needsUpdate = true

  const noise = new DataTexture(
    Uint8Array.from({ length: 512 ** 2 * 4 }, () => random() * 256),
    512,
    512,
  )
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.generateMipmaps = true
  noise.magFilter = LinearFilter
  noise.minFilter = LinearMipmapLinearFilter
  noise.needsUpdate = true

  return { fan, noise }
}
