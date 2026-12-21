import { add, clock, monday, stats, weekAt, type Data, type Day, type Week, type Award } from './domain'

export function streak(today: Day, weeks: Week[]) {
  const marked = new Set(weeks.flatMap((w) => w.marks.map((m) => m.day)))
  let day = marked.has(today) ? today : add(today, -1),
    n = 0
  while (marked.has(day)) {
    day = add(day, -1)
    n++
  }
  return n
}
export const badges = [
  ['step', 'Primer paso', 'Registra un hábito.'],
  ['summit', 'Primera cima', 'Cumple un objetivo semanal.'],
  ['rhythm', 'Con ritmo', 'Registra hábitos siete días seguidos.'],
  ['week', 'Semana completa', 'Cumple todos los objetivos de una semana cerrada.'],
  ['month', 'Constancia', 'Cierra cuatro semanas con registros.'],
]
export function unlock(d: Data) {
  const today = clock(d.profile.zone).today
  const weeks = [...d.weeks, weekAt(d, monday(today), today)]
  const all = weeks.flatMap((w) => w.marks.map((m) => m.day)).sort()
  const full = d.weeks.find((w) => w.habits.length && stats(w, false).percent === 100)
  const hit = weeks.find((w) => stats(w, false).earned > 0)
  const fourth = d.weeks.filter((w) => w.marks.length)[3]
  const dates = [
    all[0],
    hit &&
      hit.marks
        .map((m) => m.day)
        .sort()
        .at(-1),
    streak(today, weeks) >= 7 ? today : null,
    full && add(full.id, 6),
    fourth && add(fourth.id, 6),
  ]
  const earned: Award[] = []
  badges.forEach(([id, name], i) => {
    const day = dates[i]
    if (day) earned.push({ id, name, day })
  })
  for (const g of d.goals)
    if (g.award && g.completed) earned.push({ id: 'goal-' + g.id, name: g.name, day: g.completed })
  const fresh = earned.filter((a) => !d.awards.some((old) => old.id === a.id))
  return { ...d, awards: [...d.awards, ...fresh] }
}
