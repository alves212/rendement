import { Gamepad2, Trophy } from 'lucide-react'
import { formatTrempageScore } from '../../utils/trempageStorage'

type TrempageChallengeCardProps = {
  record: number
  onPlay: () => void
}

export function TrempageChallengeCard({ record, onPlay }: TrempageChallengeCardProps) {
  return (
    <section className="overflow-hidden rounded-3xl border border-cyan-200/20 bg-gradient-to-br from-cyan-300/[0.12] via-white/[0.045] to-violet-300/[0.08] p-4 shadow-premium">
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-cyan-300/15 text-cyan-100">
            <Gamepad2 size={22} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-base font-black text-white">Trempage Challenge</h2>
            <p className="mt-1 text-xs font-semibold text-muted">Faites une pause et battez votre record !</p>
          </div>
        </div>
        <div className="shrink-0 text-right">
          <p className="flex items-center justify-end gap-1 text-[10px] font-black uppercase tracking-[0.16em] text-amber-100/80">
            <Trophy size={12} aria-hidden="true" /> Record
          </p>
          <p className="min-w-[6ch] font-mono text-lg font-black tabular-nums tracking-[0.1em] text-amber-100">{formatTrempageScore(record)}</p>
        </div>
      </div>
      <button
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border border-cyan-200/30 bg-cyan-300/15 px-4 py-3 text-sm font-black text-cyan-50 transition hover:bg-cyan-300/25 active:scale-[0.99]"
        type="button"
        onClick={onPlay}
      >
        <Gamepad2 size={17} aria-hidden="true" /> Jouer
      </button>
    </section>
  )
}
