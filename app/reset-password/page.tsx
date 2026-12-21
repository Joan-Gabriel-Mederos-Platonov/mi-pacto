'use client'

import { useEffect, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AuthCard, NewPasswordFields } from '@/components/Auth'
import { authError, connectionError, invalidLink, passwordError } from '@/lib/auth'
import { db } from '@/lib/repository'

// El cliente usa el flujo implícito y limpia el fragmento antes de que React se monte.
// Comprobamos que la sesión procede de este enlace, incluso si ya había otra abierta.
async function readRecoveryUser() {
  if (typeof window === 'undefined' || !db) return null
  const params = new URLSearchParams(window.location.hash.slice(1))
  if (params.get('type') !== 'recovery' || !params.get('access_token')) return null
  const {
    data: { session },
  } = await db.auth.getSession()
  return session && session.access_token === params.get('access_token') ? session.user.id : null
}
const recoveryUser = readRecoveryUser().catch(() => null)

export default function ResetPassword() {
  const router = useRouter()
  const [user, setUser] = useState<string | null>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  useEffect(() => {
    recoveryUser.then(setUser)
  }, [])
  useEffect(() => {
    if (!saved) return
    const timer = window.setTimeout(() => router.replace('/'), 1600)
    return () => clearTimeout(timer)
  }, [saved, router])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!db || !user || busy) return
    const form = new FormData(event.currentTarget)
    const password = String(form.get('password'))
    const problem = passwordError(password, form.get('confirmPassword'))
    if (problem) return setError(problem)
    setError('')
    setBusy(true)
    try {
      const {
        data: { session },
      } = await db.auth.getSession()
      if (session?.user.id !== user) return setUser(null)
      const { error } = await db.auth.updateUser({ password })
      if (error) return setError(authError(error))
      setSaved(true)
    } catch {
      setError(connectionError)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthCard>
      <h2>Restablecer contraseña</h2>
      {user === undefined ? (
        <p role="status">Comprobando el enlace…</p>
      ) : !user ? (
        <>
          <p role="alert">{invalidLink}</p>
          <Link className="action" href="/">
            Volver al inicio
          </Link>
        </>
      ) : saved ? (
        <p role="status">Contraseña actualizada. Entrando en Mi Pacto…</p>
      ) : (
        <form method="post" onSubmit={submit}>
          <NewPasswordFields />
          {error && (
            <div role="alert" className="danger">
              {error}
            </div>
          )}
          <button className="primary" type="submit" disabled={busy}>
            {busy ? 'Guardando…' : 'Guardar contraseña'}
          </button>
        </form>
      )}
    </AuthCard>
  )
}
