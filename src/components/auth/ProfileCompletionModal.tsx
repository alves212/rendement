import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { BadgeCheck, X } from 'lucide-react'
import { FormEvent, useEffect, useState } from 'react'
import { normalizeVisaInput } from '../../services/operatorProfileService'

type ProfileCompletionModalProps = {
  open: boolean
  initialVisa: string
  error: string | null
  saving: boolean
  onSubmit: (visa: string) => Promise<void>
  onContinueLocal: () => void
}

export function ProfileCompletionModal({ open, initialVisa, error, saving, onSubmit, onContinueLocal }: ProfileCompletionModalProps) {
  const reducedMotion = useReducedMotion()
  const [visa, setVisa] = useState('')

  useEffect(() => {
    if (open) setVisa(normalizeVisaInput(initialVisa))
  }, [initialVisa, open])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    try {
      await onSubmit(visa)
    } catch {
      // The hook exposes the translated error in the modal.
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-md"
          initial={reducedMotion ? false : { opacity: 0 }}
          animate={reducedMotion ? undefined : { opacity: 1 }}
          exit={reducedMotion ? undefined : { opacity: 0 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-completion-title"
        >
          <motion.div
            className="relative w-full max-w-sm rounded-3xl border border-white/10 bg-surface p-5 shadow-premium"
            initial={reducedMotion ? false : { opacity: 0, y: 24, scale: 0.96 }}
            animate={reducedMotion ? undefined : { opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: 20, scale: 0.96 }}
          >
            <button className="icon-button absolute right-4 top-4" type="button" onClick={onContinueLocal} aria-label="Fermer">
              <X size={17} />
            </button>
            <div className="pr-10">
              <div className="mb-3 grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-emerald-300 to-cyan-300 text-ink shadow-glow">
                <BadgeCheck size={21} />
              </div>
              <h2 id="profile-completion-title" className="text-xl font-black text-white">Compléter votre profil</h2>
              <p className="mt-1 text-sm text-muted">Veuillez renseigner votre visa opérateur pour compléter votre compte.</p>
            </div>

            <form className="mt-5 grid gap-3" onSubmit={handleSubmit}>
              <label className="grid min-w-0 gap-2 text-sm font-semibold text-white">
                Visa
                <input
                  className="field uppercase"
                  type="text"
                  autoComplete="off"
                  autoCapitalize="characters"
                  inputMode="text"
                  maxLength={3}
                  pattern="[A-Z]{3}"
                  placeholder="Ex. DAA"
                  value={visa}
                  onChange={(event) => setVisa(normalizeVisaInput(event.target.value))}
                  required
                />
                <span className="text-xs font-normal text-muted">Votre identifiant opérateur composé de 3 lettres majuscules.</span>
              </label>
              {error && <p className="text-sm font-semibold text-red-200" role="alert">{error}</p>}
              <button className="rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-300 px-4 py-3 font-black text-ink shadow-glow disabled:cursor-not-allowed disabled:opacity-60" type="submit" disabled={saving}>
                {saving ? 'Enregistrement…' : 'Enregistrer mon visa'}
              </button>
            </form>

            <button className="mt-4 w-full text-sm font-semibold text-muted" type="button" onClick={onContinueLocal}>
              Continuer en mode local
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
