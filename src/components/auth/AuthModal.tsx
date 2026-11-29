import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { KeyRound, LockKeyhole, Mail, ShieldCheck, UserPlus, X } from 'lucide-react'
import { FormEvent, useEffect, useState } from 'react'
import { MIN_PASSWORD_LENGTH } from '../../services/authService'
import { normalizeVisaInput } from '../../services/operatorProfileService'
import { useAuthStore } from '../../store/authStore'

type AuthMode = 'login' | 'register' | 'reset'

type AuthModalProps = {
  open: boolean
  onClose: () => void
}

export function AuthModal({ open, onClose }: AuthModalProps) {
  const reducedMotion = useReducedMotion()
  const { configured, error, loading, login, register, resetPassword, clearError } = useAuthStore()
  const [mode, setMode] = useState<AuthMode>('login')
  const [email, setEmail] = useState('')
  const [visa, setVisa] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setMode('login')
    setVisa('')
    setMessage(null)
    clearError()
  }, [clearError, open])

  function changeMode(nextMode: AuthMode) {
    setMode(nextMode)
    setMessage(null)
    clearError()
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setMessage(null)

    if (mode === 'register' && password !== confirmation) {
      setMessage('Les mots de passe ne correspondent pas.')
      return
    }

    try {
      if (mode === 'login') {
        await login(email, password)
        onClose()
      } else if (mode === 'register') {
        await register(email, password, visa)
        setMessage('Vérifiez votre adresse e-mail pour activer la synchronisation.')
      } else {
        await resetPassword(email)
        setMessage('Si cette adresse existe, un e-mail de récupération a été envoyé.')
      }
    } catch {
      // The auth store exposes the translated error without interrupting the modal.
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
          aria-labelledby="auth-title"
        >
          <motion.div
            className="relative w-full max-w-sm rounded-3xl border border-white/10 bg-surface p-5 shadow-premium"
            initial={reducedMotion ? false : { opacity: 0, y: 24, scale: 0.96 }}
            animate={reducedMotion ? undefined : { opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: 20, scale: 0.96 }}
          >
            <button className="icon-button absolute right-4 top-4" type="button" onClick={onClose} aria-label="Fermer">
              <X size={17} />
            </button>
            <div className="pr-12">
              <div className="mb-3 grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-emerald-300 to-cyan-300 text-ink shadow-glow">
                {mode === 'register' ? <UserPlus size={21} /> : mode === 'reset' ? <KeyRound size={21} /> : <ShieldCheck size={21} />}
              </div>
              <h2 id="auth-title" className="text-xl font-black text-white">
                {mode === 'register' ? 'Créer un compte' : mode === 'reset' ? 'Mot de passe oublié ?' : 'Connexion'}
              </h2>
              <p className="mt-1 text-sm text-muted">
                Synchronisez vos journées entre vos appareils, ou continuez sans compte.
              </p>
            </div>

            {!configured ? (
              <div className="mt-5 rounded-2xl border border-amber-300/20 bg-amber-300/10 p-4 text-sm text-amber-100">
                Le mode synchronisé n'est pas configuré sur cet environnement. Vos données locales restent disponibles.
              </div>
            ) : (
              <form className="mt-5 grid gap-3" onSubmit={handleSubmit}>
                {mode === 'register' && (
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
                      aria-describedby="visa-help"
                      required
                    />
                    <span id="visa-help" className="text-xs font-normal text-muted">
                      Votre identifiant opérateur composé de 3 lettres majuscules.
                    </span>
                  </label>
                )}
                <label className="grid min-w-0 gap-2 text-sm font-semibold text-white">
                  Adresse e-mail
                  <span className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-3.5 text-muted" size={17} aria-hidden="true" />
                    <input className="field pl-10" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
                  </span>
                </label>

                {mode !== 'reset' && (
                  <label className="grid min-w-0 gap-2 text-sm font-semibold text-white">
                    Mot de passe
                    <span className="relative">
                      <LockKeyhole className="pointer-events-none absolute left-3 top-3.5 text-muted" size={17} aria-hidden="true" />
                      <input className="field pl-10" type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} minLength={MIN_PASSWORD_LENGTH} value={password} onChange={(event) => setPassword(event.target.value)} required />
                    </span>
                  </label>
                )}

                {mode === 'register' && (
                  <label className="grid min-w-0 gap-2 text-sm font-semibold text-white">
                    Confirmer le mot de passe
                    <input className="field" type="password" autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} required />
                  </label>
                )}

                {(error || message) && (
                  <p className={`text-sm font-semibold ${error ? 'text-red-200' : 'text-emerald-200'}`} role="status">
                    {error ?? message}
                  </p>
                )}

                <button className="mt-1 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-300 px-4 py-3 font-black text-ink shadow-glow disabled:cursor-not-allowed disabled:opacity-60" type="submit" disabled={loading}>
                  {loading ? 'Chargement…' : mode === 'register' ? 'Créer un compte' : mode === 'reset' ? 'Envoyer le lien' : 'Se connecter'}
                </button>
              </form>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-sm">
              {configured && mode === 'login' && (
                <>
                  <button className="font-semibold text-cyan-200" type="button" onClick={() => changeMode('reset')}>
                    Mot de passe oublié ?
                  </button>
                  <button className="font-semibold text-white" type="button" onClick={() => changeMode('register')}>
                    Créer un compte
                  </button>
                </>
              )}
              {configured && mode === 'register' && (
                <button className="font-semibold text-white" type="button" onClick={() => changeMode('login')}>
                  J'ai déjà un compte
                </button>
              )}
              {configured && mode === 'reset' && (
                <button className="font-semibold text-white" type="button" onClick={() => changeMode('login')}>
                  Retour à la connexion
                </button>
              )}
              <button className="font-semibold text-muted" type="button" onClick={onClose}>
                Continuer sans compte
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
