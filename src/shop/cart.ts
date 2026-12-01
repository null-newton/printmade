import { isPrintSize, unitPrice, type PrintSize, type ProductKind } from './catalog'
import { localStore } from './store'

/** One print in the cart: a finished design, frozen at the moment it was added. */
export interface CartItem {
  id: string
  /** poster type (registry id), for its name and the "edit" link */
  posterId: string
  /** the design's own title (place, name, words), shown under the poster type */
  label: string
  /** small JPEG of the design */
  thumb: string
  size: PrintSize
  product: ProductKind
  quantity: number
  /** the print-ready PDF, as returned by shopApi.uploadPrintFile */
  printFile: string
  /** the design's settings, to reopen it in the studio */
  design: Record<string, unknown>
  addedAt: string
}

const cart = localStore<CartItem[]>('cart', [])

// Framed prints and square sizes were dropped: carts from before that lose those lines.
if (cart.get().some((i) => i.product !== 'poster' || !isPrintSize(i.size))) cart.set((items) => items.filter((i) => i.product === 'poster' && isPrintSize(i.size)))

export const useCart = cart.use
export const getCart = cart.get

export const MAX_QUANTITY = 10

export function addToCart(item: Omit<CartItem, 'id' | 'addedAt'>) {
  const id = Math.random().toString(36).slice(2, 10)
  cart.set((items) => [...items, { ...item, id, addedAt: new Date().toISOString() }])
  return id
}

export function setQuantity(id: string, quantity: number) {
  const q = Math.max(1, Math.min(MAX_QUANTITY, Math.round(quantity)))
  cart.set((items) => items.map((i) => (i.id === id ? { ...i, quantity: q } : i)))
}

export function removeFromCart(id: string) {
  cart.set((items) => items.filter((i) => i.id !== id))
}

export function clearCart() {
  cart.set([])
}

export const lineTotal = (i: Pick<CartItem, 'product' | 'size' | 'quantity'>) => unitPrice(i.product, i.size) * i.quantity
export const subtotal = (items: CartItem[]) => items.reduce((s, i) => s + lineTotal(i), 0)
export const itemCount = (items: CartItem[]) => items.reduce((s, i) => s + i.quantity, 0)
