import { useCallback, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import type { TrempageGameState, TrempagePosition } from '../../types/game'
import { createTrempageState, setTrempagePosition, setTrempageStatus, stepTrempage, toggleTrempagePosition } from './engine'
import { drawTrempageScene, type TrempageSceneImages } from './renderer'

type UseTrempageGameOptions = {
  canvasRef: RefObject<HTMLCanvasElement | null>
  onGameOver?: (score: number) => void
}

export function useTrempageGame({ canvasRef, onGameOver }: UseTrempageGameOptions) {
  const gameRef = useRef(createTrempageState())
  const imagesRef = useRef<TrempageSceneImages>({ lifted: null, dipped: null })
  const frameRef = useRef<number | null>(null)
  const lastRef = useRef(0)
  const callbackRef = useRef(onGameOver)
  const [snapshot, setSnapshot] = useState<TrempageGameState>(gameRef.current)
  const [assetsReady, setAssetsReady] = useState(false)

  callbackRef.current = onGameOver

  const syncSnapshot = useCallback(() => setSnapshot({ ...gameRef.current, bubbles: [...gameRef.current.bubbles] }), [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const context = canvas.getContext('2d')
    if (!context) return

    let visible = !document.hidden
    let loadedAssets = 0
    const sources = [
      { key: 'lifted' as const, source: `${import.meta.env.BASE_URL}trempage-lever-scene.webp` },
      { key: 'dipped' as const, source: `${import.meta.env.BASE_URL}trempage-tremper-scene.webp` },
    ]
    const imageElements = sources.map(({ key, source }) => {
      const image = new Image()
      image.decoding = 'async'
      image.onload = () => {
        imagesRef.current[key] = image
        loadedAssets += 1
        if (loadedAssets === sources.length) setAssetsReady(true)
      }
      image.src = source
      return image
    })

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const width = Math.max(320, rect.width)
      const height = Math.max(240, rect.height)
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      context.setTransform(dpr, 0, 0, dpr, 0, 0)
      gameRef.current = { ...gameRef.current, width, height }
      drawTrempageScene(context, gameRef.current, performance.now(), imagesRef.current)
    }

    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(canvas)

    const stopLoop = () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
      frameRef.current = null
    }

    const loop = (now: number) => {
      if (!visible) return
      const delta = lastRef.current === 0 ? 0 : (now - lastRef.current) / 1000
      lastRef.current = now
      const previousStatus = gameRef.current.status
      if (previousStatus === 'running') {
        gameRef.current = stepTrempage(gameRef.current, delta)
        if (previousStatus !== gameRef.current.status) {
          syncSnapshot()
          if (gameRef.current.status === 'gameover') callbackRef.current?.(gameRef.current.score)
        } else if (Math.floor(now / 80) !== Math.floor((now - delta * 1000) / 80)) {
          syncSnapshot()
        }
      }
      drawTrempageScene(context, gameRef.current, now, imagesRef.current)
      frameRef.current = requestAnimationFrame(loop)
    }

    const startLoop = () => {
      if (frameRef.current === null) {
        lastRef.current = performance.now()
        frameRef.current = requestAnimationFrame(loop)
      }
    }

    const onVisibilityChange = () => {
      visible = !document.hidden
      if (!visible) {
        if (gameRef.current.status === 'running') {
          gameRef.current = setTrempageStatus(gameRef.current, 'paused')
          syncSnapshot()
        }
        stopLoop()
      } else {
        startLoop()
      }
    }

    resize()
    document.addEventListener('visibilitychange', onVisibilityChange)
    startLoop()
    return () => {
      stopLoop()
      resizeObserver.disconnect()
      document.removeEventListener('visibilitychange', onVisibilityChange)
      imageElements.forEach((image) => {
        image.onload = null
      })
    }
  }, [canvasRef, syncSnapshot])

  const start = useCallback(() => {
    gameRef.current = setTrempageStatus(createTrempageState(gameRef.current.width, gameRef.current.height), 'running')
    syncSnapshot()
  }, [syncSnapshot])

  const restart = useCallback(() => start(), [start])

  const togglePause = useCallback(() => {
    const status = gameRef.current.status
    if (status === 'running') gameRef.current = setTrempageStatus(gameRef.current, 'paused')
    else if (status === 'paused') gameRef.current = setTrempageStatus(gameRef.current, 'running')
    syncSnapshot()
  }, [syncSnapshot])

  const togglePosition = useCallback(() => {
    if (gameRef.current.status === 'idle' || gameRef.current.status === 'gameover') return
    gameRef.current = toggleTrempagePosition(gameRef.current)
    syncSnapshot()
  }, [syncSnapshot])

  const setPosition = useCallback((position: TrempagePosition) => {
    if (gameRef.current.status === 'gameover') return
    gameRef.current = setTrempagePosition(gameRef.current, position)
    syncSnapshot()
  }, [syncSnapshot])

  return { state: snapshot, assetsReady, start, restart, togglePause, togglePosition, setPosition }
}
