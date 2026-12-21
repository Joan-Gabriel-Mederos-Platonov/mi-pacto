import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  empty,
  clock,
  add,
  monday,
  cycleScore,
  closeLocal,
  result,
  weekAt,
  stats,
  goalStatus,
} from '../lib/domain'
test('fechas civiles, horario de verano y cruce de año', () => {
  const t = new Date('2026-03-29T01:15Z')
  assert.equal(clock('Europe/Madrid', t).time, '03:15')
  assert.equal(clock('America/Mexico_City', t).today, '2026-03-28')
  assert.equal(monday('2026-01-01'), '2025-12-29')
})
test('12 domingos, pesos, topes y conservación del cierre', () => {
  const start = '2026-01-05',
    d = empty('UTC', start)
  d.habits = Array.from({ length: 10 }, (_, i) => ({
    id: String(i),
    name: 'prueba',
    color: '',
    icon: '',
    weight: 1,
    started: start,
    minimum: 1,
    target: 2,
    cap: 2,
    essential: true,
    archived: false,
  }))
  d.marks = [0, 1, 2].map((n) => ({ id: String(n), habit_id: '0', day: add(start, n) }))
  const c = { id: 'a', name: 'A', start_at: start, end_at: add(start, 83) }
  assert.equal(cycleScore(d, c, start).expected, 120)
  d.profile.points = true
  d.habits[0].weight = 3
  assert.deepEqual(cycleScore(d, c, start), { count: 12, expected: 144, earned: 3 })
  const closed = closeLocal(d, add(start, 7))
  closed.habits = []
  const w = weekAt(closed, start, add(start, 7))
  assert.ok(result(w.habits[0], w).excess)
  assert.equal(stats(w, false).earned, 1)
  assert.equal(closeLocal(closed, add(start, 7)).weeks.length, 1)
})

test('una prórroga vigente sustituye al vencimiento original', () => {
  const g = {
    id: 'a',
    name: 'A',
    progress: 0,
    due: '2026-03-01',
    revisions: [],
    award: false,
    completed: null,
  }
  const today = '2026-03-02'
  assert.equal(goalStatus(g, today), 'Vencido')
  assert.equal(goalStatus({ ...g, revisions: [today] }, today), 'Reprogramado')
  assert.equal(goalStatus({ ...g, progress: 100 }, today), 'Cumplido')
})
