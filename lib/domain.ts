export type Day = string // ISO 8601, civil date
export type Settings = {
  name: string
  zone: string
  since: Day
  dark: boolean
  points: boolean
  purpose: string
  alerts: { daily: string; sunday: string; breakMinutes: number; desktop: boolean }
}
export type Habit = {
  id: string
  name: string
  icon: string
  color: string
  target: number
  minimum: number
  cap: number | null
  weight: number
  archived: boolean
  started: Day
  essential: boolean
}
export type Mark = { id: string; habit_id: string; day: Day }
export type Goal = {
  id: string
  name: string
  due: Day
  progress: number
  revisions: Day[]
  award: boolean
  completed: Day | null
}
export type Cycle = { id: string; name: string; start_at: Day; end_at: Day }
export type Reflection = { id: string; favorite: boolean; note: string }
export type Award = { id: string; name: string; day: Day }
export type Week = { id: Day; habits: Habit[]; marks: Mark[] }
export type Data = Omit<Week, 'id'> & {
  profile: Settings
  weeks: Week[]
  goals: Goal[]
  cycles: Cycle[]
  reflections: Reflection[]
  awards: Award[]
}
export type Collection = Exclude<keyof Data, 'weeks' | 'profile'>
export type Change =
  | { table: 'profile'; row: Settings }
  | { [K in Collection]: { table: K; row: Data[K][number]; remove?: boolean } }[Collection]

export const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
export function clock(tz: string, now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  )
  return { today: [parts.year, parts.month, parts.day].join('-'), time: parts.hour + ':' + parts.minute }
}
export const date = (day: Day) => new Date(day + 'T00:00:00Z')
export const add = (day: Day, n: number) =>
  new Date(+date(day) + 86400000 * n).toISOString().slice(0, 10)
export const monday = (day: Day) => add(day, -((date(day).getUTCDay() + 6) % 7))
export const fmt = (
  day: Day,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' },
) =>
  date(day)
    .toLocaleDateString('es-ES', { ...options, timeZone: 'UTC' })
    .replace('.', '')
export const days = (first: Day, n = 7) => Array.from({ length: n }, (_, i) => add(first, i))
export function empty(tz = zone(), today = clock(tz).today): Data {
  return {
    profile: {
      name: '',
      zone: tz,
      since: monday(today),
      dark: false,
      points: false,
      purpose: '',
      alerts: { daily: '', sunday: '', breakMinutes: 0, desktop: false },
    },
    habits: [],
    marks: [],
    weeks: [],
    cycles: [],
    goals: [],
    reflections: [],
    awards: [],
  }
}
export function snapshot(d: Data, id: Day): Week {
  const habits = d.habits.filter((h) => !h.archived && h.started <= id)
  const marks = d.marks.filter(
    (m) => m.day >= id && m.day <= add(id, 6) && habits.some((h) => h.id === m.habit_id),
  )
  return { id, habits, marks }
}
export function closeLocal(d: Data, today: Day) {
  const weeks = [...d.weeks]
  for (
    let w = weeks.length ? add(weeks.at(-1)!.id, 7) : d.profile.since;
    w < monday(today);
    w = add(w, 7)
  )
    weeks.push(snapshot(d, w))
  return { ...d, weeks }
}
export function weekAt(d: Data, id: Day, today: Day): Week {
  return (
    d.weeks.find((w) => w.id === id) ??
    (id < monday(today) ? { id, habits: [], marks: [] } : snapshot(d, id))
  )
}
export function result(h: Habit, w: Week) {
  const dates = w.marks.filter((m) => m.habit_id === h.id).map((m) => m.day)
  const n = dates.length
  return {
    dates,
    n,
    excess: h.cap !== null && n > h.cap,
    status: n >= h.target ? 'Cumplido' : n >= h.minimum ? 'Mínimo' : 'Pendiente',
  }
}
export function stats(w: Week, points: boolean) {
  let earned = 0,
    expected = 0,
    done = 0,
    total = 0
  for (const h of w.habits) {
    const { n, status } = result(h, w),
      weight = points ? h.weight : 1
    expected += weight
    if (status === 'Cumplido') earned += weight
    done += Math.min(n, h.target)
    total += h.target
  }
  return { earned, expected, done, total, percent: total ? Math.round((done / total) * 100) : 0 }
}
// Each Sunday in the inclusive window is one settlement.
export function cycleScore(d: Data, c: Cycle, today: Day) {
  let earned = 0,
    expected = 0,
    count = 0
  for (let w = monday(c.start_at); add(w, 6) <= c.end_at; w = add(w, 7)) {
    const s = stats(weekAt(d, w, today), d.profile.points)
    earned += s.earned
    expected += s.expected
    count++
  }
  return { earned, expected, count }
}
export const deadline = (g: Goal) => g.revisions.at(-1) ?? g.due
export const goalStatus = (g: Goal, today: Day) =>
  g.progress === 100
    ? 'Cumplido'
    : deadline(g) < today
      ? 'Vencido'
      : g.revisions.length
        ? 'Reprogramado'
        : g.progress
          ? 'En curso'
          : 'Pendiente'
export function apply(d: Data, c: Change): Data {
  if (c.table === 'profile') return { ...d, profile: c.row }
  const list = d[c.table],
    found = list.some((r) => r.id === c.row.id)
  const rows = c.remove
    ? list.filter((r) => r.id !== c.row.id)
    : found
      ? list.map((r) => (r.id === c.row.id ? c.row : r))
      : [...list, c.row]
  return {
    ...d,
    [c.table]: rows,
    ...(c.table === 'habits' && c.remove
      ? { marks: d.marks.filter((m) => m.habit_id !== c.row.id) }
      : {}),
  }
}
