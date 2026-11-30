import type { TrempageGameState } from '../../types/game'
import { laneY, MOLD_RADIUS } from './engine'

function roundedRect(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  context.beginPath()
  context.roundRect(x, y, width, height, radius)
}

function drawReference(context: CanvasRenderingContext2D, image: HTMLImageElement | null, width: number, height: number) {
  if (!image || !image.complete || image.naturalWidth === 0) {
    const gradient = context.createLinearGradient(0, 0, 0, height)
    gradient.addColorStop(0, '#071827')
    gradient.addColorStop(1, '#102d48')
    context.fillStyle = gradient
    context.fillRect(0, 0, width, height)
    return
  }

  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight)
  const imageWidth = image.naturalWidth * scale
  const imageHeight = image.naturalHeight * scale
  context.drawImage(image, (width - imageWidth) / 2, (height - imageHeight) / 2, imageWidth, imageHeight)
}

function drawTank(context: CanvasRenderingContext2D, width: number, height: number) {
  const x = width * 0.3
  const y = height * 0.79
  const tankWidth = width * 0.55
  const tankHeight = height * 0.18

  context.save()
  context.shadowColor = 'rgba(0, 0, 0, 0.45)'
  context.shadowBlur = 18
  const frame = context.createLinearGradient(x, y, x + tankWidth, y + tankHeight)
  frame.addColorStop(0, '#9edcff')
  frame.addColorStop(0.42, '#356a92')
  frame.addColorStop(1, '#8bc8ef')
  context.fillStyle = frame
  roundedRect(context, x, y, tankWidth, tankHeight, 16)
  context.fill()
  context.shadowColor = 'transparent'
  context.fillStyle = 'rgba(11, 45, 72, 0.95)'
  roundedRect(context, x + 13, y + 12, tankWidth - 26, tankHeight - 22, 10)
  context.fill()
  context.strokeStyle = 'rgba(177, 231, 255, 0.75)'
  context.lineWidth = 2
  context.beginPath()
  context.ellipse(x + tankWidth * 0.5, y + 21, tankWidth * 0.29, 8, 0, 0, Math.PI * 2)
  context.stroke()
  context.restore()
}

function drawArm(context: CanvasRenderingContext2D, state: TrempageGameState) {
  const width = state.width
  const height = state.height
  const targetY = laneY(state.position === 'lifted' ? 0 : 1, height) + 10
  const startX = width * 0.38
  const startY = height * 0.55
  const elbowX = width * 0.51
  const elbowY = state.position === 'lifted' ? height * 0.42 : height * 0.55
  const handX = width * 0.58

  context.save()
  context.lineCap = 'round'
  context.lineJoin = 'round'
  context.strokeStyle = 'rgba(219, 236, 255, 0.35)'
  context.lineWidth = 38
  context.beginPath()
  context.moveTo(startX, startY)
  context.quadraticCurveTo(elbowX, elbowY, handX, targetY)
  context.stroke()
  context.strokeStyle = 'rgba(109, 164, 232, 0.45)'
  context.lineWidth = 29
  context.beginPath()
  context.moveTo(startX, startY)
  context.quadraticCurveTo(elbowX, elbowY, handX, targetY)
  context.stroke()
  context.fillStyle = '#f6f7fb'
  context.beginPath()
  context.arc(handX, targetY, 17, 0, Math.PI * 2)
  context.fill()
  context.restore()
}

function drawBubble(context: CanvasRenderingContext2D, x: number, y: number, radius: number, time: number) {
  const pulse = 1 + Math.sin(time / 180 + x / 70) * 0.04
  const size = radius * pulse
  const gradient = context.createRadialGradient(x - size * 0.3, y - size * 0.35, 1, x, y, size)
  gradient.addColorStop(0, 'rgba(228, 249, 255, 0.92)')
  gradient.addColorStop(0.18, 'rgba(81, 169, 236, 0.42)')
  gradient.addColorStop(0.78, 'rgba(28, 93, 161, 0.22)')
  gradient.addColorStop(1, 'rgba(183, 232, 255, 0.82)')

  context.save()
  context.fillStyle = gradient
  context.strokeStyle = 'rgba(221, 247, 255, 0.9)'
  context.lineWidth = 1.5
  context.beginPath()
  context.arc(x, y, size, 0, Math.PI * 2)
  context.fill()
  context.stroke()
  context.fillStyle = 'rgba(255,255,255,0.82)'
  context.beginPath()
  context.ellipse(x - size * 0.32, y - size * 0.36, size * 0.18, size * 0.1, -0.5, 0, Math.PI * 2)
  context.fill()
  context.restore()
}

function drawMold(context: CanvasRenderingContext2D, state: TrempageGameState) {
  const x = state.width * 0.64
  const y = laneY(state.position === 'lifted' ? 0 : 1, state.height)
  const radius = MOLD_RADIUS * Math.min(1.3, state.width / 700)
  const rodTop = y - state.height * 0.23

  context.save()
  context.strokeStyle = '#0d1924'
  context.lineWidth = 8
  context.beginPath()
  context.moveTo(x, rodTop)
  context.lineTo(x, y - 3)
  context.stroke()
  context.strokeStyle = 'rgba(207, 240, 255, 0.76)'
  context.lineWidth = 2
  context.beginPath()
  context.moveTo(x, rodTop)
  context.lineTo(x, y - 3)
  context.stroke()

  const moldGradient = context.createLinearGradient(x - radius, y - radius, x + radius, y + 6)
  moldGradient.addColorStop(0, '#102843')
  moldGradient.addColorStop(0.46, '#050b13')
  moldGradient.addColorStop(0.82, '#153654')
  moldGradient.addColorStop(1, '#74b6db')
  context.fillStyle = moldGradient
  context.strokeStyle = 'rgba(218, 245, 255, 0.9)'
  context.lineWidth = 2
  context.beginPath()
  context.arc(x, y, radius, Math.PI, 0)
  context.lineTo(x + radius, y)
  context.lineTo(x - radius, y)
  context.closePath()
  context.fill()
  context.stroke()
  context.fillStyle = 'rgba(164, 219, 255, 0.22)'
  context.beginPath()
  context.ellipse(x - radius * 0.35, y - radius * 0.48, radius * 0.23, radius * 0.08, -0.35, 0, Math.PI * 2)
  context.fill()

  if (state.position === 'lifted') {
    for (let index = 0; index < 3; index += 1) {
      const dropY = y + 13 + index * 10
      context.fillStyle = 'rgba(180, 236, 255, 0.8)'
      context.beginPath()
      context.ellipse(x - radius * 0.56 + index * radius * 0.5, dropY, 3, 7, 0, 0, Math.PI * 2)
      context.fill()
    }
  } else {
    context.strokeStyle = 'rgba(150, 224, 255, 0.55)'
    context.lineWidth = 2
    for (let index = 0; index < 2; index += 1) {
      context.beginPath()
      context.ellipse(x, state.height * 0.81, radius * (1.5 + index * 0.55), 6 + index * 4, 0, 0, Math.PI * 2)
      context.stroke()
    }
  }
  context.restore()
}

export function drawTrempageScene(
  context: CanvasRenderingContext2D,
  state: TrempageGameState,
  time: number,
  image: HTMLImageElement | null,
) {
  const { width, height } = state
  context.clearRect(0, 0, width, height)
  drawReference(context, image, width, height)

  const wash = context.createLinearGradient(width * 0.32, 0, width, height)
  wash.addColorStop(0, 'rgba(5, 17, 29, 0.12)')
  wash.addColorStop(1, 'rgba(4, 15, 27, 0.56)')
  context.fillStyle = wash
  context.fillRect(width * 0.34, 0, width * 0.66, height)

  // The reference contains a static mold; cover only that region so the
  // animated mold remains the single interactive object in the scene.
  const moldOcclusion = context.createRadialGradient(
    width * 0.61,
    height * 0.67,
    8,
    width * 0.61,
    height * 0.67,
    width * 0.22,
  )
  moldOcclusion.addColorStop(0, 'rgba(5, 18, 31, 0.82)')
  moldOcclusion.addColorStop(0.7, 'rgba(5, 18, 31, 0.54)')
  moldOcclusion.addColorStop(1, 'rgba(5, 18, 31, 0)')
  context.fillStyle = moldOcclusion
  context.fillRect(width * 0.39, height * 0.48, width * 0.45, height * 0.34)

  drawTank(context, width, height)
  drawArm(context, state)
  state.bubbles.forEach((bubble) => drawBubble(context, bubble.x, laneY(bubble.lane, height), bubble.radius, time))
  drawMold(context, state)

  if (state.status === 'gameover') {
    context.fillStyle = 'rgba(0, 4, 11, 0.28)'
    context.fillRect(0, 0, width, height)
  }
}
