'use client'

import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Eye, EyeOff, Moon, Sun } from 'lucide-react'
import { db } from '@/lib/repository'
import { authError, connectionError, existingAccount, minLength, passwordError } from '@/lib/auth'

export function AuthCard({ children }: { children: ReactNode }) {
  const [dark, setDark] = useState(false)
  useEffect(() => setDark(window.matchMedia('(prefers-color-scheme: dark)').matches), [])
  return (
    <div className={'app authPage' + (dark ? ' dark' : '')}>
      <main className="auth panel pad">
        <button
          type="button"
          className="round authTheme"
          aria-label={dark ? 'Activar tema claro' : 'Activar tema oscuro'}
          onClick={() => setDark(!dark)}
        >
          {dark ? <Sun /> : <Moon />}
        </button>
        <img src="/teide.svg" width="72" height="72" alt="" />
        <h1>Mi Pacto</h1>
        {children}
      </main>
    </div>
  )
}

function PasswordField({
  label,
  current = false,
  confirm = false,
}: {
  label: string
  current?: boolean
  confirm?: boolean
}) {
  const [visible, setVisible] = useState(false)
  const name = confirm ? 'confirmPassword' : 'password'
  return (
    <div className="passwordField">
      <label htmlFor={name}>{label}</label>
      <input
        id={name}
        name={name}
        type={visible ? 'text' : 'password'}
        autoComplete={current ? 'current-password' : 'new-password'}
        required
        spellCheck={false}
        autoCapitalize="none"
      />
      <button
        type="button"
        className="round"
        aria-label={
          (visible ? 'Ocultar ' : 'Mostrar ') + (confirm ? 'confirmación de contraseña' : 'contraseña')
        }
        onClick={() => setVisible(!visible)}
      >
        {visible ? <EyeOff /> : <Eye />}
      </button>
    </div>
  )
}

export function NewPasswordFields() {
  return (
    <>
      <PasswordField label={`Nueva contraseña (mínimo ${minLength} caracteres)`} />
      <PasswordField label="Confirmar contraseña" confirm />
    </>
  )
}

const labels = {
  login: 'Iniciar sesión',
  signup: 'Crear cuenta',
  forgot: 'Enviar enlace de recuperación',
}
type Mode = keyof typeof labels

export function Auth() {
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  function changeMode(next: Mode) {
    setMode(next)
    setError('')
    setNotice('')
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!db || busy) return
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email')).trim()
    const password = String(form.get('password') ?? '')
    if (mode === 'signup') {
      const problem = passwordError(password, form.get('confirmPassword'))
      if (problem) return setError(problem)
    }
    setBusy(true)
    setError('')
    try {
      if (mode === 'forgot') {
        const { error } = await db.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin + '/reset-password',
        })
        if (error) return setError(authError(error))
        setNotice(
          'Si hay una cuenta con ese correo, recibirás un enlace para crear una nueva contraseña.',
        )
      } else if (mode === 'signup') {
        const { data, error } = await db.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        })
        if (error) return setError(authError(error))
        if (!data.session && data.user?.identities?.length === 0) return setError(existingAccount)
        if (!data.session)
          setNotice('Revisa tu correo para confirmar tu cuenta antes de iniciar sesión.')
      } else {
        const { error } = await db.auth.signInWithPassword({ email, password })
        if (error) setError(authError(error))
      }
    } catch {
      setError(connectionError)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthCard>
      {mode === 'forgot' ? (
        <h2>Olvidé mi contraseña</h2>
      ) : (
        <div className="authModes" role="group" aria-label="Acceso">
          {(['login', 'signup'] as const).map((value) => (
            <button
              key={value}
              type="button"
              disabled={busy}
              aria-pressed={mode === value}
              onClick={() => changeMode(value)}
            >
              {labels[value]}
            </button>
          ))}
        </div>
      )}
      {notice ? (
        <p role="status">{notice}</p>
      ) : (
        <form key={mode} onSubmit={submit} method="post">
          <label>
            Correo electrónico
            <input
              type="email"
              name="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          {mode === 'login' && <PasswordField label="Contraseña" current />}
          {mode === 'signup' && <NewPasswordFields />}
          {error && (
            <div className="danger" role="alert">
              {error}
            </div>
          )}
          <button type="submit" className="primary" disabled={busy}>
            {busy ? 'Un momento…' : labels[mode]}
          </button>
        </form>
      )}
      {mode === 'login' && <small>Si antes entrabas con un enlace, crea tu contraseña aquí.</small>}
      {(mode !== 'signup' || notice) && (
        <button
          type="button"
          className="action"
          disabled={busy}
          onClick={() => changeMode(mode === 'login' ? 'forgot' : 'login')}
        >
          {mode === 'login' ? 'Olvidé mi contraseña' : 'Volver a iniciar sesión'}
        </button>
      )}
    </AuthCard>
  )
}
