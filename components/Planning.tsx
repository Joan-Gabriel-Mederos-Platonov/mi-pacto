'use client'
import { useState } from 'react'
import { Check, ChevronRight, Plus, Star, Target } from 'lucide-react'
import {
  add,
  date,
  days,
  fmt,
  monday,
  result,
  weekAt,
  deadline,
  goalStatus,
  cycleScore,
  type Goal,
  type Cycle,
} from '@/lib/domain'
import { usePact, Arrows, range, Modal, Icon, Toggle, Delete, Empty } from './ui'
const full = { day: 'numeric', month: 'short', year: 'numeric' } as const
const states = ['Cumplido', 'Mínimo', 'Pendiente']
export function Calendar() {
  const { today, d } = usePact()
  const [selected, set] = useState(today)
  const first = selected.slice(0, 8) + '01'
  const shift = (n: number) => {
    const a = date(first)
    a.setUTCMonth(a.getUTCMonth() + n)
    set(a.toISOString().slice(0, 10))
  }
  const w = weekAt(d, monday(selected), today)
  const goals = d.goals.filter((g) => monday(deadline(g)) === w.id)
  return (
    <>
      <div className="pageTitle">
        <h1>Calendario</h1>
        <button className="secondary" onClick={() => set(today)}>
          Hoy
        </button>
      </div>
      <div className="dashboard">
        <section className="panel pad">
          <div className="line">
            <h2 className="month">{fmt(first, { month: 'long', year: 'numeric' })}</h2>
            <Arrows move={shift} />
          </div>
          <div className="calendar">
            {'LMXJVSD'.split('').map((l) => (
              <b key={l}>{l}</b>
            ))}
            {days(monday(first), 42).map((day) => {
              const week = weekAt(d, monday(day), today)
              const labels = week.habits
                .filter(
                  (h) =>
                    day === add(week.id, 6) ||
                    week.marks.some((m) => m.day === day && m.habit_id === h.id),
                )
                .map((h) => result(h, week).status)
              return (
                <button
                  key={day}
                  aria-label={fmt(day, full)}
                  aria-pressed={day === selected}
                  onClick={() => set(day)}
                  className={
                    (day === today ? 'current ' : '') +
                    (day.slice(0, 7) !== first.slice(0, 7) ? 'outside' : '')
                  }
                >
                  {+day.slice(-2)}
                  <span className="dots">
                    {states.map((s) => labels.includes(s) && <i key={s} className={s} />)}
                    {d.goals.some((g) => deadline(g) === day) && <Star size={11} />}
                  </span>
                </button>
              )
            })}
          </div>
          <div className="legend">
            {states.map((s) => (
              <span key={s}>
                <i className={s} />
                {s}
              </span>
            ))}
            <span>
              <Star />
              Meta
            </span>
          </div>
          <small>
            Los registros muestran el estado semanal de cada hábito. El domingo reúne todos los
            resultados.
          </small>
        </section>
        <section className="panel pad">
          <h2>{range(w.id)}</h2>
          <p className="muted">
            {w.id > today ? 'Previsión' : w.id === monday(today) ? 'Semana en curso' : 'Semana cerrada'}
          </p>
          {w.habits.map((h) => {
            const r = result(h, w)
            return (
              <div className="line entry" key={h.id}>
                <Icon h={h} />
                <div className="grow">
                  {h.name}
                  <small>
                    {r.n}/{h.target} días{' '}
                    {r.dates.includes(selected) ? '· Marcado el ' + fmt(selected) : ''}
                  </small>
                </div>
                <span className={'tag ' + r.status}>{r.status}</span>
              </div>
            )
          })}
          {goals.map((g) => (
            <div className="line entry" key={g.id}>
              <Star />
              {g.name}
              <small>
                {fmt(deadline(g))} · {goalStatus(g, today)}
              </small>
            </div>
          ))}
          {!w.habits.length && !goals.length && <p>No hay registros para esta semana.</p>}
        </section>
      </div>
    </>
  )
}
function GoalEditor({ original, close }: { original?: Goal; close: () => void }) {
  const { today, save, advance } = usePact()
  const [g, set] = useState<Goal>(
    original ?? {
      id: crypto.randomUUID(),
      name: '',
      due: today,
      revisions: [],
      progress: 0,
      award: false,
      completed: null,
    },
  )
  const [extra, revise] = useState('')
  async function submit(remove = false) {
    const row = {
      ...g,
      name: g.name.trim(),
      completed: g.progress === 100 ? g.completed || today : null,
      revisions: extra ? [...g.revisions, extra] : g.revisions,
    }
    if (await save({ table: 'goals', row, remove })) {
      close()
      if (!remove && row.progress > (original?.progress || 0)) advance()
    }
  }
  return (
    <Modal title={original ? 'Editar meta' : 'Nueva meta'} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <label>
          Meta
          <input
            required
            pattern=".*\S.*"
            maxLength={100}
            value={g.name}
            onChange={(e) => set({ ...g, name: e.target.value })}
          />
        </label>
        <label>
          Fecha objetivo
          <input
            type="date"
            required
            readOnly={!!g.revisions.length}
            value={g.due}
            onChange={(e) => set({ ...g, due: e.target.value })}
          />
        </label>
        {!!g.revisions.length && (
          <small>Prórrogas · {g.revisions.map((day) => fmt(day, full)).join(' → ')}</small>
        )}
        <label>
          Prórroga o revisión opcional
          <input
            type="date"
            min={deadline(g) ? add(deadline(g), 1) : undefined}
            value={extra}
            onChange={(e) => revise(e.target.value)}
          />
        </label>
        <label>
          Progreso · {g.progress}%
          <input
            type="range"
            min="0"
            max="100"
            value={g.progress}
            onChange={(e) => set({ ...g, progress: +e.target.value })}
          />
        </label>
        <Toggle
          label="Meta cumplida"
          value={g.progress === 100}
          change={(v) => set({ ...g, progress: v ? 100 : 0 })}
        />
        <Toggle
          label="Añadir a mis logros al cumplirla"
          value={g.award}
          change={(award) => set({ ...g, award })}
        />
        <button className="primary">{original ? 'Guardar cambios' : 'Crear meta'}</button>
        {original && <Delete onClick={() => submit(true)} />}
      </form>
    </Modal>
  )
}
function CycleEditor({ original, close }: { original?: Cycle; close: () => void }) {
  const { today, save } = usePact()
  const [row, set] = useState<Cycle>(
    original ?? {
      id: crypto.randomUUID(),
      name: '',
      start_at: monday(today),
      end_at: add(monday(today), 83),
    },
  )
  async function submit(remove = false) {
    if (await save({ table: 'cycles', row, remove })) close()
  }
  return (
    <Modal title={original ? 'Editar ciclo' : 'Nuevo ciclo'} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <label>
          Nombre del ciclo
          <input
            required
            pattern=".*\S.*"
            maxLength={80}
            value={row.name}
            onChange={(e) => set({ ...row, name: e.target.value })}
          />
        </label>
        <label>
          Inicio
          <input
            type="date"
            required
            value={row.start_at}
            onChange={(e) => set({ ...row, start_at: e.target.value })}
          />
        </label>
        <label>
          Fin
          <input
            type="date"
            required
            min={row.start_at}
            max={row.start_at ? add(row.start_at, 3660) : undefined}
            value={row.end_at}
            onChange={(e) => set({ ...row, end_at: e.target.value })}
          />
        </label>
        <button
          type="button"
          className="secondary"
          disabled={!row.start_at}
          onClick={() => set({ ...row, end_at: add(row.start_at, 83) })}
        >
          Usar 12 semanas
        </button>
        <small>
          Cuenta cada domingo incluido en el intervalo. Las semanas futuras usan los hábitos activos.
        </small>
        <button className="primary">Guardar ciclo</button>
        {original && <Delete onClick={() => submit(true)} />}
      </form>
    </Modal>
  )
}
export function Goals() {
  const { today, d } = usePact()
  const [goal, edit] = useState<Goal | null | undefined>()
  const [cycle, adjust] = useState<Cycle | null | undefined>()
  return (
    <>
      <div className="pageTitle">
        <h1>Metas</h1>
        <button className="primary" onClick={() => edit(null)}>
          <Plus /> Nueva meta
        </button>
      </div>
      <div className="dashboard">
        <section className="panel pad">
          <h2>Mis metas</h2>
          {!d.goals.length && (
            <Empty>
              <h3>Tu próxima cima</h3>
              <p>Crea una meta y ponle una fecha.</p>
            </Empty>
          )}
          {[...d.goals]
            .sort((a, b) => deadline(a).localeCompare(deadline(b)))
            .map((g) => (
              <button key={g.id} className="line entry" onClick={() => edit(g)}>
                <span className="tile sage">{g.progress === 100 ? <Check /> : <Target />}</span>
                <div className="grow">
                  {g.name}
                  <small>
                    {fmt(deadline(g), full)} · {goalStatus(g, today)}
                  </small>
                  <div className="bar">
                    <i style={{ width: g.progress + '%' }} />
                  </div>
                </div>
                {g.progress}%<ChevronRight />
              </button>
            ))}
        </section>
        <section className="panel pad">
          <div className="line">
            <h2>Ciclos</h2>
            <button className="round" aria-label="Nuevo ciclo" onClick={() => adjust(null)}>
              <Plus />
            </button>
          </div>
          {!d.cycles.length && (
            <p>
              Elige un periodo para seguir tus {d.profile.points ? 'puntos' : 'objetivos semanales'}.
            </p>
          )}
          {d.cycles.map((c) => {
            const s = cycleScore(d, c, today)
            return (
              <button key={c.id} className="line entry" onClick={() => adjust(c)}>
                <div className="grow">
                  {c.name}
                  <small>
                    {fmt(c.start_at, full)} – {fmt(c.end_at, full)}
                  </small>
                  <small>{s.count} semanas</small>
                  <strong>
                    {s.earned} / {s.expected} {d.profile.points ? 'pts' : 'objetivos'}
                  </strong>
                </div>
                <ChevronRight />
              </button>
            )
          })}
          <button className="secondary" onClick={() => adjust(null)}>
            Crear ciclo
          </button>
        </section>
      </div>
      {goal !== undefined && <GoalEditor original={goal ?? undefined} close={() => edit(undefined)} />}
      {cycle !== undefined && (
        <CycleEditor original={cycle ?? undefined} close={() => adjust(undefined)} />
      )}
    </>
  )
}
