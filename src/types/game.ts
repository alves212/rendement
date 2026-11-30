export type TrempagePosition = 'lifted' | 'dipped'
export type TrempageStatus = 'idle' | 'running' | 'paused' | 'gameover' | 'victory'

export type TrempageBubble = {
  id: number
  x: number
  lane: 0 | 1
  radius: number
  speed: number
}

export type TrempageGameState = {
  status: TrempageStatus
  position: TrempagePosition
  score: number
  elapsed: number
  spawnTimer: number
  nextBubbleId: number
  width: number
  height: number
  bubbles: TrempageBubble[]
  collisionBubbleId: number | null
}

export type GameSettingState = 'unknown' | 'enabled' | 'disabled' | 'offline' | 'saving' | 'error'
