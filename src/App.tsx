import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  BarChart3,
  CheckCircle2,
  Filter,
  RotateCcw,
  ShieldCheck,
  Trash2,
  UserRound,
} from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { AccountPanel } from './components/auth/AccountPanel'
import { AuthModal } from './components/auth/AuthModal'
import { ProfileCompletionModal } from './components/auth/ProfileCompletionModal'
import { MonthlyRanking } from './components/dashboard/MonthlyRanking'
import { DayList } from './components/DayList'
import { EditDayModal } from './components/EditDayModal'
import { TrempageChallengeCard } from './components/game/TrempageChallengeCard'
import { KpiCard } from './components/KpiCard'
import { MonthSwitcher } from './components/MonthSwitcher'
import { PaymentGrid } from './components/PaymentGrid'
import { ProductionForm } from './components/ProductionForm'
import { RendementMeter } from './components/RendementMeter'
import { ResetModal } from './components/ResetModal'
import { ConflictDialog } from './components/sync/ConflictDialog'
import { MigrationDialog } from './components/sync/MigrationDialog'
import { SyncStatus } from './components/sync/SyncStatus'
import { useAuth } from './hooks/useAuth'
import { useAppearanceSettings } from './hooks/useAppearanceSettings'
import { useCloudSync } from './hooks/useCloudSync'
import { useGameAvailability } from './hooks/useGameAvailability'
import { useMonthlyRanking } from './hooks/useMonthlyRanking'
import { useOperatorProfile } from './hooks/useOperatorProfile'
import { useRankingAdministration } from './hooks/useRankingAdministration'
import { useRankingVisibility } from './hooks/useRankingVisibility'
import { useProductionStore } from './store/productionStore'
import type { ProductionDay } from './types/production'
import { daysForMonth, getRendementBand, getTotals } from './utils/production'
import { ShareQrCode } from './components/ShareQrCode'
import { getTrempageRecord, saveTrempageRecord } from './utils/trempageStorage'

const ChartsPanel = lazy(() =>
  import('./components/ChartsPanel').then((module) => ({
    default: module.ChartsPanel,
  })),
)

const TrempageChallenge = lazy(() =>
  import('./components/game/TrempageChallenge').then((module) => ({
    default: module.TrempageChallenge,
  })),
)

export default function App() {
  const reducedMotion = useReducedMotion()
  const auth = useAuth()
  const operatorProfile = useOperatorProfile()
  const cloudSync = useCloudSync({ profileReady: Boolean(operatorProfile.profile) })
  const [editingDay, setEditingDay] = useState<ProductionDay | null>(null)
  const [resetOpen, setResetOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [profileDeferred, setProfileDeferred] = useState(false)
  const [trempageOpen, setTrempageOpen] = useState(false)
  const [trempageRecord, setTrempageRecord] = useState(0)

  const {
    addDay,
    cloudDays,
    currentMonth,
    days,
    deleteDay,
    historyOpen,
    moveMonth,
    resetAll,
    syncMode,
    syncStatus,
    toggleHistory,
    updateDay,
  } = useProductionStore()
  const rankingVisibility = useRankingVisibility(operatorProfile.profile, syncMode)
  const rankingAdministration = useRankingAdministration(operatorProfile.profile)
  const appearance = useAppearanceSettings(operatorProfile.profile, rankingAdministration.isAdmin)
  const gameAvailability = useGameAvailability(operatorProfile.profile, rankingAdministration.isAdmin)
  const rankingVisible = rankingAdministration.isAdmin
    || (rankingVisibility.known && rankingVisibility.enabled)
  const gameVisible = rankingAdministration.isAdmin
    || (gameAvailability.known && gameAvailability.enabled)

  useEffect(() => {
    setTrempageRecord(getTrempageRecord(auth.user?.uid ?? null))
  }, [auth.authRevision, auth.user?.uid])

  const handleTrempageRecord = useCallback((score: number) => {
    setTrempageRecord((current) => {
      if (score <= current) return current
      saveTrempageRecord(score, auth.user?.uid ?? null)
      return score
    })
  }, [auth.user?.uid])

  useEffect(() => {
    void auth.initialize()
  }, [auth.initialize])

  useEffect(() => {
    setProfileDeferred(false)
  }, [auth.authRevision])

  const activeDays = !auth.initialized
    ? []
    : auth.user?.emailVerified && operatorProfile.profile
      ? syncMode === 'cloud' ? cloudDays : []
      : syncMode === 'cloud' ? cloudDays : days

  async function handleLogout() {
    const ready = await cloudSync.prepareForLogout()
    if (!ready) return false
    await auth.logout()
    window.location.reload()
    return true
  }

  async function handleAccountDeleted() {
    await cloudSync.prepareForLogout(true)
    window.location.reload()
  }

  const monthDays = useMemo(
    () => daysForMonth(activeDays, currentMonth),
    [activeDays, currentMonth],
  )
  const visibleDays = historyOpen ? monthDays : monthDays.slice(0, 3)
  const totals = useMemo(() => getTotals(monthDays), [monthDays])
  const band = getRendementBand(totals.rendementOfficiel)
  const cardGlowColor = totals.production > 0 ? band?.color ?? null : null
  const monthlyRanking = useMonthlyRanking({
    month: currentMonth,
    days: activeDays,
    profile: operatorProfile.profile,
    syncMode,
    syncStatus,
    rankingVisible,
  })

  return (
    <main className="min-h-screen overflow-x-hidden bg-ink text-white">
      <div className="fixed inset-0 -z-10">
        <div className="absolute left-1/2 top-[-12rem] h-[28rem] w-[28rem] -translate-x-1/2 rounded-full bg-emerald-400/20 blur-3xl" />
        <div className="absolute bottom-0 right-[-9rem] h-[26rem] w-[26rem] rounded-full bg-violet-500/20 blur-3xl" />
        <div
          className="absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.055) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.055) 1px, transparent 1px)',
            backgroundSize: '44px 44px',
          }}
        />
      </div>

      <motion.div
        className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pb-10 pt-[max(1rem,env(safe-area-inset-top))]"
        initial={reducedMotion ? false : { opacity: 0 }}
        animate={reducedMotion ? undefined : { opacity: 1 }}
      >
        <header className="pt-2">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-emerald-300 to-cyan-300 text-ink shadow-glow">
                <ShieldCheck size={25} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-[0.28em] text-muted">
                  Production
                </p>
                <h1 className="flex min-w-0 items-center gap-2 text-3xl font-black tracking-tight">
                  <span>Rendement</span>
                  {auth.user?.emailVerified && operatorProfile.profile?.visa && (
                    <span className="shrink-0 rounded-full border border-cyan-200/20 bg-cyan-200/10 px-2 py-1 text-xs font-black tracking-[0.16em] text-cyan-100">
                      {operatorProfile.profile.visa}
                    </span>
                  )}
                </h1>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                className="icon-button text-cyan-100"
                type="button"
                aria-label={auth.user ? 'Mon compte' : 'Se connecter'}
                onClick={() => setAccountOpen(true)}
              >
                <UserRound size={19} />
              </button>
              <button
                className="icon-button text-red-200"
                type="button"
                aria-label="Réinitialiser les données"
                onClick={() => setResetOpen(true)}
              >
                <RotateCcw size={19} />
              </button>
            </div>
          </div>

          <div className="grid gap-2">
            <MonthSwitcher month={currentMonth} onMove={moveMonth} />
            <div className="flex justify-end px-2">
              <SyncStatus status={syncStatus} onClick={() => setAccountOpen(true)} />
            </div>
          </div>
        </header>

        <AnimatePresence mode="wait">
          <motion.div
            key={currentMonth}
            className="grid gap-5"
            initial={reducedMotion ? false : { opacity: 0, x: 18 }}
            animate={reducedMotion ? undefined : { opacity: 1, x: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, x: -18 }}
            transition={{ duration: 0.28, ease: 'easeOut' }}
          >
            <RendementMeter
              rendement={totals.rendementOfficiel}
              rendementBrut={totals.rendementBrut}
              glowIntensity={appearance.effectiveIntensity}
            />

            <section className="grid grid-cols-2 gap-3">
              <KpiCard
                label="Produit"
                value={totals.production}
                icon={<BarChart3 size={18} />}
                tone="success"
                glowColor={cardGlowColor}
                glowIntensity={appearance.effectiveIntensity}
              />
              <KpiCard
                label="Rebus"
                value={totals.rebusTotal}
                icon={<Trash2 size={18} />}
                tone="danger"
                glowColor={cardGlowColor}
                glowIntensity={appearance.effectiveIntensity}
              />
              <KpiCard
                label="Conformes"
                value={totals.conformes}
                icon={<CheckCircle2 size={18} />}
                glowColor={cardGlowColor}
                glowIntensity={appearance.effectiveIntensity}
              />
              <KpiCard
                label="R7/R8"
                value={totals.rebusR7R8}
                icon={<Filter size={18} />}
                tone="premium"
                glowColor={cardGlowColor}
                glowIntensity={appearance.effectiveIntensity}
              />
            </section>

            <ProductionForm onSubmit={addDay} />

            <div className="flex items-center justify-between">
              <p className="text-sm font-bold text-muted">
                Couleur active :{' '}
                <span style={band ? { color: band.color } : undefined}>{band?.label ?? 'Aucune'}</span>
              </p>
              <motion.button
                whileTap={{ scale: 0.96 }}
                className="rounded-full border border-white/10 bg-white/10 px-4 py-2 text-sm font-black text-white"
                type="button"
                onClick={toggleHistory}
              >
                {historyOpen ? 'Réduire' : 'Tout afficher'}
              </motion.button>
            </div>

            <DayList
              days={visibleDays}
              onEdit={setEditingDay}
              onDelete={deleteDay}
            />
            <Suspense
              fallback={
                <div className="rounded-3xl border border-white/10 bg-white/[0.055] p-6 text-sm font-semibold text-muted">
                  Chargement des graphiques...
                </div>
              }
            >
              <ChartsPanel days={monthDays} />
            </Suspense>
            {rankingVisible && (
              <MonthlyRanking
                month={currentMonth}
                entries={monthlyRanking.entries}
                currentVisa={operatorProfile.profile?.visa ?? null}
                status={monthlyRanking.status}
                fromCache={monthlyRanking.fromCache}
                error={monthlyRanking.error}
                isAdmin={rankingAdministration.isAdmin}
                rankingEnabled={rankingVisibility.known ? rankingVisibility.enabled : null}
              />
            )}
            <PaymentGrid />
            {gameVisible && <TrempageChallengeCard record={trempageRecord} onPlay={() => setTrempageOpen(true)} />}
            <ShareQrCode />
          </motion.div>
        </AnimatePresence>
      </motion.div>

      <EditDayModal
        day={editingDay}
        onClose={() => setEditingDay(null)}
        onSave={updateDay}
      />
      <ResetModal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={resetAll}
      />
      {auth.user ? (
        <AccountPanel
          open={accountOpen}
          onClose={() => setAccountOpen(false)}
          onAccountDeleted={handleAccountDeleted}
          onLogout={handleLogout}
          onImportLocal={cloudSync.reopenMigration}
          deletionState={cloudSync.deletionState}
          status={syncStatus}
          visa={operatorProfile.profile?.visa ?? null}
          isAdmin={rankingAdministration.isAdmin}
          rankingEnabled={rankingVisibility.known ? rankingVisibility.enabled : null}
          rankingSettingState={rankingVisibility.state}
          rankingAdminLoading={rankingAdministration.loading}
          rankingAdminError={rankingAdministration.error}
          onToggleRanking={(enabled) => void rankingAdministration.toggleRanking(enabled)}
          gameEnabled={gameAvailability.known ? gameAvailability.enabled : null}
          gameSettingState={gameAvailability.state}
          gameAdminLoading={gameAvailability.loading}
          gameAdminError={gameAvailability.error}
          onToggleGame={(enabled) => void gameAvailability.toggleGame(enabled)}
          glowIntensity={appearance.effectiveIntensity}
          glowSyncState={appearance.state}
          glowSaving={appearance.saving}
          glowError={appearance.error}
          onGlowIntensityChange={appearance.changePreviewIntensity}
        />
      ) : (
        <AuthModal open={accountOpen} onClose={() => setAccountOpen(false)} />
      )}
      {trempageOpen && (
        <Suspense fallback={null}>
          <TrempageChallenge
            open={trempageOpen}
            record={trempageRecord}
            visa={operatorProfile.profile?.visa ?? null}
            onRecord={handleTrempageRecord}
            onClose={() => setTrempageOpen(false)}
          />
        </Suspense>
      )}
      <ProfileCompletionModal
        open={Boolean(auth.user?.emailVerified && operatorProfile.status === 'missing' && !profileDeferred)}
        initialVisa={operatorProfile.pendingVisa}
        error={operatorProfile.error}
        saving={operatorProfile.saving}
        onSubmit={async (visa) => {
          await operatorProfile.saveVisa(visa)
        }}
        onContinueLocal={() => setProfileDeferred(true)}
      />
      {cloudSync.migration && (
        <MigrationDialog
          localCount={cloudSync.migration.localDays.length}
          remoteCount={cloudSync.migration.remoteDays.length}
          conflicts={cloudSync.migration.conflicts}
          loading={cloudSync.migrationLoading}
          onImport={() => void cloudSync.completeMigration('import')}
          onRemote={() => void cloudSync.completeMigration('remote')}
          onLater={() => void cloudSync.completeMigration('later')}
        />
      )}
      <ConflictDialog
        conflict={cloudSync.conflicts[0] ?? null}
        onKeepLocal={() => cloudSync.resolveConflicts('local')}
        onKeepRemote={() => cloudSync.resolveConflicts('remote')}
      />
    </main>
  )
}
