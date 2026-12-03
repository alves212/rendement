import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Pause, Play, RotateCcw, Trophy, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTrempageGame } from '../../game/trempage/useTrempageGame'
import { trempageVisualLevelAt, type TrempageVisualLevel } from '../../game/trempage/engine'
import type { TrempagePosition } from '../../types/game'
import { formatTrempageScore } from '../../utils/trempageStorage'

type TrempageChallengeProps = {
  open: boolean
  record: number
  visa?: string | null
  onRecord: (score: number) => void
  onClose: () => void
}

const panelBackgrounds: Record<TrempageVisualLevel, string> = {
  original: 'linear-gradient(135deg, #06111f 0%, #0a1c2d 52%, #06111f 100%)',
  rouge: 'linear-gradient(135deg, #32101a 0%, #6f1d2d 52%, #2a0d18 100%)',
  jaune: 'linear-gradient(135deg, #3a2708 0%, #72500b 52%, #2e1d06 100%)',
  vert: 'linear-gradient(135deg, #0b321f 0%, #17643b 52%, #082719 100%)',
  gris: 'linear-gradient(135deg, #252d3b 0%, #687386 52%, #1b2431 100%)',
  bleu: 'linear-gradient(135deg, #0b2548 0%, #164b87 52%, #081c38 100%)',
  victory: 'linear-gradient(135deg, #38290a 0%, #80631b 52%, #1f2740 100%)',
}

export function TrempageChallenge({ open, record, visa, onRecord, onClose }: TrempageChallengeProps) {
  const reducedMotion = useReducedMotion()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [newRecord, setNewRecord] = useState(false)
  const handleMatchEnd = useCallback((score: number) => {
    if (score > record) {
      setNewRecord(true)
      onRecord(score)
    } else {
      setNewRecord(false)
    }
  }, [onRecord, record])
  const { state, assetsReady, start, restart, togglePause, togglePosition, setPosition } = useTrempageGame({
    canvasRef,
    onMatchEnd: handleMatchEnd,
  })

  useEffect(() => {
    if (open) setNewRecord(false)
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === ' ' || event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        event.preventDefault()
      }
      if (event.key === ' ' || event.key === 'ArrowUp') {
        if (state.status === 'running' || state.status === 'paused') setPosition('lifted')
      }
      if (event.key === 'ArrowDown') {
        if (state.status === 'running' || state.status === 'paused') setPosition('dipped')
      }
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose, open, setPosition, state.status])

  const handleCanvasPointer = () => {
    if (state.status === 'running' || state.status === 'paused') togglePosition()
  }

  const showPause = state.status === 'running' || state.status === 'paused'
  const overlayVisible = state.status !== 'running'
  const victory = state.status === 'victory'
  const visualLevel = trempageVisualLevelAt(state.elapsed)

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto overscroll-contain bg-[#020811]/90 p-3 backdrop-blur-md sm:p-6"
          initial={reducedMotion ? false : { opacity: 0 }}
          animate={reducedMotion ? undefined : { opacity: 1 }}
          exit={reducedMotion ? undefined : { opacity: 0 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="trempage-title"
        >
          <motion.div
            className="relative w-full max-w-5xl overflow-hidden rounded-[2rem] border border-cyan-200/30 shadow-[0_30px_120px_rgba(0,0,0,0.65)]"
            initial={reducedMotion ? false : { opacity: 0, y: 20, scale: 0.98 }}
            animate={reducedMotion ? undefined : { opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: 16, scale: 0.98 }}
          >
            <AnimatePresence initial={false}>
              <motion.div
                key={visualLevel}
                className="pointer-events-none absolute inset-0"
                style={{ background: panelBackgrounds[visualLevel] }}
                initial={reducedMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={reducedMotion ? undefined : { opacity: 0 }}
                transition={{ duration: reducedMotion ? 0 : 0.55, ease: 'easeInOut' }}
                aria-hidden="true"
              />
            </AnimatePresence>
            <div className="relative z-10">
            <header className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-7 sm:py-4">
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-200/80">Pause récréative</p>
                <h2 id="trempage-title" className="truncate text-xl font-black text-white sm:text-3xl">Trempage <span className="text-cyan-300">Challenge</span></h2>
              </div>
              <div className="flex items-center gap-2 sm:gap-4">
                <div className="rounded-2xl border border-cyan-200/30 bg-black/20 px-3 py-1.5 text-right sm:px-5 sm:py-2">
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-cyan-200">Score</p>
                  <p className="min-w-[6ch] font-mono text-2xl font-black tabular-nums tracking-[0.08em] text-cyan-200 sm:text-4xl">{formatTrempageScore(state.score)}</p>
                </div>
                <div className="hidden rounded-2xl border border-amber-200/40 bg-black/20 px-3 py-1.5 text-right sm:block sm:px-5 sm:py-2">
                  <p className="flex items-center justify-end gap-1 text-[10px] font-black uppercase tracking-[0.2em] text-amber-200"><Trophy size={12} /> Record</p>
                  <p className="min-w-[6ch] font-mono text-2xl font-black tabular-nums tracking-[0.08em] text-amber-100 sm:text-4xl">{formatTrempageScore(Math.max(record, state.score))}</p>
                </div>
                {showPause && (
                  <button className="icon-button text-cyan-100" type="button" aria-label={state.status === 'paused' ? 'Reprendre' : 'Pause'} onClick={togglePause}>
                    {state.status === 'paused' ? <Play size={18} /> : <Pause size={18} />}
                  </button>
                )}
                <button className="icon-button" type="button" aria-label="Quitter" onClick={onClose}><X size={18} /></button>
              </div>
            </header>

            <div className={`relative p-2 sm:p-5 ${victory ? 'trempage-victory-stage' : ''}`}>
              <canvas
                ref={canvasRef}
                className="block aspect-[1509/718] h-auto max-h-[64vh] w-full rounded-[1.4rem] border-2 border-cyan-200/70 bg-[#071827] object-cover shadow-[0_0_40px_rgba(34,211,238,0.14)]"
                aria-label="Terrain de jeu Trempage Challenge"
                role="img"
                tabIndex={0}
                onPointerDown={handleCanvasPointer}
              />
              {overlayVisible && (
                <div className={`pointer-events-none absolute inset-2 rounded-[1.4rem] sm:inset-5 ${victory ? 'trempage-victory-overlay flex items-end justify-end p-2 sm:p-4' : 'grid place-items-center'}`}>
                  <div className={`pointer-events-auto grid justify-items-center gap-3 rounded-3xl border border-white/15 bg-[#06111f]/85 px-6 py-5 text-center shadow-2xl backdrop-blur-md ${victory ? 'trempage-victory-panel w-full max-w-sm lg:w-[40%] lg:max-w-md' : 'max-w-sm'}`}>
                    {state.status === 'idle' && <p className="text-sm font-bold text-slate-200">Évitez les bulles et battez votre record !</p>}
                    {state.status === 'paused' && <p className="text-lg font-black text-white">Pause</p>}
                    {state.status === 'gameover' && (
                      <>
                        <p className="text-3xl font-black tracking-[0.16em] text-red-200">REBUS !</p>
                        <p className="text-sm font-semibold text-slate-200">Score {formatTrempageScore(state.score)}</p>
                        {newRecord && <p className="text-sm font-black text-amber-200">Nouveau record !</p>}
                      </>
                    )}
                    {state.status === 'victory' && (
                      <>
                        <p className="text-2xl font-black tracking-[0.12em] text-amber-100">FÉLICITATIONS !</p>
                        <p className="font-mono text-6xl font-black tracking-[0.08em] text-[#D4AF37] drop-shadow-[0_0_20px_rgba(212,175,55,0.6)]">100 %</p>
                        {visa && <p className="text-lg font-black uppercase tracking-[0.28em] text-[#D4AF37]">{visa}</p>}
                        <p className="text-sm font-semibold text-slate-100">Vous avez réussi le Trempage Challenge !</p>
                        {newRecord && <p className="text-sm font-black text-amber-200">Nouveau record !</p>}
                      </>
                    )}
                    <button
                      className="flex items-center gap-2 rounded-2xl bg-cyan-300 px-5 py-3 text-sm font-black text-[#03131e] transition hover:bg-cyan-200 active:scale-[0.98]"
                      type="button"
                      disabled={!assetsReady}
                      onClick={state.status === 'gameover' || state.status === 'victory' ? restart : state.status === 'paused' ? togglePause : start}
                    >
                      {state.status === 'gameover' || state.status === 'victory' ? <RotateCcw size={17} /> : <Play size={17} />}
                      {!assetsReady ? 'Chargement…' : state.status === 'gameover' || state.status === 'victory' ? 'Rejouer' : state.status === 'paused' ? 'Reprendre' : 'Jouer'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            <footer className="grid gap-3 px-3 pb-4 sm:grid-cols-[1fr_auto_1fr] sm:items-center sm:px-7 sm:pb-7">
              <button
                className={`flex min-h-14 items-center justify-center gap-3 rounded-full border-2 px-5 py-3 text-lg font-black transition active:scale-[0.98] ${state.position === 'lifted' ? 'border-cyan-300 bg-cyan-300/20 text-cyan-100 shadow-[0_0_28px_rgba(34,211,238,0.3)]' : 'border-white/25 bg-white/[0.04] text-white'}`}
                type="button"
                onClick={() => setPosition('lifted')}
              >
                <span className="text-3xl leading-none">↑</span> Lever
              </button>
              <p className="hidden text-center text-sm font-semibold text-slate-300 sm:block">Évitez les bulles<br />et battez votre record !</p>
              <button
                className={`flex min-h-14 items-center justify-center gap-3 rounded-full border-2 px-5 py-3 text-lg font-black transition active:scale-[0.98] ${state.position === 'dipped' ? 'border-slate-300 bg-white/[0.08] text-white' : 'border-white/25 bg-white/[0.04] text-white'}`}
                type="button"
                onClick={() => setPosition('dipped')}
              >
                <span className="text-3xl leading-none">↓</span> Tremper
              </button>
            </footer>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
