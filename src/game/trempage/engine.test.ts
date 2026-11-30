import { describe, expect, it } from 'vitest'
import {
  circleIntersectsMold,
  createTrempageState,
  difficultyAt,
  laneY,
  moldHitboxFor,
  scoreAt,
  setTrempageStatus,
  stepTrempage,
  trempageVisualLevelAt,
} from './engine'

describe('Trempage Challenge engine', () => {
  it('increases score and difficulty as the player survives', () => {
    let next = { ...setTrempageStatus(createTrempageState(), 'running'), spawnTimer: 4 }
    for (let index = 0; index < 25; index += 1) next = stepTrempage(next, 0.08)

    expect(next.score).toBeCloseTo(17)
    expect(difficultyAt(next.elapsed)).toBeGreaterThan(1)
  })

  it.each([
    [0, 0],
    [5, 42.5],
    [10, 85],
    [15, 87],
    [20, 89],
    [25, 90],
    [30, 91],
    [35, 92.5],
    [40, 94],
    [45, 95.25],
    [50, 96.5],
    [55, 98.25],
    [60, 100],
    [70, 100],
  ])('interpolates the percentage score at %s seconds', (elapsed, expected) => {
    expect(scoreAt(elapsed)).toBeCloseTo(expected)
  })

  it('keeps the score strictly below 100 before victory and never decreases', () => {
    let previous = scoreAt(0)
    for (let elapsed = 0.5; elapsed < 60; elapsed += 0.5) {
      const current = scoreAt(elapsed)
      expect(current).toBeGreaterThan(previous)
      previous = current
    }

    expect(scoreAt(59.99)).toBeLessThan(100)
    expect(scoreAt(60)).toBe(100)
  })

  it('keeps a bubble in the opposite lane avoidable', () => {
    const state = setTrempageStatus({
      ...createTrempageState(),
      position: 'dipped',
      spawnTimer: 4,
      bubbles: [{ id: 1, x: 614, lane: 0, radius: 25, speed: 150 }],
    }, 'running')

    const next = stepTrempage(state, 0.01)

    expect(next.status).toBe('running')
  })

  it('ends the game when the mold occupies the bubble lane', () => {
    const base = createTrempageState()
    const state = setTrempageStatus({
      ...base,
      position: 'lifted',
      spawnTimer: 4,
      bubbles: [{ id: 7, x: base.width * 0.5, lane: 0, radius: 25, speed: 150 }],
    }, 'running')

    const next = stepTrempage(state, 0.01)

    expect(next.status).toBe('gameover')
    expect(next.collisionBubbleId).toBe(7)
  })

  it.each(['lifted', 'dipped'] as const)('detects an obvious body collision in the %s position', (position) => {
    const base = createTrempageState()
    const state = setTrempageStatus({
      ...base,
      position,
      spawnTimer: 4,
      bubbles: [{ id: 8, x: base.width * 0.5, lane: position === 'lifted' ? 0 : 1, radius: 25, speed: 150 }],
    }, 'running')

    expect(stepTrempage(state, 0.01).status).toBe('gameover')
  })

  it('uses a tolerant semispherical hitbox instead of a circular radius', () => {
    const hitbox = moldHitboxFor('dipped', 960, 540)
    const radius = 20
    const nearEdgeX = hitbox.centerX + hitbox.radiusX + radius - hitbox.tolerance + 0.5

    expect(circleIntersectsMold(hitbox.centerX + 200, hitbox.baseY, radius, hitbox)).toBe(false)
    expect(circleIntersectsMold(nearEdgeX, hitbox.baseY, radius, hitbox)).toBe(false)
    expect(circleIntersectsMold(
      hitbox.centerX,
      hitbox.baseY - hitbox.radiusY - radius + hitbox.tolerance / 2,
      radius,
      hitbox,
    )).toBe(false)
  })

  it('detects the curved surface and the flat base, but not a bubble below it', () => {
    const hitbox = moldHitboxFor('dipped', 960, 540)
    const radius = 20

    expect(circleIntersectsMold(
      hitbox.centerX,
      hitbox.baseY - hitbox.radiusY - radius + 10,
      radius,
      hitbox,
    )).toBe(true)
    expect(circleIntersectsMold(hitbox.centerX, hitbox.baseY + radius - 10, radius, hitbox)).toBe(true)
    expect(circleIntersectsMold(hitbox.centerX, hitbox.baseY + radius + 2, radius, hitbox)).toBe(false)
    expect(circleIntersectsMold(
      hitbox.centerX + hitbox.radiusX + radius + 2,
      hitbox.baseY - hitbox.radiusY / 2,
      radius,
      hitbox,
    )).toBe(false)
  })

  it('keeps the hitbox aligned when the canvas is scaled', () => {
    const base = moldHitboxFor('lifted', 960, 540)
    const scaled = moldHitboxFor('lifted', 1920, 1080)

    expect(scaled.centerX).toBeCloseTo(base.centerX * 2)
    expect(scaled.baseY).toBeCloseTo(base.baseY * 2)
    expect(scaled.radiusX).toBeCloseTo(base.radiusX * 2)
    expect(scaled.radiusY).toBeCloseTo(base.radiusY * 2)
    expect(scaled.tolerance).toBeCloseTo(base.tolerance * 2)
  })

  it('uses approximately 70% of the visible mold dimensions', () => {
    const hitbox = moldHitboxFor('lifted', 1000, 1000)

    expect(hitbox.radiusX).toBeCloseTo(39)
    expect(hitbox.radiusY).toBeCloseTo(68)
  })

  it('alternates a newly spawned obstacle when another one is approaching', () => {
    const state = setTrempageStatus({
      ...createTrempageState(),
      spawnTimer: 0,
      bubbles: [{ id: 1, x: 700, lane: 0, radius: 20, speed: 150 }],
    }, 'running')

    const next = stepTrempage(state, 0.01, () => 0)

    expect(next.bubbles[next.bubbles.length - 1]?.lane).toBe(1)
    expect(laneY(0, next.height)).not.toBe(laneY(1, next.height))
  })

  it.each([
    [0, 'original'],
    [9.99, 'original'],
    [10, 'rouge'],
    [19.99, 'rouge'],
    [20, 'jaune'],
    [29.99, 'jaune'],
    [30, 'vert'],
    [39.99, 'vert'],
    [40, 'gris'],
    [49.99, 'gris'],
    [50, 'bleu'],
    [59.99, 'bleu'],
    [60, 'victory'],
  ])('maps %s seconds to the expected visual level', (elapsed, level) => {
    expect(trempageVisualLevelAt(elapsed)).toBe(level)
  })

  it('does not advance paused time and returns to the original level on restart', () => {
    const paused = setTrempageStatus({ ...createTrempageState(), elapsed: 32, score: 91.3 }, 'paused')

    expect(stepTrempage(paused, 0.08)).toBe(paused)
    expect(trempageVisualLevelAt(createTrempageState().elapsed)).toBe('original')
  })

  it('wins exactly at 60 seconds and preserves the final score', () => {
    const state = setTrempageStatus({ ...createTrempageState(), elapsed: 59.96, spawnTimer: 4 }, 'running')
    const next = stepTrempage(state, 0.08)

    expect(next.status).toBe('victory')
    expect(next.elapsed).toBe(60)
    expect(next.score).toBe(100)
    expect(trempageVisualLevelAt(next.elapsed)).toBe('victory')
  })

  it('prioritizes a collision over the victory boundary in the same frame', () => {
    const base = createTrempageState()
    const state = setTrempageStatus({
      ...base,
      elapsed: 59.96,
      position: 'lifted',
      spawnTimer: 4,
      bubbles: [{ id: 8, x: base.width * 0.5, lane: 0, radius: 25, speed: 150 }],
    }, 'running')

    const next = stepTrempage(state, 0.08)

    expect(next.status).toBe('gameover')
    expect(next.collisionBubbleId).toBe(8)
  })

  it('stops movement, spawning and collisions after victory', () => {
    const state = setTrempageStatus({
      ...createTrempageState(),
      elapsed: 60,
      score: 100,
      bubbles: [{ id: 9, x: 480, lane: 0, radius: 25, speed: 150 }],
    }, 'victory')

    expect(stepTrempage(state, 0.08)).toBe(state)
  })
})
