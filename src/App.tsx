import { Suspense, useEffect, useState } from 'react'
import { AuthProvider } from './auth/AuthProvider'
import { LanguageProvider } from './i18n/LanguageProvider'
import { POSTER_TYPES, posterType } from './posters/registry'

/** #/star-map → that poster type; anything else falls back to the first one. */
function currentType() {
  return posterType(window.location.hash.replace(/^#\/?/, '').split(/[/?]/)[0]) ?? POSTER_TYPES[0]
}

export default function App() {
  const [type, setType] = useState(currentType)
  useEffect(() => {
    const onHash = () => setType(currentType())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const Poster = type.component
  return (
    <LanguageProvider>
      <AuthProvider>
        <Suspense fallback={<div className="min-h-screen bg-paper" />}>
          <Poster />
        </Suspense>
      </AuthProvider>
    </LanguageProvider>
  )
}
