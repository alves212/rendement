import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { AnimatedNumber } from './AnimatedNumber'

type KpiCardProps = {
  label: string
  value: number
  suffix?: string
  decimals?: number
  icon: ReactNode
  tone?: 'default' | 'success' | 'danger' | 'premium'
  glowColor?: string
  glowOpacity?: number
}

const toneClass = {
  default: 'from-white/12 to-white/5',
  success: 'from-emerald-400/20 to-emerald-300/5',
  danger: 'from-red-400/20 to-red-300/5',
  premium: 'from-violet-400/25 to-cyan-300/5',
}

function hexToRgba(hex: string, alpha: number) {
  const normalized = hex.replace('#', '')
  if (!/^[\da-f]{6}$/i.test(normalized)) return `rgba(139, 92, 246, ${alpha})`

  const red = Number.parseInt(normalized.slice(0, 2), 16)
  const green = Number.parseInt(normalized.slice(2, 4), 16)
  const blue = Number.parseInt(normalized.slice(4, 6), 16)
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`
}

export function KpiCard({ label, value, suffix, decimals, icon, tone = 'default', glowColor, glowOpacity = 0.2 }: KpiCardProps) {
  return (
    <motion.article
      layout
      whileTap={{ scale: 0.985 }}
      className={`rounded-2xl border border-white/10 bg-gradient-to-br ${toneClass[tone]} p-4 backdrop-blur`}
      style={{
        boxShadow: `0 24px 80px ${hexToRgba(glowColor ?? '#8b5cf6', glowOpacity)}`,
        transition: 'box-shadow 420ms ease',
      }}
    >
      <div className="mb-3 flex items-center justify-between text-muted">
        <span className="text-xs font-semibold uppercase tracking-[0.2em]">{label}</span>
        <span className="rounded-full bg-white/10 p-2 text-white">{icon}</span>
      </div>
      <div className="text-2xl font-black tracking-tight text-white">
        <AnimatedNumber value={value} suffix={suffix} decimals={decimals} />
      </div>
    </motion.article>
  )
}
