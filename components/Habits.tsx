'use client'
import { useState } from 'react'
import {
  Archive,
  ArchiveRestore,
  CalendarDays,
  Check,
  ChevronRight,
  Ellipsis,
  Flame,
  Plus,
  Star,
} from 'lucide-react'
import {
  add,
  days,
  fmt,
  monday,
  result,
  stats,
  weekAt,
  type Habit,
  type Week,
  type Day,
} from '@/lib/domain'
import { usePact, Arrows, range, Modal, Icon, icons, colors, Toggle, Delete, Empty } from './ui'
import { streak } from '@/lib/awards'
import { DailyCard } from './Inspiration'

function Editor({ original, close }: { original?: Habit; close: () => void }) {
  const { d, today, save } = usePact()
  const [h, set] = useState<Habit>(
    original ?? {
      id: crypto.randomUUID(),
      name: '',
      icon: 'Dumbbell',
      color: 'sage',
      started: monday(today),
      target: 3,
      minimum: 1,
      cap: null,
      essential: true,
      weight: 1,
      archived: false,
    },
  )
  async function submit(row: Habit, remove = false) {
    if (await save({ table: 'habits', row, remove })) close()
  }
  return (
    <Modal title={original ? 'Editar hábito' : 'Nuevo hábito'} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit({ ...h, name: h.name.trim() })
        }}
      >
        <label>
          Nombre del hábito
          <input
            autoFocus
            required
            pattern=".*\S.*"
            maxLength={80}
            placeholder="¿Qué quieres practicar?"
            value={h.name}
            onChange={(e) => set({ ...h, name: e.target.value })}
          />
        </label>
        <fieldset>
          <legend>Icono y color</legend>
          <div className="choices">
            {Object.keys(icons).map((icon) => (
              <button
                type="button"
                key={icon}
                aria-label={icon}
                aria-pressed={h.icon === icon}
                onClick={() => set({ ...h, icon })}
              >
                <Icon h={{ icon, color: h.color }} />
              </button>
            ))}
          </div>
          <div className="choices">
            {colors.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={color}
                aria-pressed={h.color === color}
                onClick={() => set({ ...h, color })}
                className={'swatch ' + color}
              />
            ))}
          </div>
        </fieldset>
        <div className="columns">
          <label>
            Días / sem.
            <select
              value={h.target}
              onChange={(e) => {
                const target = +e.target.value
                set({
                  ...h,
                  target,
                  minimum: Math.min(target, h.minimum),
                  cap: h.cap ? Math.max(target, h.cap) : null,
                })
              }}
            >
              {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>
            Mínimo
            <select value={h.minimum} onChange={(e) => set({ ...h, minimum: +e.target.value })}>
              {Array.from({ length: h.target }, (_, i) => (
                <option key={i}>{i + 1}</option>
              ))}
            </select>
          </label>
          <label>
            Tope
            <select value={h.cap ?? ''} onChange={(e) => set({ ...h, cap: +e.target.value || null })}>
              <option value="">Sin tope</option>
              {Array.from({ length: 8 - h.target }, (_, i) => (
                <option key={i}>{h.target + i}</option>
              ))}
            </select>
          </label>
        </div>
        <small>
          El mínimo reconoce un avance parcial. Si superas el tope, verás un aviso y conservarás el
          progreso.
        </small>
        {d.profile.points && (
          <label>
            Puntos por semana cumplida
            <input
              type="number"
              min={1}
              max={999}
              required
              value={h.weight || ''}
              onChange={(e) => set({ ...h, weight: +e.target.value })}
            />
          </label>
        )}
        <Toggle
          label="Hábito esencial"
          value={h.essential}
          change={(essential) => set({ ...h, essential })}
        />
        <button className="primary" type="submit">
          {original ? 'Guardar cambios' : 'Crear hábito'}
        </button>
        {original && (
          <div className="line">
            <button
              className="action"
              type="button"
              onClick={() => submit({ ...original, archived: !original.archived })}
            >
              {original.archived ? <ArchiveRestore /> : <Archive />}
              {original.archived ? 'Restaurar' : 'Archivar'}
            </button>
            <Delete onClick={() => submit(original, true)} />
          </div>
        )}
      </form>
    </Modal>
  )
}
export function HabitTable({ w, editable }: { w: Week; editable: boolean }) {
  const { d, today, save, notify, advance } = usePact()
  const [editor, setEditor] = useState<Habit | null | undefined>()
  const [archive, showArchive] = useState(false)
  const dates = days(w.id)
  const archived = d.habits.filter((h) => h.archived)
  async function toggle(h: Habit, day: Day, checked: boolean) {
    const row = { id: h.id + '_' + day, habit_id: h.id, day }
    if ((await save({ table: 'marks', row, remove: checked })) && !checked) {
      const n = result(h, w).n + 1
      if (h.cap && n > h.cap) notify('Tope superado. Conservas tus registros.')
      else if (n === h.target) notify('¡Objetivo semanal cumplido!')
      advance()
    }
  }
  return (
    <section className="panel tracker">
      <div className="line trackerTitle">
        <h2>
          Hábitos <span className="count">{w.habits.length}</span>
        </h2>
        {editable ? (
          <button className="primary" onClick={() => setEditor(null)}>
            <Plus /> Nuevo hábito
          </button>
        ) : (
          <span className="tag">{w.id > today ? 'Próxima semana' : 'Semana cerrada'}</span>
        )}
      </div>
      {w.habits.length ? (
        <div className="matrix">
          <div className="gridrow dayhead">
            <span>Hábito</span>
            {dates.map((day) => (
              <div key={day} className={day === today ? 'today' : ''}>
                <span>{fmt(day, { weekday: 'short' })}</span>
                <b>{+day.slice(-2)}</b>
              </div>
            ))}
            <span>Progreso</span>
          </div>
          {w.habits.map((h) => {
            const { dates: marked, n, excess, status } = result(h, w)
            return (
              <div key={h.id} className="gridrow habit">
                <button className="habitName" disabled={!editable} onClick={() => setEditor(h)}>
                  <Icon h={h} />
                  <span>
                    {h.name}
                    {d.profile.points && <small>{h.weight} pts</small>}
                    {excess && <small className="danger">Tope superado</small>}
                  </span>
                </button>
                {dates.map((day, i) => {
                  const checked = marked.includes(day)
                  return (
                    <button
                      key={day}
                      className={'mark ' + (day === today ? 'now ' : '') + (day > today ? 'future' : '')}
                      disabled={!editable || day > today}
                      aria-label={h.name + ', ' + fmt(day)}
                      aria-pressed={checked}
                      onClick={() => toggle(h, day, checked)}
                    >
                      <span className="m-day">{'LMXJVSD'[i]}</span>
                      <span className="box">{checked && <Check size={17} strokeWidth={2.8} />}</span>
                    </button>
                  )
                })}
                <div className="fraction" title={status}>
                  <b>{n}</b>/{h.target}
                  <div className="bar">
                    <i style={{ width: Math.min(100, (n / h.target) * 100) + '%' }} />
                  </div>
                </div>
                {editable && (
                  <button className="edit" aria-label={'Editar ' + h.name} onClick={() => setEditor(h)}>
                    <Ellipsis size={18} />
                  </button>
                )}
              </div>
            )
          })}
        </div>
      ) : (
        <Empty>
          <h3>{editable ? 'Empieza con un hábito' : 'Sin hábitos esta semana'}</h3>
          {editable && <p>Elige una acción pequeña y cuántos días quieres repetirla.</p>}
        </Empty>
      )}
      {editable && (
        <div className="line tablefoot">
          <button className="action" onClick={() => showArchive(true)}>
            <Archive /> Archivados ({archived.length})
          </button>
          <span>De lunes a domingo</span>
        </div>
      )}
      {archive && (
        <Modal title="Hábitos archivados" close={() => showArchive(false)}>
          {archived.length ? (
            archived.map((h) => (
              <button
                key={h.id}
                className="line entry"
                onClick={() => {
                  showArchive(false)
                  setEditor(h)
                }}
              >
                <Icon h={h} />
                {h.name}
                <ChevronRight />
              </button>
            ))
          ) : (
            <p>Aquí podrás recuperar los hábitos que archives.</p>
          )}
        </Modal>
      )}
      {editor !== undefined && (
        <Editor original={editor ?? undefined} close={() => setEditor(undefined)} />
      )}
    </section>
  )
}
function Progress({ w }: { w: Week }) {
  const { today, d } = usePact(),
    s = stats(w, d.profile.points)
  const isCurrent = w.id === monday(today)
  const completed = w.habits.filter((h) => result(h, w).status === 'Cumplido').length
  const n = streak(today, [...d.weeks, weekAt(d, monday(today), today)])
  return (
    <section className="panel progressCard">
      <h2>Progreso semanal</h2>
      <div className="progressBody">
        <div className="donut">
          <svg viewBox="0 0 120 120">
            <circle cx="60" cy="60" r="52" />
            <circle
              cx="60"
              cy="60"
              r="52"
              pathLength="100"
              opacity={s.percent ? 1 : 0}
              strokeDasharray={s.percent + ' 100'}
            />
          </svg>
          <b>{s.percent}%</b>
        </div>
        <div className="details">
          <div>
            <strong>
              {s.done} <em>/ {s.total}</em>
            </strong>
            <small>Registros</small>
          </div>
          <div>
            <strong>
              {completed} <em>/ {w.habits.length}</em>
            </strong>
            <small>Hábitos cumplidos</small>
          </div>
        </div>
      </div>
      {d.profile.points && (
        <div className="line stat">
          <Star />
          Puntos{' '}
          <b>
            {s.earned} / {s.expected}
          </b>
        </div>
      )}
      {isCurrent && (
        <div className="line stat">
          <Flame />
          Racha actual{' '}
          <b>
            {n} {n === 1 ? 'día' : 'días'}
          </b>
        </div>
      )}
    </section>
  )
}
export function Weekly() {
  const { d, today } = usePact(),
    now = monday(today)
  const [offset, set] = useState(0),
    start = add(now, offset * 7),
    w = weekAt(d, start, today)
  const editable = !offset && !d.weeks.some((item) => item.id === start)
  return (
    <>
      <section className="hero">
        <div>
          <h1>Mi semana</h1>
          <div className="dateNav">
            <span className="dateLabel">
              <CalendarDays />
              {range(start)}
            </span>
            <Arrows move={(n) => set(offset + n)} next={offset < 52} prev={start > d.profile.since} />
            {offset !== 0 && (
              <button className="todayButton" onClick={() => set(0)}>
                Hoy
              </button>
            )}
          </div>
        </div>
      </section>
      <div className="dashboard">
        <HabitTable w={w} editable={editable} />
        <aside>
          <Progress w={w} />
          <DailyCard />
          {d.profile.purpose && (
            <section className="panel purpose">
              <Star />
              {d.profile.purpose}
            </section>
          )}
        </aside>
      </div>
    </>
  )
}
