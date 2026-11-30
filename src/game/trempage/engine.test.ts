import { describe, expect, it } from 'vitest'
import { createTrempageState, difficultyAt, laneY, setTrempageStatus, stepTrempage, trempageVisualLevelAt } from './engine'

describe('Trempage Challenge engine', () => {
  it('increases score and difficulty as the player survives', () => {
    let next = { ...setTrempageStatus(createTrempageState(), 'running'), spawnTimer: 4 }
    for (let index = 0; index < 25; index += 1) next = stepTrempage(next, 0.08)

    expect(next.score).toBe(20)
    expect(difficultyAt(next.elapsed)).toBeGreaterThan(1)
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
    [19.99, 'original'],
    [20, 'rouge'],
    [39.99, 'rouge'],
    [40, 'jaune'],
    [59.99, 'jaune'],
    [60, 'vert'],
    [79.99, 'vert'],
    [80, 'bleu'],
    [99.99, 'bleu'],
    [100, 'victory'],
  ])('maps %s seconds to the expected visual level', (elapsed, level) => {
    expect(trempageVisualLevelAt(elapsed)).toBe(level)
  })

  it('does not advance paused time and returns to the original level on restart', () => {
    const paused = setTrempageStatus({ ...createTrempageState(), elapsed: 62, score: 620 }, 'paused')

    expect(stepTrempage(paused, 0.08)).toBe(paused)
    expect(trempageVisualLevelAt(createTrempageState().elapsed)).toBe('original')
  })

  it('wins exactly at 100 seconds and preserves the final score', () => {
    const state = setTrempageStatus({ ...createTrempageState(), elapsed: 99.96, spawnTimer: 4 }, 'running')
    const next = stepTrempage(state, 0.08)

    expect(next.status).toBe('victory')
    expect(next.elapsed).toBe(100)
    expect(next.score).toBe(1000)
    expect(trempageVisualLevelAt(next.elapsed)).toBe('victory')
  })

  it('prioritizes a collision over the victory boundary in the same frame', () => {
    const base = createTrempageState()
    const state = setTrempageStatus({
      ...base,
      elapsed: 99.96,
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
      elapsed: 100,
      score: 1000,
      bubbles: [{ id: 9, x: 480, lane: 0, radius: 25, speed: 150 }],
    }, 'victory')

    expect(stepTrempage(state, 0.08)).toBe(state)
  })
})
