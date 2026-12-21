import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react'
import {
  Activity,
  BookOpen,
  Brain,
  BriefcaseBusiness,
  Brush,
  Check,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Droplets,
  Dumbbell,
  Flame,
  Footprints,
  GraduationCap,
  Guitar,
  Heart,
  Languages,
  Leaf,
  Moon,
  NotebookPen,
  PersonStanding,
  Salad,
  Smile,
  Sun,
  Target,
  X,
} from 'lucide-react'
import { type Data, type Change, type Habit, type Day, fmt, add } from '@/lib/domain'

export const Context = createContext<{
  d: Data
  account: string
  today: Day
  save: (c: Change) => Promise<boolean>
  notify: (msg: string) => void
  advance: () => void
}>(null!)
export const usePact = () => useContext(Context)
export const icons = {
  Dumbbell,
  BookOpen,
  Droplets,
  Leaf,
  Footprints,
  Moon,
  NotebookPen,
  Heart,
  Sun,
  Salad,
  Activity,
  Brain,
  Coffee,
  Flame,
  GraduationCap,
  BriefcaseBusiness,
  Target,
  Guitar,
  Brush,
  Smile,
  Languages,
  PersonStanding,
}
export const colors = ['sage', 'sand', 'blue', 'lilac', 'coral', 'mint', 'pink']
export function Icon({ h }: { h: Pick<Habit, 'color' | 'icon'> }) {
  const Symbol = icons[h.icon as keyof typeof icons] || Leaf
  return (
    <span className={'tile ' + h.color}>
      <Symbol size={20} />
    </span>
  )
}
export function Arrows({
  move,
  prev = true,
  next = true,
}: {
  move: (dir: number) => void
  prev?: boolean
  next?: boolean
}) {
  return (
    <span className="arrows">
      <button type="button" aria-label="Anterior" disabled={!prev} onClick={() => move(-1)}>
        <ChevronLeft />
      </button>
      <button type="button" aria-label="Siguiente" disabled={!next} onClick={() => move(1)}>
        <ChevronRight />
      </button>
    </span>
  )
}
export function range(w: Day) {
  const end = add(w, 6)
  const start = fmt(
    w,
    w.slice(0, 7) === end.slice(0, 7)
      ? { day: 'numeric' }
      : {
          day: 'numeric',
          month: 'short',
          ...(w.slice(0, 4) !== end.slice(0, 4) ? { year: 'numeric' } : {}),
        },
  )
  return start + ' – ' + fmt(end, { day: 'numeric', month: 'long', year: 'numeric' })
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="sheet">
        <div className="line">
          <h2>{title}</h2>
          <button className="round" aria-label="Cerrar" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Toggle({
  label,
  value,
  change,
}: {
  label: string
  value: boolean
  change: (v: boolean) => void
}) {
  return (
    <button
      type="button"
      className="line toggle"
      role="switch"
      aria-checked={value}
      onClick={() => change(!value)}
    >
      {label}
      <span>{value && <Check size={14} />}</span>
    </button>
  )
}
export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="empty">
      <img alt="" width="58" height="58" src="/teide.svg" />
      {children}
    </div>
  )
}
export function Delete({ onClick, label = 'Eliminar' }: { onClick: () => void; label?: string }) {
  return (
    <button
      type="button"
      className="danger"
      onClick={() => {
        if (confirm('¿Seguro que quieres continuar? Esta acción no se puede deshacer.')) onClick()
      }}
    >
      {label}
    </button>
  )
}
