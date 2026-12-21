import { unlock } from './awards'
import { createClient } from '@supabase/supabase-js'
import { type Data, type Change, add, date, zone, empty, closeLocal, clock } from './domain'
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
export const db = url && key ? createClient(url, key) : null
export const localKey = 'pacto-v1'
export async function read(uid?: string): Promise<Data> {
  if (!db) {
    const raw = localStorage.getItem(localKey)
    const state: Data = raw ? JSON.parse(raw) : empty()
    if (!raw && process.env.NEXT_PUBLIC_SAMPLE) {
      const { name, since, habits, marks } = JSON.parse(process.env.NEXT_PUBLIC_SAMPLE)
      // An optional workspace preview is relative to the visitor's first week.
      const offset = (+date(state.profile.since) - +date(since)) / 86400000 - 14
      state.profile.name = name
      state.profile.since = add(since, offset)
      state.habits = (habits as Data['habits']).map((h) => ({ ...h, started: add(h.started, offset) }))
      const today = clock(state.profile.zone).today
      state.marks = (marks as Data['marks'])
        .map((m) => {
          const day = add(m.day, offset)
          return { ...m, day, id: m.habit_id + '_' + day }
        })
        .filter((m) => m.day <= today)
    }
    const d = unlock(closeLocal(state, clock(state.profile.zone).today))
    localStorage.setItem(localKey, JSON.stringify(d))
    return d
  }
  const { data, error } = await db.rpc('open_pact', { tz: zone() })
  if (error) throw error
  const next = unlock(data)
  await persistAwards(data, next, uid)
  return next
}
export async function persistAwards(prev: Data, next: Data, uid?: string) {
  if (!db || prev.awards.length === next.awards.length) return
  const {
    data: { session },
  } = await db.auth.getSession()
  if (!session || session.user.id !== uid) return
  const rows = next.awards.slice(prev.awards.length).map((a) => ({ ...a, user_id: session.user.id }))
  const { error } = await db
    .from('awards')
    .upsert(rows, { onConflict: 'user_id,id', ignoreDuplicates: true })
  if (error) throw error
}
export async function write(uid: string, c: Change, next: Data) {
  if (!db) {
    localStorage.setItem(localKey, JSON.stringify(next))
    return
  }
  const { since, ...profile } = next.profile
  const q =
    c.table === 'profile'
      ? db.from('profiles').update(profile).eq('user_id', uid)
      : c.remove
        ? db.from(c.table).delete().eq('user_id', uid).eq('id', c.row.id)
        : db.from(c.table).upsert({ ...c.row, user_id: uid }, { onConflict: 'user_id,id' })
  const { error } = await q
  if (error) throw error
}
