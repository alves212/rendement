import type { TrempageGameState } from '../../types/game'
import { laneY, moldHitboxFor } from './engine'

export type TrempageSceneImages = {
  lifted: HTMLImageElement | null
  dipped: HTMLImageElement | null
  victory: HTMLImageElement | null
}

function drawFallback(context: CanvasRenderingContext2D, width: number, height: number) {
  const gradient = context.createLinearGradient(0, 0, 0, height)
  gradient.addColorStop(0, '#071827')
  gradient.addColorStop(1, '#102d48')
  context.fillStyle = gradient
  context.fillRect(0, 0, width, height)
}

function drawApprovedScene(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement | null,
  width: number,
  height: number,
) {
  if (!image || !image.complete || image.naturalWidth === 0) {
    drawFallback(context, width, height)
    return
  }

  // Both approved images are cropped to the same 1509x718 scene bounds.
  context.drawImage(image, 0, 0, width, height)
}

function drawBubble(context: CanvasRenderingContext2D, x: number, y: number, radius: number, time: number) {
  const pulse = 1 + Math.sin(time / 180 + x / 70) * 0.04
  const size = radius * pulse
  const gradient = context.createRadialGradient(x - size * 0.3, y - size * 0.35, 1, x, y, size)
  gradient.addColorStop(0, 'rgba(228, 249, 255, 0.96)')
  gradient.addColorStop(0.18, 'rgba(81, 169, 236, 0.52)')
  gradient.addColorStop(0.78, 'rgba(28, 93, 161, 0.3)')
  gradient.addColorStop(1, 'rgba(183, 232, 255, 0.88)')

  context.save()
  context.fillStyle = gradient
  context.strokeStyle = 'rgba(221, 247, 255, 0.95)'
  context.lineWidth = 1.5
  context.beginPath()
  context.arc(x, y, size, 0, Math.PI * 2)
  context.fill()
  context.stroke()
  context.fillStyle = 'rgba(255,255,255,0.9)'
  context.beginPath()
  context.ellipse(x - size * 0.32, y - size * 0.36, size * 0.18, size * 0.1, -0.5, 0, Math.PI * 2)
  context.fill()
  context.restore()
}

function drawCollisionFlash(context: CanvasRenderingContext2D, state: TrempageGameState) {
  if (state.status !== 'gameover') return
  const hitbox = moldHitboxFor(state.position, state.width, state.height)
  context.fillStyle = 'rgba(255, 75, 96, 0.1)'
  context.fillRect(0, 0, state.width, state.height)
  context.strokeStyle = 'rgba(255, 215, 220, 0.8)'
  context.lineWidth = 3
  context.beginPath()
  context.ellipse(hitbox.centerX, hitbox.baseY, hitbox.radiusX, hitbox.radiusY, 0, Math.PI, 0)
  context.lineTo(hitbox.centerX - hitbox.radiusX, hitbox.baseY)
  context.closePath()
  context.stroke()
}

function drawDebugHitbox(context: CanvasRenderingContext2D, state: TrempageGameState) {
  const hitbox = moldHitboxFor(state.position, state.width, state.height)
  context.save()
  context.fillStyle = 'rgba(255, 215, 55, 0.12)'
  context.strokeStyle = 'rgba(255, 232, 120, 0.95)'
  context.lineWidth = 2
  context.beginPath()
  context.ellipse(hitbox.centerX, hitbox.baseY, hitbox.radiusX, hitbox.radiusY, 0, Math.PI, 0)
  context.lineTo(hitbox.centerX - hitbox.radiusX, hitbox.baseY)
  context.closePath()
  context.fill()
  context.stroke()
  context.restore()
}

export function drawTrempageScene(
  context: CanvasRenderingContext2D,
  state: TrempageGameState,
  time: number,
  images: TrempageSceneImages,
  debugHitbox = false,
) {
  const { width, height } = state
  context.clearRect(0, 0, width, height)
  const scene = state.status === 'victory'
    ? images.victory
    : state.position === 'lifted' ? images.lifted : images.dipped
  drawApprovedScene(context, scene, width, height)
  state.bubbles.forEach((bubble) => drawBubble(context, bubble.x, laneY(bubble.lane, height), bubble.radius, time))
  drawCollisionFlash(context, state)
  if (debugHitbox) drawDebugHitbox(context, state)
}
