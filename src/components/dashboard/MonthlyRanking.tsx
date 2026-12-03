import { motion, useReducedMotion } from 'framer-motion'
import { Medal, Trophy } from 'lucide-react'
import type { MonthlyRankingEntry, MonthlyRankingStatus } from '../../types/ranking'
import { getRendementBand } from '../../utils/production'
import { formatMonth } from '../../utils/dates'

type MonthlyRankingProps = {
  month: string
  entries: MonthlyRankingEntry[]
  currentVisa: string | null
  status: MonthlyRankingStatus
  fromCache: boolean
  error: string | null
  isAdmin: boolean
  rankingEnabled: boolean | null
}

const medalColors = ['#facc15', '#cbd5e1', '#cd7f32']

function formatScore(value: number) {
  return `${value.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`
}

function statusLabel(status: MonthlyRankingStatus, fromCache: boolean) {
  if (status === 'offline' || fromCache) return 'Hors ligne'
  if (status === 'loading') return 'Chargement…'
  if (status === 'error') return 'Indisponible'
  return 'En cours'
}

export function MonthlyRanking({ month, entries, currentVisa, status, fromCache, error, isAdmin, rankingEnabled }: MonthlyRankingProps) {
  const reducedMotion = useReducedMotion()
  const isDisabled = status === 'disabled'
  const isLoading = status === 'loading'
  const isError = status === 'error'
  const closingNote = `Mois ${formatMonth(month)} · classement mis à jour automatiquement`

  return (
    <section className="rounded-3xl border border-white/10 bg-white/[0.055] p-4 backdrop-blur-xl" aria-labelledby="monthly-ranking-title">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-amber-300/15 text-amber-200">
            <Trophy size={19} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 id="monthly-ranking-title" className="text-lg font-black text-white">TOP 10 — Rendement</h2>
            <p className="truncate text-sm capitalize text-muted">{formatMonth(month)}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {isAdmin && rankingEnabled !== null && (
            <span className="shrink-0 rounded-full border border-cyan-200/20 bg-cyan-200/10 px-2.5 py-1 text-[10px] font-black text-cyan-100">
              {rankingEnabled ? 'Visible par tous' : 'Visible uniquement par vous'}
            </span>
          )}
          <span className="shrink-0 rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.14em] text-muted">
            {statusLabel(status, fromCache)}
          </span>
        </div>
      </div>

      {isDisabled ? (
        <p className="rounded-2xl border border-dashed border-white/15 p-5 text-center text-sm font-semibold text-muted">
          Connectez-vous pour consulter le classement des opérateurs.
        </p>
      ) : isLoading ? (
        <p className="rounded-2xl border border-dashed border-white/15 p-5 text-center text-sm font-semibold text-muted">
          Chargement du classement…
        </p>
      ) : isError ? (
        <p className="rounded-2xl border border-dashed border-red-300/20 bg-red-300/5 p-5 text-center text-sm font-semibold text-red-100" role="alert">
          {error || 'Le classement est temporairement indisponible.'}
        </p>
      ) : entries.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-white/15 p-5 text-center text-sm font-semibold text-muted">
          Aucun classement disponible pour ce mois.
        </p>
      ) : (
        <div className="grid gap-2" aria-live="polite">
          {entries.map((entry, index) => {
            const band = getRendementBand(entry.rendementOfficiel)
            const isCurrentOperator = entry.visa === currentVisa
            return (
              <motion.div
                key={entry.visa}
                layout
                initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                transition={{ delay: reducedMotion ? 0 : index * 0.025 }}
                className={`flex items-center gap-3 rounded-2xl border px-3 py-2.5 ${isCurrentOperator ? 'border-cyan-200/40 bg-cyan-200/10' : 'border-white/10 bg-white/[0.035]'}`}
              >
                <span className="grid h-7 w-7 shrink-0 place-items-center text-sm font-black" style={{ color: medalColors[index] ?? '#94a3b8' }}>
                  {index < 3 ? <Medal size={19} aria-label={`Médaille ${index + 1}`} /> : index + 1}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-black tracking-[0.16em] text-white">
                  {entry.visa}
                  {isCurrentOperator && <span className="ml-2 text-[10px] font-bold tracking-normal text-cyan-100">Vous</span>}
                </span>
                <span className="shrink-0 text-right text-sm font-black" style={{ color: band?.color ?? '#94a3b8' }}>
                  {formatScore(entry.rendementOfficiel)}
                </span>
              </motion.div>
            )
          })}
        </div>
      )}

      <div className="mt-4 grid gap-1 text-[11px] leading-relaxed text-muted">
        <p>{closingNote}</p>
        <p>Classement basé sur les données déclarées par les opérateurs.</p>
      </div>
    </section>
  )
}
