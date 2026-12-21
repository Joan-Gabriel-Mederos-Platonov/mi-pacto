import { useEffect, useState } from 'react'
import { Bell, Gamepad2, X } from 'lucide-react'
import { clock, add, monday, result, weekAt } from '@/lib/domain'
import { usePact, Toggle } from './ui'

type InstallPrompt = Event & { prompt: () => Promise<void> }
export function Reminders() {
  const { d, save, notify, account } = usePact()
  const [settings, set] = useState(d.profile.alerts),
    [prompt, install] = useState<InstallPrompt>()
  const [running, run] = useState('')
  const key = 'break-' + account
  useEffect(() => {
    const event = (e: Event) => {
      e.preventDefault()
      install(e as InstallPrompt)
    }
    window.addEventListener('beforeinstallprompt', event)
    function check() {
      const until = Number(localStorage.getItem(key))
      run(until > Date.now() ? clock(d.profile.zone, new Date(until)).time : '')
    }
    check()
    const interval = setInterval(check, 5000)
    return () => {
      clearInterval(interval)
      window.removeEventListener('beforeinstallprompt', event)
    }
  }, [key, d.profile.zone])
  function start() {
    if (running) {
      localStorage.removeItem(key)
      run('')
      return
    }
    const until = Date.now() + settings.breakMinutes * 60000
    localStorage.setItem(key, String(until))
    run(clock(d.profile.zone, new Date(until)).time)
  }
  async function permissions(value: boolean) {
    if (
      value &&
      (!('Notification' in window) ||
        !('serviceWorker' in navigator) ||
        (await Notification.requestPermission()) !== 'granted')
    ) {
      notify('El dispositivo no permite notificaciones. Seguirás viendo avisos en la app.')
      return
    }
    set({ ...settings, desktop: value })
  }
  return (
    <>
      <section id="avisos" className="panel pad">
        <h2>Avisos</h2>
        <p>Horas de {d.profile.zone}. Deja la hora vacía para desactivar un aviso.</p>
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (await save({ table: 'profile', row: { ...d.profile, alerts: settings } }))
              notify('Avisos guardados')
          }}
        >
          {(['daily', 'sunday'] as const).map((field) => (
            <label key={field}>
              {field === 'daily' ? 'Esenciales sin marcar' : 'Cierre del domingo'}
              <span className="line">
                <input
                  type="time"
                  value={settings[field]}
                  onChange={(e) => set({ ...settings, [field]: e.target.value })}
                />
                <button
                  type="button"
                  className="round"
                  aria-label={'Borrar hora ' + field}
                  onClick={() => set({ ...settings, [field]: '' })}
                >
                  <X />
                </button>
              </span>
            </label>
          ))}
          <label>
            Pausa para jugar con amigos
            <select
              value={settings.breakMinutes}
              onChange={(e) => set({ ...settings, breakMinutes: +e.target.value })}
            >
              <option value={0}>Desactivada</option>
              {[1, 15, 30, 45, 60, 90, 120].map((n) => (
                <option key={n} value={n}>
                  {n} min
                </option>
              ))}
            </select>
          </label>
          {(settings.breakMinutes > 0 || running) && (
            <button type="button" className="secondary" onClick={start}>
              <Gamepad2 />
              {running ? 'Cancelar pausa de las ' + running : 'Iniciar sesión de juego'}
            </button>
          )}
          <Toggle label="Notificaciones del dispositivo" value={settings.desktop} change={permissions} />
          <small>
            Los avisos se comprueban con la app abierta y al volver. El navegador puede suspenderlos en
            segundo plano.
          </small>
          <button className="primary">Guardar avisos</button>
        </form>
      </section>
      <section className="panel pad">
        <h2>Instalar Mi Pacto</h2>
        {prompt ? (
          <button
            className="secondary mt-4"
            onClick={() => {
              prompt.prompt()
              install(undefined)
            }}
          >
            Instalar
          </button>
        ) : (
          <p>
            En Safari, usa Compartir y «Añadir a pantalla de inicio». En Chrome, abre el menú y elige
            «Instalar aplicación» si está disponible.
          </p>
        )}
      </section>
    </>
  )
}

export function Alarm() {
  const { d, account } = usePact()
  const [message, show] = useState('')
  useEffect(() => {
    const { alerts: a, zone } = d.profile
    function check() {
      const { today, time } = clock(zone)
      const id = monday(today),
        w = weekAt(d, id, today)
      const pending = w.habits.filter(
        (h) => h.essential && !result(h, w).dates.includes(today) && result(h, w).n < h.target,
      )
      const key = 'break-' + account
      const until = Number(localStorage.getItem(key))
      const messages: string[] = []
      if (until && Date.now() >= until) {
        localStorage.removeItem(key)
        messages.push('Pausa de juego. Levántate, bebe agua y descansa la vista.')
      }
      for (const kind of ['daily', 'sunday'] as const) {
        const stamp = 'pacto-alert-' + account + kind
        if (!a[kind] || time < a[kind] || localStorage.getItem(stamp) === today) continue
        if (kind === 'daily' && pending.length)
          messages.push('Te falta marcar lo esencial. Revisa tus hábitos de hoy.')
        else if (kind === 'sunday' && today === add(id, 6))
          messages.push('La semana se cierra a medianoche. Revisa tus registros.')
        else continue
        localStorage.setItem(stamp, today)
      }
      if (!messages.length) return
      const body = messages.join(' ')
      show(body)
      if (
        a.desktop &&
        'Notification' in window &&
        Notification.permission === 'granted' &&
        'serviceWorker' in navigator
      )
        navigator.serviceWorker.ready
          .then((sw) => sw.showNotification('Mi Pacto', { body, icon: '/pacto-192.png' }))
          .catch(() => {})
    }
    check()
    window.addEventListener('focus', check)
    const timer = setInterval(check, 10000)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', check)
    }
  }, [d, account])
  return message ? (
    <div role="alert" className="toast line">
      <Bell />
      {message}
      <button className="round" aria-label="Descartar aviso" onClick={() => show('')}>
        <X />
      </button>
    </div>
  ) : null
}
