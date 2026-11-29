import { Cloud, CloudOff, LoaderCircle, UploadCloud, WifiOff, XCircle } from 'lucide-react'
import type { SyncStatus as SyncStatusValue } from '../../types/sync'

type SyncStatusProps = {
  status: SyncStatusValue
  onClick: () => void
}

const statusConfig: Record<SyncStatusValue, { label: string; className: string; icon: typeof Cloud }> = {
  local: { label: 'Mode local', className: 'text-muted', icon: CloudOff },
  syncing: { label: 'Synchronisation…', className: 'text-cyan-200', icon: LoaderCircle },
  synced: { label: 'Synchronisé', className: 'text-emerald-200', icon: Cloud },
  offline: { label: 'Hors ligne', className: 'text-amber-200', icon: WifiOff },
  pending: { label: 'Modifications en attente', className: 'text-amber-200', icon: UploadCloud },
  error: { label: 'Erreur de synchronisation', className: 'text-red-200', icon: XCircle },
}

export function SyncStatus({ status, onClick }: SyncStatusProps) {
  const config = statusConfig[status]
  const Icon = config.icon

  return (
    <button className={`flex min-w-0 items-center gap-1.5 text-xs font-bold ${config.className}`} type="button" onClick={onClick}>
      <Icon className={status === 'syncing' ? 'animate-spin' : undefined} size={14} aria-hidden="true" />
      <span className="truncate">{config.label}</span>
    </button>
  )
}
