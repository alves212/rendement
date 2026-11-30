import { describe, expect, it } from 'vitest'
import { createTrempageState, difficultyAt, laneY, setTrempageStatus, stepTrempage } from './engine'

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
      bubbles: [{ id: 7, x: base.width * 0.64, lane: 0, radius: 25, speed: 150 }],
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
})
