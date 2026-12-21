'use client'
import { useEffect, useState } from 'react'
import { Award, ChevronRight, Flame, Lock, Mountain } from 'lucide-react'
import { empty, fmt, monday, stats, weekAt } from '@/lib/domain'
import { badges, streak } from '@/lib/awards'
import { db, localKey } from '@/lib/repository'
import { usePact, Toggle, Delete, range, Modal } from './ui'
import { HabitTable } from './Habits'
import { Reminders } from './Reminders'
import { Favorites } from './Inspiration'
function Summary() {
  const { today, d } = usePact()
  const run = streak(today, [...d.weeks, weekAt(d, monday(today), today)])
  return (
    <section className="panel pad summary">
      <div>
        <Flame />
        <b>{run}</b>
        <small>Días de racha</small>
      </div>
      <div>
        <Mountain />
        <b>{d.weeks.length}</b>
        <small>Semanas cerradas</small>
      </div>
      <div>
        <Award />
        <b>{d.awards.length}</b>
        <small>Logros</small>
      </div>
    </section>
  )
}
export function Profile() {
  const { d, save, notify } = usePact()
  const p = d.profile
  const [name, rename] = useState(p.name),
    [purpose, write] = useState(p.purpose),
    [zone, move] = useState(p.zone)
  useEffect(() => {
    if (location.hash === '#avisos') document.getElementById('avisos')?.scrollIntoView()
  }, [])
  return (
    <>
      <div className="pageTitle">
        <h1>Perfil</h1>
      </div>
      <div className="dashboard profile">
        <aside>
          <Summary />
          <section className="panel pad">
            <h2>Mi propósito</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                if (await save({ table: 'profile', row: { ...p, name: name.trim(), purpose, zone } }))
                  notify('Perfil guardado')
              }}
            >
              <label>
                Nombre
                <input maxLength={60} value={name} onChange={(e) => rename(e.target.value)} />
              </label>
              <label>
                ¿Por qué cambio mi físico y mi mente?
                <textarea
                  maxLength={280}
                  rows={3}
                  value={purpose}
                  onChange={(e) => write(e.target.value)}
                  placeholder="Escribe la frase que quieres recordar…"
                />
              </label>
              <label>
                Zona horaria
                <select value={zone} onChange={(e) => move(e.target.value)}>
                  {Array.from(new Set([p.zone, 'UTC', ...Intl.supportedValuesOf('timeZone')])).map(
                    (tz) => (
                      <option key={tz}>{tz}</option>
                    ),
                  )}
                </select>
              </label>
              <button className="primary">Guardar perfil</button>
            </form>
          </section>
          <section className="panel pad">
            <h2>Preferencias</h2>
            <Toggle
              label="Sistema de puntos"
              value={p.points}
              change={(points) => save({ table: 'profile', row: { ...p, points } })}
            />
            <small>
              {p.points
                ? 'Edita cada hábito para asignar sus puntos semanales. Consulta el acumulado por ciclo en Metas.'
                : 'Todos los hábitos valen lo mismo. Los pesos configurados se conservan.'}
            </small>
            <Toggle
              label={p.dark ? 'Noche y estrellas' : 'Algodón · activar tema oscuro'}
              value={p.dark}
              change={(dark) => save({ table: 'profile', row: { ...p, dark } })}
            />
          </section>
          <section className="panel pad">
            <h2>Cuenta</h2>
            {db ? (
              <button className="action" onClick={() => db?.auth.signOut()}>
                Cerrar sesión
              </button>
            ) : (
              <>
                <p>
                  Modo local. Los datos se guardan en este navegador.
                  {process.env.NEXT_PUBLIC_SAMPLE
                    ? ' Esta vista previa incluye ejemplos editables.'
                    : ''}
                </p>
                <Delete
                  label="Borrar datos locales y empezar de cero"
                  onClick={() => {
                    localStorage.setItem(localKey, JSON.stringify(empty()))
                    localStorage.removeItem('break-local')
                    location.assign('/')
                  }}
                />
              </>
            )}
          </section>
        </aside>
        <aside>
          <Reminders />
          <Favorites />
        </aside>
      </div>
    </>
  )
}
export function Awards() {
  const { d } = usePact()
  const [id, select] = useState('')
  const selected = d.weeks.find((w) => w.id === id)
  return (
    <>
      <div className="pageTitle">
        <h1>Logros</h1>
      </div>
      <div className="dashboard profile">
        <aside>
          <Summary />
          <section className="panel pad">
            <h2>Mis logros</h2>
            {[...d.awards]
              .sort((a, b) => b.day.localeCompare(a.day))
              .map((a) => (
                <div key={a.id} className="entry line">
                  <span className="tile sand">
                    <Award />
                  </span>
                  <div className="grow">
                    {a.name}
                    <small>{badges.find((b) => b[0] === a.id)?.[2] || 'Meta cumplida'}</small>
                  </div>
                  <small>{fmt(a.day, { day: 'numeric', month: 'short', year: 'numeric' })}</small>
                </div>
              ))}
            {badges
              .filter(([key]) => !d.awards.some((a) => a.id === key))
              .map(([key, title, desc]) => (
                <div className="entry line muted" key={key}>
                  <Lock />
                  <div className="grow">
                    {title}
                    <small>{desc}</small>
                  </div>
                </div>
              ))}
          </section>
        </aside>
        <aside>
          <section className="panel pad">
            <h2>Semanas cerradas</h2>
            {!d.weeks.length && <p>El lunes verás el resumen de la semana anterior.</p>}
            {[...d.weeks].reverse().map((w) => {
              const s = stats(w, d.profile.points)
              return (
                <button className="line entry" key={w.id} onClick={() => select(w.id)}>
                  <div>
                    {range(w.id)}
                    <small>
                      {s.earned} / {s.expected} {d.profile.points ? 'puntos' : 'objetivos'}
                    </small>
                  </div>
                  <ChevronRight />
                </button>
              )
            })}
          </section>
          <Favorites />
        </aside>
      </div>
      {selected && (
        <Modal title={range(selected.id)} close={() => select('')}>
          <HabitTable w={selected} editable={false} />
        </Modal>
      )}
    </>
  )
}
