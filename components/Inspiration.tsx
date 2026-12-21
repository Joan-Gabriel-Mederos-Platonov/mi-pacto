import { useState } from 'react'
import { Bookmark, NotebookPen, Sparkles } from 'lucide-react'
import { date, type Day } from '@/lib/domain'
import { usePact, Modal } from './ui'
const advice = [
  ['Pon el primer paso a la vista. Deja preparado hoy lo que necesitas para empezar mañana.'],
  ['Todo tiene su tiempo, y todo lo que se quiere debajo del cielo tiene su hora.', 'Eclesiastés 3, 1'],
  ['En los días difíciles, haz la versión más pequeña de tu hábito. Mañana podrás dar otro paso.'],
  ['Mejores son dos que uno, porque tienen mejor paga de su trabajo.', 'Eclesiastés 4, 9'],
  ['Antes de empezar, recuerda qué quieres cuidar con este hábito.'],
  ['El corazón del hombre piensa su camino, mas el Señor endereza sus pasos.', 'Proverbios 16, 9'],
  ['Una pausa también cuenta. Respira, relaja los hombros y vuelve a tu ritmo.'],
  ['Todo lo puedo en Cristo que me fortalece.', 'Filipenses 4, 13'],
  ['Mira lo que ya has recorrido. Elige un pequeño avance que quieras repetir hoy.'],
  ['No nos cansemos, pues, de hacer bien.', 'Gálatas 6, 9'],
  ['Une tu nuevo hábito a algo que ya haces cada día.'],
  ['Lámpara es a mis pies tu palabra, y lumbrera a mi camino.', 'Salmos 119, 105'],
  ['La constancia se construye cada vez que decides volver a empezar.'],
  ['Sobre toda cosa guardada, guarda tu corazón.', 'Proverbios 4, 23'],
]
export const tip = (day: Day) => advice[(+date(day) / 86400000) % advice.length]
export function DailyCard({ day, onClose }: { day?: Day; onClose?: () => void }) {
  const { today, d, save } = usePact()
  const id = day || today,
    [text, source] = tip(id)
  const row = d.reflections.find((r) => r.id === id) ?? { id, note: '', favorite: false }
  const [editing, edit] = useState(false),
    [note, set] = useState(row.note)
  return (
    <section className={'inspiration ' + (day ? 'savedTip' : 'panel')}>
      <div className="line">
        <h2>
          <Sparkles size={20} />
          {day ? 'Consejo guardado' : 'Consejo del día'}
        </h2>
        <button
          className="round"
          aria-label="Guardar consejo"
          aria-pressed={row.favorite}
          onClick={() => save({ table: 'reflections', row: { ...row, favorite: !row.favorite } })}
        >
          <Bookmark fill={row.favorite ? 'currentColor' : 'none'} />
        </button>
      </div>
      <blockquote>“{text}”</blockquote>
      <small>{source || 'Mejora personal'}</small>
      {editing ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (await save({ table: 'reflections', row: { ...row, note } })) {
              edit(false)
              onClose?.()
            }
          }}
        >
          <input
            aria-label="Nota"
            placeholder="Una idea para hoy"
            value={note}
            maxLength={160}
            onChange={(e) => set(e.target.value)}
          />
          <button className="primary">Guardar nota</button>
        </form>
      ) : (
        <button className="action" onClick={() => edit(true)}>
          <NotebookPen />
          {row.note || 'Añadir nota'}
        </button>
      )}
    </section>
  )
}
export function Favorites() {
  const { d } = usePact()
  const [selected, set] = useState('')
  const list = d.reflections.filter((r) => r.favorite || r.note)
  return (
    <section className="panel pad">
      <h2>Consejos y notas</h2>
      {!list.length && <p>Guarda el consejo del día o escribe una nota para volver a leerla aquí.</p>}
      {list.map((r) => (
        <button key={r.id} className="entry line" onClick={() => set(r.id)}>
          <Bookmark fill={r.favorite ? 'currentColor' : 'none'} />
          <span>
            {tip(r.id)[0]}
            <small>{r.note}</small>
          </span>
        </button>
      ))}
      {selected && (
        <Modal title="Mi colección" close={() => set('')}>
          <DailyCard day={selected} onClose={() => set('')} />
        </Modal>
      )}
    </section>
  )
}
