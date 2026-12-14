import test from 'node:test'
import assert from 'node:assert/strict'
import { makeFan, columns, intervals, distance, unresolved, captured } from '../src/transport.ts'
import { AdaptiveQuality, initial, camera, timeline, renderSize } from '../src/state.ts'
import { mixPose, presets, tourPose, tourDuration } from '../src/presets.ts'

test('radial fan separates capture, exhausted budget and escape', () => {
  const fan = makeFan()
  const criticalIndex = (columns - 1) / 3
  assert.equal(fan.length, columns * (intervals + 2))
  assert.ok(fan.every(Number.isFinite))
  assert.equal(fan[0], captured)
  assert.equal(fan[criticalIndex - 20], captured)
  assert.equal(fan[criticalIndex], unresolved)
  assert.ok(fan[criticalIndex + 20] > Math.PI)
  assert.ok(fan[columns - 1] > Math.PI / 2)
  assert.ok(fan[columns - 1] < 2)
  for (let i = 0; i < columns; i++) {
    assert.ok(Math.abs(fan[i + columns] - 1 / distance) < 1e-6)
    if (fan[i] === unresolved) continue
    assert.equal(fan[i + columns * (intervals + 1)], i < criticalIndex ? 1 : 0)
  }
})

test('tour holds all three poses, advances deterministically and can be interrupted', () => {
  const state = initial(false)
  const orbit = camera(state, () => false)
  state.tour = 0
  timeline(state, 2)
  assert.deepEqual(state.pose, presets[0])
  timeline(state, 8)
  assert.deepEqual(state.pose, tourPose(10))
  assert.equal(state.view, 1)
  state.paused = true
  timeline(state, 5)
  assert.equal(state.time, 10)
  orbit.manual(0.1, 0.1, 0.9)
  const manual = { ...state.pose }
  state.paused = false
  timeline(state, 20)
  assert.deepEqual(state.pose, manual)
  state.tour = 0
  timeline(state, tourDuration)
  assert.equal(state.tour, null)
  assert.equal(state.view, 2)
  assert.deepEqual(state.pose, tourPose(21.5))
})

test('manual orbit stays outside the disc plane and follows the short angular path', () => {
  const state = initial(true)
  assert.equal(state.paused, true)
  const orbit = camera(state, () => true)
  orbit.select(2)
  assert.deepEqual(state.pose, presets[2])
  orbit.manual(80, -20, 0.0001)
  assert.ok(state.pose.elevation > 0 && state.pose.span >= 8)
  orbit.manual(0, 20, 100)
  assert.ok(state.pose.elevation < Math.PI / 2 && state.pose.span <= 32)
  assert.ok(Math.abs(mixPose(state.pose, presets[1], 1).azimuth - state.pose.azimuth) <= Math.PI)
})

test('auto quality waits for sustained changes and resists a quick reversal', () => {
  const auto = new AdaptiveQuality(false)
  for (let i = 0; i < 99; i++) auto.measure(40)
  assert.equal(auto.current, 'Medium')
  auto.measure(40)
  assert.equal(auto.current, 'Low')
  for (let i = 0; i < 500; i++) auto.measure(16)
  assert.equal(auto.current, 'Low')
  for (let i = 0; i < 1500; i++) auto.measure(16)
  assert.equal(auto.current, 'Medium')
  const [w, h] = renderSize(3840, 2160, 2, 'High')
  assert.ok(w * h < 3_710_000 && Math.abs(w / h - 16 / 9) < 0.002)
})

test('a manual change clears the selected preset, including in a paused view', () => {
  const state = initial(true)
  const orbit = camera(state, () => true)
  orbit.select(1)
  assert.equal(state.view, 1)
  orbit.manual(0.01, 0)
  assert.equal(state.view, -1)
  orbit.select(2)
  orbit.manual(0, 0, 1.2)
  assert.equal(state.view, -1)
  assert.equal(state.time, 0)
})

test('the Arc holds for 2.6 seconds and the camera rises continuously to the last pose', () => {
  const state = initial(false)
  state.tour = 0
  timeline(state, 8.6)
  assert.deepEqual(state.pose, presets[1])
  timeline(state, 2.6)
  assert.deepEqual(state.pose, presets[1])
  let prev = state.pose
  for (let frame = 1; frame <= 315; frame++) {
    const pose = tourPose(11.2 + frame / 30)
    assert.ok(pose.elevation >= prev.elevation && pose.elevation - prev.elevation < 0.006)
    assert.ok(Math.abs(pose.span - prev.span) < 0.065)
    prev = pose
  }
  assert.deepEqual(prev, presets[2])
})

test('touch screens start with finer sampling and retain a lower-cost fallback', () => {
  const auto = new AdaptiveQuality(true)
  assert.deepEqual(renderSize(390, 844, 3, auto.current), [780, 1688])
  for (let frame = 0; frame < 100; frame++) auto.measure(44)
  const [w, h] = renderSize(390, 844, 3, auto.current)
  assert.ok(w < 780 && w >= 390 && w * h <= 711000)
})
