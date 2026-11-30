import type { TrempageBubble, TrempageGameState, TrempagePosition } from '../../types/game'

export const TREMPAGE_LANES = [0, 1] as const
export const TREMPAGE_VICTORY_SECONDS = 60
const MOLD_COLLISION_TOLERANCE_RATIO = 0.006
const TREMPAGE_SCORE_STOPS = [
  [0, 0],
  [10, 85],
  [20, 89],
  [30, 91],
  [40, 94],
  [50, 96.5],
  [60, 100],
] as const
const PREVIOUS_SCORE_STOPS = [
  [0, 0],
  [20, 85],
  [40, 89],
  [60, 91],
  [80, 94],
  [100, 96.5],
  [120, 100],
] as const

export type TrempageVisualLevel = 'original' | 'rouge' | 'jaune' | 'vert' | 'gris' | 'bleu' | 'victory'

export type TrempageMoldHitbox = {
  centerX: number
  baseY: number
  radiusX: number
  radiusY: number
  tolerance: number
}

const normalizedMoldHitboxes = {
  // Calibrated against the scene crops at approximately 70% of the visible mold dimensions.
  lifted: { centerX: 0.508, laneY: 0.465, baseY: 0.515, radiusX: 0.039, radiusY: 0.068 },
  dipped: { centerX: 0.508, laneY: 0.715, baseY: 0.765, radiusX: 0.039, radiusY: 0.068 },
} as const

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
  return scoreOnStops(elapsed, TREMPAGE_SCORE_STOPS)
}

export function elapsedAtPreviousScore(score: number) {
  return elapsedOnStops(score, PREVIOUS_SCORE_STOPS)
}

export function trempageVisualLevelAt(elapsed: number): TrempageVisualLevel {
  const safeElapsed = Math.max(0, elapsed)
  if (safeElapsed >= TREMPAGE_VICTORY_SECONDS) return 'victory'
  if (safeElapsed >= 50) return 'bleu'
  if (safeElapsed >= 40) return 'gris'
  if (safeElapsed >= 30) return 'vert'
  if (safeElapsed >= 20) return 'jaune'
  if (safeElapsed >= 10) return 'rouge'
  return 'original'
}

function scoreOnStops(elapsed: number, stops: readonly (readonly [number, number])[]) {
  const safeElapsed = Math.min(stops[stops.length - 1][0], Math.max(0, elapsed))
  for (let index = 1; index < stops.length; index += 1) {
    const [endTime, endScore] = stops[index]
    const [startTime, startScore] = stops[index - 1]
    if (safeElapsed <= endTime) {
      const progress = (safeElapsed - startTime) / (endTime - startTime)
      return startScore + (endScore - startScore) * progress
    }
  }

  return stops[stops.length - 1][1]
}

function elapsedOnStops(score: number, stops: readonly (readonly [number, number])[]) {
  const safeScore = Math.min(stops[stops.length - 1][1], Math.max(0, score))
  for (let index = 1; index < stops.length; index += 1) {
    const [endTime, endScore] = stops[index]
    const [startTime, startScore] = stops[index - 1]
    if (safeScore <= endScore) {
      const progress = (safeScore - startScore) / (endScore - startScore)
      return startTime + (endTime - startTime) * progress
    }
  }

  return stops[stops.length - 1][0]
}

export function moldHitboxFor(position: TrempagePosition, width: number, height: number): TrempageMoldHitbox {
  const normalized = normalizedMoldHitboxes[position]
  return {
    centerX: width * normalized.centerX,
    baseY: height * normalized.baseY,
    radiusX: width * normalized.radiusX,
    radiusY: height * normalized.radiusY,
    tolerance: Math.max(2, Math.min(width, height) * MOLD_COLLISION_TOLERANCE_RATIO),
  }
}

function distanceSquaredToSegment(
  pointX: number,
  pointY: number,
  startX: number,
  startY: number,
  endX: number,
  endY: number,
) {
  const dx = endX - startX
  const dy = endY - startY
  const lengthSquared = dx * dx + dy * dy
  if (lengthSquared === 0) return (pointX - startX) ** 2 + (pointY - startY) ** 2

  const projection = Math.max(0, Math.min(1, ((pointX - startX) * dx + (pointY - startY) * dy) / lengthSquared))
  const closestX = startX + projection * dx
  const closestY = startY + projection * dy
  return (pointX - closestX) ** 2 + (pointY - closestY) ** 2
}

function arcPoint(hitbox: TrempageMoldHitbox, angle: number) {
  return {
    x: hitbox.centerX + Math.cos(angle) * hitbox.radiusX,
    y: hitbox.baseY - Math.sin(angle) * hitbox.radiusY,
  }
}

function distanceSquaredToUpperArc(pointX: number, pointY: number, hitbox: TrempageMoldHitbox) {
  const sampleCount = 64
  const step = Math.PI / sampleCount
  let bestIndex = 0
  let bestDistance = Number.POSITIVE_INFINITY

  for (let index = 0; index <= sampleCount; index += 1) {
    const point = arcPoint(hitbox, index * step)
    const distance = (pointX - point.x) ** 2 + (pointY - point.y) ** 2
    if (distance < bestDistance) {
      bestDistance = distance
      bestIndex = index
    }
  }

  let left = Math.max(0, (bestIndex - 1) * step)
  let right = Math.min(Math.PI, (bestIndex + 1) * step)
  for (let iteration = 0; iteration < 12; iteration += 1) {
    const first = left + (right - left) / 3
    const second = right - (right - left) / 3
    const firstPoint = arcPoint(hitbox, first)
    const secondPoint = arcPoint(hitbox, second)
    const firstDistance = (pointX - firstPoint.x) ** 2 + (pointY - firstPoint.y) ** 2
    const secondDistance = (pointX - secondPoint.x) ** 2 + (pointY - secondPoint.y) ** 2
    if (firstDistance < secondDistance) right = second
    else left = first
  }

  return Math.min(bestDistance, ...[left, right].map((angle) => {
    const point = arcPoint(hitbox, angle)
    return (pointX - point.x) ** 2 + (pointY - point.y) ** 2
  }))
}

function pointInsideMold(pointX: number, pointY: number, hitbox: TrempageMoldHitbox) {
  if (pointY > hitbox.baseY) return false
  const normalizedX = (pointX - hitbox.centerX) / hitbox.radiusX
  const normalizedY = (pointY - hitbox.baseY) / hitbox.radiusY
  return normalizedX * normalizedX + normalizedY * normalizedY <= 1
}

export function circleIntersectsMold(
  bubbleX: number,
  bubbleY: number,
  bubbleRadius: number,
  hitbox: TrempageMoldHitbox,
) {
  const effectiveRadius = Math.max(0, bubbleRadius - hitbox.tolerance)
  if (effectiveRadius === 0) return false

  const baseStartX = hitbox.centerX - hitbox.radiusX
  const baseEndX = hitbox.centerX + hitbox.radiusX
  const baseDistance = distanceSquaredToSegment(
    bubbleX,
    bubbleY,
    baseStartX,
    hitbox.baseY,
    baseEndX,
    hitbox.baseY,
  )
  if (baseDistance <= effectiveRadius ** 2) return true
  if (pointInsideMold(bubbleX, bubbleY, hitbox)) return true

  return distanceSquaredToUpperArc(bubbleX, bubbleY, hitbox) <= effectiveRadius ** 2
}

export function laneY(lane: 0 | 1, height: number) {
  return height * (lane === 0 ? normalizedMoldHitboxes.lifted.laneY : normalizedMoldHitboxes.dipped.laneY)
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

  const lane = playerLane(state.position)
  const hitbox = moldHitboxFor(state.position, state.width, state.height)
  const collision = bubbles.find((bubble) => {
    if (bubble.lane !== lane) return false
    return circleIntersectsMold(bubble.x, laneY(bubble.lane, state.height), bubble.radius, hitbox)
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
