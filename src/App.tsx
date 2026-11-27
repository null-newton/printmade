import { Suspense, useEffect, useState } from 'react'
import { AuthProvider } from './auth/AuthProvider'
import { LanguageProvider } from './i18n/LanguageProvider'
import { CollectionPage } from './pages/CollectionPage'
import { HomePage } from './pages/HomePage'
import { collection, posterType, type Collection, type PosterType } from './posters/registry'

type Route = { kind: 'home' } | { kind: 'poster'; type: PosterType } | { kind: 'collection'; collection: Collection }

/** #/collection/sky → that collection's page; #/star-map → that poster type; anything else the home page. */
function currentRoute(): Route {
  const [first, second] = window.location.hash.replace(/^#\/?/, '').split('?')[0].split('/')
  const c = first === 'collection' ? collection(second ?? '') : undefined
  if (c) return { kind: 'collection', collection: c }
  const type = posterType(first)
  return type ? { kind: 'poster', type } : { kind: 'home' }
}

export default function App() {
  const [route, setRoute] = useState(currentRoute)
  useEffect(() => {
    const onHash = () => { setRoute(currentRoute()); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const Poster = route.kind === 'poster' ? route.type.component : null
  return (
    <LanguageProvider>
      <AuthProvider>
        <Suspense fallback={<div className="min-h-screen bg-paper" />}>
          {Poster ? <Poster /> : route.kind === 'collection' ? <CollectionPage key={route.collection.id} collection={route.collection} /> : <HomePage />}
        </Suspense>
      </AuthProvider>
    </LanguageProvider>
  )
}
