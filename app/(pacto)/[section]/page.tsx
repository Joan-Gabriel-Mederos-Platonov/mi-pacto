import { Calendar, Goals } from '@/components/Planning'
import { Profile, Awards } from '@/components/Profile'
export const dynamicParams = false
export function generateStaticParams() {
  return ['calendario', 'metas', 'perfil', 'logros'].map((section) => ({ section }))
}
export default async function View({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params
  return section === 'calendario' ? (
    <Calendar />
  ) : section === 'metas' ? (
    <Goals />
  ) : section === 'perfil' ? (
    <Profile />
  ) : (
    <Awards />
  )
}
