import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Cloud, Download, X } from 'lucide-react'
import type { SyncConflict } from '../../types/sync'

type MigrationDialogProps = {
  localCount: number
  remoteCount: number
  conflicts: SyncConflict[]
  loading: boolean
  onImport: () => void
  onRemote: () => void
  onLater: () => void
}

export function MigrationDialog({ localCount, remoteCount, conflicts, loading, onImport, onRemote, onLater }: MigrationDialogProps) {
  const reducedMotion = useReducedMotion()

  return (
    <AnimatePresence>
      <motion.div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-md" initial={reducedMotion ? false : { opacity: 0 }} animate={reducedMotion ? undefined : { opacity: 1 }} exit={reducedMotion ? undefined : { opacity: 0 }} role="dialog" aria-modal="true" aria-labelledby="migration-title">
        <motion.div className="w-full max-w-sm rounded-3xl border border-white/10 bg-surface p-5 shadow-premium" initial={reducedMotion ? false : { opacity: 0, y: 24, scale: 0.96 }} animate={reducedMotion ? undefined : { opacity: 1, y: 0, scale: 1 }}>
          <div className="mb-3 grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-emerald-300 to-cyan-300 text-ink shadow-glow"><Cloud size={21} /></div>
          <h2 id="migration-title" className="text-xl font-black text-white">Synchroniser vos données</h2>
          <p className="mt-2 text-sm leading-6 text-muted">Vos journées de production sont actuellement enregistrées sur cet appareil. Souhaitez-vous les sauvegarder dans votre compte ?</p>
          <div className="mt-4 grid grid-cols-2 gap-2 text-center text-sm">
            <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-3"><strong className="block text-xl text-white">{localCount}</strong><span className="text-muted">sur cet appareil</span></div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-3"><strong className="block text-xl text-white">{remoteCount}</strong><span className="text-muted">dans le compte</span></div>
          </div>
          {conflicts.length > 0 && <p className="mt-4 rounded-2xl border border-amber-300/20 bg-amber-300/10 p-3 text-sm text-amber-100">{conflicts.length} conflit{conflicts.length > 1 ? 's' : ''} détecté{conflicts.length > 1 ? 's' : ''}. Choisissez explicitement quelle version conserver.</p>}
          <div className="mt-5 grid gap-2">
            <button className="flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-300 px-4 py-3 font-black text-ink shadow-glow disabled:opacity-60" type="button" onClick={onImport} disabled={loading}><Download size={17} /> Importer mes données</button>
            {remoteCount > 0 && <button className="rounded-2xl bg-white/10 px-4 py-3 font-bold text-white disabled:opacity-60" type="button" onClick={onRemote} disabled={loading}>Utiliser les données du compte</button>}
            <button className="flex items-center justify-center gap-2 rounded-2xl px-4 py-3 font-bold text-muted" type="button" onClick={onLater} disabled={loading}><X size={16} /> Plus tard</button>
          </div>
          {loading && <p className="mt-3 text-center text-xs font-semibold text-muted">Préparation de la synchronisation…</p>}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}
