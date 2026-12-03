import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { AlertTriangle, Cloud, HardDrive, X } from 'lucide-react'
import type { SyncConflict } from '../../types/sync'

type ConflictDialogProps = {
  conflict: SyncConflict | null
  onKeepLocal: () => void
  onKeepRemote: () => void
}

export function ConflictDialog({ conflict, onKeepLocal, onKeepRemote }: ConflictDialogProps) {
  const reducedMotion = useReducedMotion()

  return (
    <AnimatePresence>
      {conflict && (
        <motion.div className="fixed inset-0 z-[55] grid place-items-center bg-black/75 p-4 backdrop-blur-md" initial={reducedMotion ? false : { opacity: 0 }} animate={reducedMotion ? undefined : { opacity: 1 }} exit={reducedMotion ? undefined : { opacity: 0 }} role="dialog" aria-modal="true" aria-labelledby="conflict-title">
          <motion.div className="w-full max-w-sm rounded-3xl border border-white/10 bg-surface p-5 shadow-premium" initial={reducedMotion ? false : { opacity: 0, y: 24, scale: 0.96 }} animate={reducedMotion ? undefined : { opacity: 1, y: 0, scale: 1 }}>
            <div className="mb-3 grid h-11 w-11 place-items-center rounded-2xl bg-amber-300/20 text-amber-100"><AlertTriangle size={21} /></div>
            <h2 id="conflict-title" className="text-xl font-black text-white">Modification concurrente</h2>
            <p className="mt-2 text-sm leading-6 text-muted">Cette journée a été modifiée sur un autre appareil. Aucune version n’est remplacée sans votre choix.</p>
            <div className="mt-4 grid gap-2 text-sm">
              <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-3"><span className="flex items-center gap-2 font-bold text-white"><HardDrive size={15} /> Cet appareil</span><span className="mt-1 block text-muted">{conflict.local.date} · {conflict.local.production} produits · {conflict.local.description || 'Sans description'}</span></div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-3"><span className="flex items-center gap-2 font-bold text-white"><Cloud size={15} /> Compte cloud</span><span className="mt-1 block text-muted">{conflict.remote.date} · {conflict.remote.production} produits · {conflict.remote.description || 'Sans description'}</span></div>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button className="rounded-2xl bg-white/10 px-3 py-3 text-sm font-bold text-white" type="button" onClick={onKeepLocal}>Garder local</button>
              <button className="rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-300 px-3 py-3 text-sm font-black text-ink" type="button" onClick={onKeepRemote}>Garder cloud</button>
            </div>
            <p className="mt-3 flex items-center justify-center gap-1 text-center text-xs text-muted"><X size={13} /> La décision est enregistrée pour cette journée.</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
