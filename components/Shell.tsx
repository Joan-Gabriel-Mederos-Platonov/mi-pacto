'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Bell, CalendarDays, CalendarRange, Moon, Sun, Target, Trophy, User } from 'lucide-react'
import { type Data, type Change, apply, clock } from '@/lib/domain'
import { db, read, write, persistAwards } from '@/lib/repository'
import { Alarm } from './Reminders'
import { tip } from './Inspiration'
import { unlock } from '@/lib/awards'
import { Context } from './ui'
import { usePathname } from 'next/navigation'

const links = [
  ['semana', 'Mi semana', CalendarRange],
  ['calendario', 'Calendario', CalendarDays],
  ['metas', 'Metas', Target],
  ['logros', 'Logros', Trophy],
] as const
function Auth() {
  const [email, set] = useState(''),
    [msg, say] = useState('')
  return (
    <main className="auth panel pad">
      <img src="/teide.svg" width="72" alt="" />
      <h1>Mi Pacto</h1>
      <p>Recibe un enlace para crear tu cuenta o entrar sin contraseña.</p>
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          say('Enviando…')
          const { error } = await db!.auth.signInWithOtp({
            email,
            options: { emailRedirectTo: location.origin },
          })
          say(
            error
              ? 'No se pudo enviar el enlace. Comprueba tu correo e inténtalo de nuevo.'
              : 'Revisa tu correo para entrar en Mi Pacto.',
          )
        }}
      >
        <label>
          Correo electrónico
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <button className="primary">Enviar enlace de acceso</button>
        <div role="status">{msg}</div>
      </form>
    </main>
  )
}
export default function Shell({ children }: { children: React.ReactNode }) {
  const section = usePathname().slice(1) || 'semana'
  const [d, setData] = useState<Data>(),
    [uid, identify] = useState<string>(),
    [error, fail] = useState(false)
  const [msg, say] = useState(''),
    [now, tick] = useState(() => new Date())
  const owner = useRef<string | undefined>(undefined),
    revision = useRef(0),
    lock = useRef(false),
    timer = useRef<number>(0)
  function notify(message: string) {
    clearTimeout(timer.current)
    say(message)
    timer.current = window.setTimeout(() => say(''), 3700)
  }
  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production')
      navigator.serviceWorker
        .register('/sw.js')
        .catch(() => notify('No se pudo activar el modo sin conexión.'))
    if (!db) {
      identify('local')
      return
    }
    const { data } = db.auth.onAuthStateChange((_, s) => {
      const id = s?.user.id ?? ''
      if (owner.current !== id) {
        owner.current = id
        revision.current++
        setData(undefined)
        identify(id)
      }
    })
    return () => data.subscription.unsubscribe()
  }, [])
  useEffect(() => {
    if (!uid) return
    let valid = true
    const load = () => {
      tick(new Date())
      const version = revision.current
      if (!lock.current)
        read(uid)
          .then((v) => {
            if (valid && !lock.current && version === revision.current) setData(v)
          })
          .catch(() => {
            if (valid) fail(true)
          })
    }
    load()
    const t = setInterval(() => tick(new Date()), 15000)
    window.addEventListener('focus', load)
    return () => {
      valid = false
      clearInterval(t)
      window.removeEventListener('focus', load)
    }
  }, [uid])
  const today = d ? clock(d.profile.zone, now).today : ''
  const previous = useRef('')
  useEffect(() => {
    let valid = true
    const version = revision.current
    if (today && previous.current && previous.current !== today)
      read(uid)
        .then((v) => {
          if (valid && version === revision.current) setData(v)
        })
        .catch(() => fail(true))
    previous.current = today
    return () => {
      valid = false
    }
  }, [today, uid])
  if (uid === '') return <Auth />
  if (!d || !uid)
    return (
      <main className="auth">
        <img src="/teide.svg" width={60} alt="" />
        <h1>Mi Pacto</h1>
        {error ? (
          <>
            <p>No se pudo abrir tu pacto. Revisa la conexión y la configuración.</p>
            <button className="secondary" onClick={() => location.reload()}>
              Reintentar
            </button>
          </>
        ) : (
          <p>Cargando…</p>
        )}
      </main>
    )
  const p = d.profile
  async function save(change: Change) {
    if (lock.current) {
      notify('Guardando el cambio anterior. Vuelve a intentarlo.')
      return false
    }
    lock.current = true
    const version = ++revision.current
    try {
      const next = unlock(apply(d!, change))
      await write(uid!, change, next)
      if (version !== revision.current) return false
      setData(next)
      persistAwards(d!, next, uid!).catch(() => notify('Se reintentará guardar el logro al volver.'))
      return true
    } catch {
      notify('No se pudo guardar. Comprueba la conexión e inténtalo de nuevo.')
      return false
    } finally {
      lock.current = false
    }
  }
  return (
    <Context.Provider
      value={{
        d,
        today,
        save,
        notify,
        account: uid,
        advance: () => {
          const key = 'inspiration-' + uid
          if (localStorage.getItem(key) !== today) {
            localStorage.setItem(key, today)
            window.setTimeout(() => notify('Consejo del día · ' + tip(today)[0]), 700)
          }
        },
      }}
    >
      <div className={'app' + (p.dark ? ' dark' : '')}>
        <header>
          <div className="wrap headerInside">
            <Link className="brand" href="/">
              <img src="/teide.svg" width={48} height={48} alt="" />
              Mi Pacto
            </Link>
            <nav>
              {links.map(([slug, name, Icon]) => (
                <Link
                  key={slug}
                  href={slug === 'semana' ? '/' : '/' + slug}
                  aria-current={section === slug ? 'page' : undefined}
                >
                  <Icon />
                  {name}
                </Link>
              ))}
            </nav>
            <div className="tools">
              <button
                className="round"
                aria-label={p.dark ? 'Algodón' : 'Noche y estrellas'}
                title={p.dark ? 'Algodón' : 'Noche y estrellas'}
                onClick={() => save({ table: 'profile', row: { ...p, dark: !p.dark } })}
              >
                {p.dark ? <Sun /> : <Moon />}
              </button>
              <Link href="/perfil#avisos" className="round" aria-label="Avisos">
                <Bell />
              </Link>
              <Link href="/perfil" className="avatar" aria-label="Perfil">
                {p.name ? (
                  p.name
                    .split(' ')
                    .map((x) => x[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase()
                ) : (
                  <User />
                )}
              </Link>
            </div>
          </div>
        </header>
        <main className="wrap">{children}</main>
        <Alarm />
        {msg && (
          <div className="toast" role="status">
            {msg}
          </div>
        )}
      </div>
    </Context.Provider>
  )
}
