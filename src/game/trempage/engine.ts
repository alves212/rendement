import type { TrempageBubble, TrempageGameState, TrempagePosition } from '../../types/game'

export const TREMPAGE_LANES = [0, 1] as const
export const MOLD_RADIUS = 52
export const TREMPAGE_VICTORY_SECONDS = 100

export type TrempageVisualLevel = 'original' | 'rouge' | 'jaune' | 'vert' | 'bleu' | 'victory'

export function createTrempageState(width = 960, height = 540): TrempageGameState {
  return {
    status: 'idle',
    position: 'dipped',
    score: 0,
    elapsed: 0,
    spawnTimer: 0.8,
    nextBubbleId: 1,
    width,
    height,
    bubbles: [],
    collisionBubbleId: null,
  }
}

export function setTrempageStatus(state: TrempageGameState, status: TrempageGameState['status']) {
  return { ...state, status }
}

export function setTrempagePosition(state: TrempageGameState, position: TrempagePosition) {
  return { ...state, position }
}

export function toggleTrempagePosition(state: TrempageGameState) {
  return setTrempagePosition(state, state.position === 'lifted' ? 'dipped' : 'lifted')
}

export function difficultyAt(elapsed: number) {
  return Math.min(3, 1 + Math.max(0, elapsed) / 22)
}

export function spawnIntervalAt(elapsed: number) {
  return Math.max(0.7, 1.2 - Math.max(0, elapsed) * 0.012)
}

export function scoreAt(elapsed: number) {
  return Math.max(0, Math.floor(Math.max(0, elapsed) * 10))
}

export function trempageVisualLevelAt(elapsed: number): TrempageVisualLevel {
  const safeElapsed = Math.max(0, elapsed)
  if (safeElapsed >= TREMPAGE_VICTORY_SECONDS) return 'victory'
  if (safeElapsed >= 80) return 'bleu'
  if (safeElapsed >= 60) return 'vert'
  if (safeElapsed >= 40) return 'jaune'
  if (safeElapsed >= 20) return 'rouge'
  return 'original'
}

export function laneY(lane: 0 | 1, height: number) {
  return height * (lane === 0 ? 0.28 : 0.68)
}

function playerLane(position: TrempagePosition): 0 | 1 {
  return position === 'lifted' ? 0 : 1
}

function chooseLane(state: TrempageGameState, random: number): 0 | 1 {
  const activeLane = state.bubbles.find((bubble) => bubble.x > state.width * 0.46)?.lane
  if (activeLane !== undefined) return activeLane === 0 ? 1 : 0
  return random < 0.5 ? 0 : 1
}

function createBubble(state: TrempageGameState, random: number): TrempageBubble {
  const difficulty = difficultyAt(state.elapsed)
  return {
    id: state.nextBubbleId,
    x: state.width + 58,
    lane: chooseLane(state, random),
    radius: 16 + Math.floor(random * 15),
    speed: 145 + difficulty * 42,
  }
}

export function stepTrempage(
  state: TrempageGameState,
  deltaSeconds: number,
  random = Math.random,
): TrempageGameState {
  if (state.status !== 'running') return state

  const delta = Math.min(Math.max(deltaSeconds, 0), 0.08)
  const elapsed = Math.min(TREMPAGE_VICTORY_SECONDS, state.elapsed + delta)
  let spawnTimer = state.spawnTimer - delta
  let nextBubbleId = state.nextBubbleId
  let bubbles = state.bubbles
    .map((bubble) => ({ ...bubble, x: bubble.x - bubble.speed * delta }))
    .filter((bubble) => bubble.x > -bubble.radius)

  if (elapsed < TREMPAGE_VICTORY_SECONDS && spawnTimer <= 0) {
    const bubble = createBubble({ ...state, elapsed, bubbles, nextBubbleId }, random())
    bubbles = [...bubbles, bubble]
    nextBubbleId += 1
    spawnTimer += spawnIntervalAt(elapsed)
  }

  const moldX = state.width * 0.5
  const lane = playerLane(state.position)
  const collision = bubbles.find((bubble) => {
    if (bubble.lane !== lane) return false
    const dx = bubble.x - moldX
    const dy = laneY(bubble.lane, state.height) - laneY(lane, state.height)
    return Math.hypot(dx, dy) <= bubble.radius + MOLD_RADIUS
  })

  const next = {
    ...state,
    elapsed,
    score: scoreAt(elapsed),
    spawnTimer,
    nextBubbleId,
    bubbles,
  }

  return collision
    ? { ...next, status: 'gameover', collisionBubbleId: collision.id }
    : elapsed >= TREMPAGE_VICTORY_SECONDS
      ? { ...next, status: 'victory', collisionBubbleId: null }
      : next
}
