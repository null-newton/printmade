import { lazy, Suspense, useEffect, useState } from 'react'
import { AuthProvider } from './auth/AuthProvider'
import { LanguageProvider } from './i18n/LanguageProvider'
import { CollectionPage } from './pages/CollectionPage'
import { HomePage } from './pages/HomePage'
import { collection, posterType, type Collection, type PosterType } from './posters/registry'

const CartPage = lazy(() => import('./shop/CartPage').then((m) => ({ default: m.CartPage })))
const CheckoutPage = lazy(() => import('./shop/CheckoutPage').then((m) => ({ default: m.CheckoutPage })))
const OrderPage = lazy(() => import('./shop/OrderPages').then((m) => ({ default: m.OrderPage })))
const OrdersPage = lazy(() => import('./shop/OrderPages').then((m) => ({ default: m.OrdersPage })))
const LegalPage = lazy(() => import('./legal/LegalPage').then((m) => ({ default: m.LegalPage })))
const MockPaymentPage = lazy(() => import('./shop/OrderPages').then((m) => ({ default: m.MockPaymentPage })))

type Route = { kind: 'home' } | { kind: 'poster'; type: PosterType } | { kind: 'collection'; collection: Collection }
  | { kind: 'terms' } | { kind: 'privacy' } | { kind: 'cart' } | { kind: 'checkout' } | { kind: 'orders' } | { kind: 'order'; id: string } | { kind: 'pay'; id: string }

/**
 * #/collection/sky → that collection's page; #/star-map → that poster type;
 * #/terms, #/privacy → Printmade's legal pages; #/cart, #/checkout, #/order/<id>, #/orders, #/pay/<id> (mock payment) → the shop; anything else the home page.
 */
function currentRoute(): Route {
  const [first, second] = window.location.hash.replace(/^#\/?/, '').split('?')[0].split('/')
  if (first === 'cart' || first === 'checkout' || first === 'orders' || first === 'terms' || first === 'privacy') return { kind: first }
  if ((first === 'order' || first === 'pay') && second) return { kind: first, id: decodeURIComponent(second) }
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
          {Poster ? <Poster />
            : route.kind === 'collection' ? <CollectionPage key={route.collection.id} collection={route.collection} />
            : route.kind === 'terms' || route.kind === 'privacy' ? <LegalPage key={route.kind} kind={route.kind} />
            : route.kind === 'cart' ? <CartPage />
            : route.kind === 'checkout' ? <CheckoutPage />
            : route.kind === 'orders' ? <OrdersPage />
            : route.kind === 'order' ? <OrderPage key={route.id} id={route.id} />
            : route.kind === 'pay' ? <MockPaymentPage key={route.id} id={route.id} />
            : <HomePage />}
        </Suspense>
      </AuthProvider>
    </LanguageProvider>
  )
}
