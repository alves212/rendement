import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { BadgeCheck, Cloud, Download, LogOut, MailCheck, RefreshCw, Settings2, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { rendementBands } from '../../constants/rendement'
import { exportDaysAsJson } from '../../services/productionSyncService'
import type { AccountDeletionState } from '../../services/accountDeletionService'
import { useAuthStore } from '../../store/authStore'
import { useProductionStore } from '../../store/productionStore'
import type { SyncStatus } from '../../types/sync'
import type { RankingVisibilityState } from '../../types/ranking'
import type { AppearanceSyncState } from '../../types/appearance'
import type { GameSettingState } from '../../types/game'
import { getGlowShadow } from '../../utils/glow'

type AccountPanelProps = {
  open: boolean
  onClose: () => void
  status: SyncStatus
  onLogout: () => Promise<boolean>
  onAccountDeleted: () => Promise<void>
  onImportLocal: () => void
  deletionState: AccountDeletionState | null
  visa: string | null
  isAdmin: boolean
  rankingEnabled: boolean | null
  rankingSettingState: RankingVisibilityState
  rankingAdminLoading: boolean
  rankingAdminError: string | null
  onToggleRanking: (enabled: boolean) => void
  gameEnabled: boolean | null
  gameSettingState: GameSettingState
  gameAdminLoading: boolean
  gameAdminError: string | null
  onToggleGame: (enabled: boolean) => void
  glowIntensity: number
  glowSyncState: AppearanceSyncState
  glowSaving: boolean
  glowError: string | null
  onGlowIntensityChange: (value: number) => void
}

function statusLabel(status: SyncStatus) {
  return {
    local: 'Mode local',
    syncing: 'Synchronisation…',
    synced: 'Synchronisé',
    offline: 'Hors ligne',
    pending: 'Modifications en attente',
    error: 'Erreur de synchronisation',
  }[status]
}

function glowStatusLabel(state: AppearanceSyncState) {
  return {
    default: 'Valeur par défaut',
    synced: 'Synchronisée',
    offline: 'Hors ligne · dernière valeur confirmée',
    saving: 'Synchronisation…',
    error: 'Erreur de synchronisation',
  }[state]
}

export function AccountPanel({ open, onAccountDeleted, onClose, onLogout, onImportLocal, status, deletionState, visa, isAdmin, rankingEnabled, rankingSettingState, rankingAdminLoading, rankingAdminError, onToggleRanking, gameEnabled, gameSettingState, gameAdminLoading, gameAdminError, onToggleGame, glowIntensity, glowSyncState, glowSaving, glowError, onGlowIntensityChange }: AccountPanelProps) {
  const reducedMotion = useReducedMotion()
  const { user, loading, resendVerification, refreshUser, deleteAccount, deletionProgress, error } = useAuthStore()
  const { days, cloudDays, syncError, syncMode } = useProductionStore()
  const [message, setMessage] = useState<string | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deletePassword, setDeletePassword] = useState('')
  const [previewBandLabel, setPreviewBandLabel] = useState(rendementBands[0]?.label ?? 'Rouge')
  const previewBand = rendementBands.find((band) => band.label === previewBandLabel) ?? rendementBands[0]

  function downloadExport() {
    const blob = new Blob([exportDaysAsJson(syncMode === 'cloud' ? cloudDays : days)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `rendement-${new Date().toISOString().slice(0, 10)}.json`
    link.click()
    URL.revokeObjectURL(url)
    setMessage('Export des données téléchargé.')
  }

  async function handleLogout() {
    if (status === 'pending' && !window.confirm('Des modifications sont encore en attente. Voulez-vous les confirmer avant de vous déconnecter ?')) return
    try {
      const loggedOut = await onLogout()
      if (loggedOut) onClose()
    } catch {
      // The auth store keeps the translated error visible on the account panel.
    }
  }

  async function handleDeleteAccount() {
    if (!window.confirm('Supprimer définitivement le compte et toutes ses journées ?')) return
    try {
      await deleteAccount(deletePassword)
      await onAccountDeleted()
      onClose()
    } catch {
      // The auth store keeps the translated error visible on the panel.
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-md" initial={reducedMotion ? false : { opacity: 0 }} animate={reducedMotion ? undefined : { opacity: 1 }} exit={reducedMotion ? undefined : { opacity: 0 }} role="dialog" aria-modal="true" aria-labelledby="account-title">
          <motion.div className="relative w-full max-w-sm rounded-3xl border border-white/10 bg-surface p-5 shadow-premium" initial={reducedMotion ? false : { opacity: 0, y: 24, scale: 0.96 }} animate={reducedMotion ? undefined : { opacity: 1, y: 0, scale: 1 }} exit={reducedMotion ? undefined : { opacity: 0, y: 20, scale: 0.96 }}>
            <button className="icon-button absolute right-4 top-4" type="button" onClick={onClose} aria-label="Fermer"><X size={17} /></button>
            <div className="pr-12">
              <div className="mb-3 grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-emerald-300 to-cyan-300 text-ink shadow-glow"><Cloud size={21} /></div>
              <h2 id="account-title" className="text-xl font-black text-white">Mon compte</h2>
              <p className="mt-1 break-words text-sm text-muted">{user?.email}</p>
            </div>

            <div className="mt-5 grid gap-3">
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.05] p-3 text-sm">
                <span className="flex min-w-0 items-center gap-2 text-muted"><MailCheck size={16} /> Vérification</span>
                <span className={user?.emailVerified ? 'font-bold text-emerald-200' : 'font-bold text-amber-200'}>{user?.emailVerified ? 'Confirmée' : 'À confirmer'}</span>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.05] p-3 text-sm">
                <span className="flex min-w-0 items-center gap-2 text-muted"><RefreshCw size={16} /> Synchronisation</span>
                <span className="text-right font-bold text-white">{statusLabel(status)}</span>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.05] p-3 text-sm">
                <span className="flex min-w-0 items-center gap-2 text-muted"><BadgeCheck size={16} /> Visa</span>
                <span className="font-black tracking-[0.18em] text-white">{visa ?? 'À renseigner'}</span>
              </div>
              {isAdmin && (
                <section className="grid gap-3 rounded-2xl border border-cyan-200/20 bg-cyan-200/[0.06] p-3" aria-labelledby="administration-title">
                  <div className="flex items-center gap-2 text-cyan-100">
                    <Settings2 size={16} aria-hidden="true" />
                    <h3 id="administration-title" className="text-sm font-black">Administration</h3>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white">Classement TOP 10</p>
                      <p className="text-xs text-muted">
                        {rankingEnabled === null
                          ? 'Configuration indisponible'
                          : rankingEnabled
                            ? 'Visible par tous les opérateurs'
                            : 'Masqué pour tous les opérateurs'}
                      </p>
                    </div>
                    <button
                      className={`relative h-7 w-12 shrink-0 rounded-full border transition ${rankingEnabled ? 'border-cyan-200/40 bg-cyan-300/60' : 'border-white/15 bg-white/10'} disabled:cursor-not-allowed disabled:opacity-50`}
                      type="button"
                      role="switch"
                      aria-checked={rankingEnabled === true}
                      aria-label="Classement TOP 10"
                      disabled={rankingAdminLoading || rankingEnabled === null}
                      onClick={() => onToggleRanking(!rankingEnabled)}
                    >
                      <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${rankingEnabled ? 'left-6' : 'left-1'}`} />
                    </button>
                  </div>
                  <p className="text-xs text-muted">Ce paramètre s’applique à tous les opérateurs.</p>
                  {rankingAdminError && <p className="text-xs font-semibold text-red-200" role="alert">{rankingAdminError}</p>}
                  {rankingSettingState === 'offline' && <p className="text-xs font-semibold text-amber-100">Dernière configuration disponible hors ligne.</p>}
                  <div className="mt-1 flex items-center justify-between gap-3 border-t border-white/10 pt-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white">Trempage Challenge</p>
                      <p className="text-xs text-muted">Autoriser les opérateurs à accéder au jeu.</p>
                    </div>
                    <button
                      className={`relative h-7 w-12 shrink-0 rounded-full border transition ${gameEnabled ? 'border-cyan-200/40 bg-cyan-300/60' : 'border-white/15 bg-white/10'} disabled:cursor-not-allowed disabled:opacity-50`}
                      type="button"
                      role="switch"
                      aria-checked={gameEnabled === true}
                      aria-label="Trempage Challenge"
                      disabled={gameAdminLoading || gameEnabled === null}
                      onClick={() => onToggleGame(!gameEnabled)}
                    >
                      <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${gameEnabled ? 'left-6' : 'left-1'}`} />
                    </button>
                  </div>
                  <p className="text-xs font-semibold text-muted">
                    {gameEnabled === null
                      ? 'Configuration indisponible'
                      : gameEnabled
                        ? 'Activé'
                        : 'Désactivé'}
                  </p>
                  {gameSettingState === 'offline' && <p className="text-xs font-semibold text-amber-100">Dernière configuration disponible hors ligne.</p>}
                  {gameAdminError && <p className="text-xs font-semibold text-red-200" role="alert">{gameAdminError}</p>}
                </section>
              )}
              {isAdmin && previewBand && (
                <section className="grid gap-3 rounded-2xl border border-amber-200/20 bg-amber-200/[0.06] p-3" aria-labelledby="appearance-title">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 id="appearance-title" className="text-sm font-black text-white">Intensité lumineuse</h3>
                      <p className="mt-1 text-xs text-muted">Ce réglage s’applique à tous les opérateurs.</p>
                    </div>
                    <output className="shrink-0 text-lg font-black text-amber-100" htmlFor="glow-intensity">{glowIntensity} %</output>
                  </div>
                  <input
                    id="glow-intensity"
                    className="w-full accent-amber-300"
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={glowIntensity}
                    aria-label="Intensité lumineuse"
                    onChange={(event) => onGlowIntensityChange(Number(event.target.value))}
                  />
                  <div className="flex justify-between text-[11px] font-bold text-muted"><span>0 %</span><span>100 %</span></div>
                  <div className="grid gap-2 rounded-2xl border border-white/10 bg-black/10 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-[0.16em] text-muted">Prévisualisation</span>
                      <span className="text-xs font-black" style={{ color: previewBand.color }}>{previewBand.label}</span>
                    </div>
                    <div className="flex flex-wrap gap-2" role="group" aria-label="Couleur de prévisualisation">
                      {rendementBands.map((band) => (
                        <button
                          key={band.label}
                          className={`h-6 w-6 rounded-full border-2 transition ${previewBand.label === band.label ? 'scale-110 border-white' : 'border-transparent opacity-70'}`}
                          type="button"
                          aria-label={`Prévisualiser ${band.label}`}
                          aria-pressed={previewBand.label === band.label}
                          style={{ backgroundColor: band.color }}
                          onClick={() => setPreviewBandLabel(band.label)}
                        />
                      ))}
                    </div>
                    <div
                      className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm font-black text-white"
                      style={{ boxShadow: getGlowShadow(previewBand.color, glowIntensity), transition: 'box-shadow 420ms ease' }}
                    >
                      <span>Glow {previewBand.label}</span>
                      <span>{glowIntensity} %</span>
                    </div>
                  </div>
                  <p className="text-xs font-semibold text-muted" role="status">{glowSaving ? 'Synchronisation…' : glowStatusLabel(glowSyncState)}</p>
                  {glowError && <p className="text-xs font-semibold text-red-200" role="alert">{glowError}</p>}
                </section>
              )}
              {syncError && <p className="text-sm font-semibold text-red-200" role="alert">{syncError}</p>}
              {!user?.emailVerified && (
                <div className="grid gap-2">
                  <p className="text-sm text-amber-100">Vérifiez votre adresse e-mail pour activer les données cloud.</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button className="rounded-2xl bg-white/10 px-3 py-3 text-sm font-bold text-white" type="button" onClick={() => void resendVerification()}>Renvoyer l’e-mail</button>
                    <button className="rounded-2xl bg-white/10 px-3 py-3 text-sm font-bold text-white" type="button" onClick={() => void refreshUser()}>Actualiser</button>
                  </div>
                </div>
              )}
              {message && <p className="text-sm font-semibold text-emerald-200" role="status">{message}</p>}
              {error && <p className="text-sm font-semibold text-red-200" role="alert">{error}</p>}
              {(deletionState || deletionProgress) && (
                <div className="grid gap-1 rounded-2xl border border-red-300/20 bg-red-300/10 p-3 text-sm text-red-100" role="status">
                  <p className="font-bold">Suppression du compte en cours</p>
                  <p>Les nouvelles modifications cloud sont bloquées. Vous pouvez reprendre la suppression après une interruption.</p>
                  {(deletionProgress || deletionState) && (
                    <p className="font-semibold">
                      {deletionProgress?.deletedCount ?? deletionState?.deletedCount ?? 0} / {deletionProgress?.totalCount ?? deletionState?.totalCount ?? 0} journées supprimées
                    </p>
                  )}
                </div>
              )}
              <button className="flex items-center justify-center gap-2 rounded-2xl bg-white/10 px-4 py-3 font-bold text-white" type="button" onClick={downloadExport}><Download size={17} /> Exporter mes données</button>
              {syncMode === 'cloud' && days.length > 0 && <button className="flex items-center justify-center gap-2 rounded-2xl bg-white/10 px-4 py-3 font-bold text-white" type="button" onClick={onImportLocal}><Download size={17} /> Importer les données locales</button>}
              <button className="flex items-center justify-center gap-2 rounded-2xl border border-red-300/20 bg-red-300/10 px-4 py-3 font-bold text-red-100 disabled:opacity-60" type="button" onClick={() => void handleLogout()} disabled={loading}><LogOut size={17} /> Se déconnecter</button>
              {!deleteOpen ? (
                <button className="flex items-center justify-center gap-2 rounded-2xl border border-red-300/20 px-4 py-3 text-sm font-bold text-red-200" type="button" onClick={() => setDeleteOpen(true)}><Trash2 size={16} /> {deletionState ? 'Reprendre la suppression' : 'Supprimer mon compte'}</button>
              ) : (
                <div className="grid gap-2 rounded-2xl border border-red-300/20 bg-red-300/10 p-3">
                  <p className="text-sm font-semibold text-red-100">Cette action supprime les données cloud restantes puis le compte Authentication. Une réauthentification est requise.</p>
                  <input className="field" type="password" autoComplete="current-password" placeholder="Mot de passe" value={deletePassword} onChange={(event) => setDeletePassword(event.target.value)} />
                  <div className="grid grid-cols-2 gap-2">
                    <button className="rounded-2xl bg-white/10 px-3 py-3 text-sm font-bold text-white" type="button" onClick={() => setDeleteOpen(false)}>Annuler</button>
                    <button className="rounded-2xl bg-red-400 px-3 py-3 text-sm font-black text-red-950 disabled:opacity-60" type="button" onClick={() => void handleDeleteAccount()} disabled={loading || deletePassword.length === 0}>Confirmer</button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
