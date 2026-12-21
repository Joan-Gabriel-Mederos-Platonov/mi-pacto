import '@fontsource-variable/dm-sans/index.css'
import '@fontsource-variable/lora/index.css'
import './globals.css'
export const viewport = { viewportFit: 'cover', themeColor: '#1b2631' }
export const metadata = {
  title: 'Mi Pacto',
  description: 'Tus hábitos semanales, metas y logros en un solo lugar.',
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  )
}
