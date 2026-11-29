import type { Address, CheckoutStatus, FulfilmentStatus } from './api'
import type { CartItem } from './cart'
import { localStore } from './store'

/** An order placed from this browser, kept so the customer can find it again. */
export interface PlacedOrder {
  id: string
  createdAt: string
  email: string
  shipping: Address
  items: (Pick<CartItem, 'posterId' | 'label' | 'thumb' | 'size' | 'product' | 'frame' | 'quantity'> & { unitPrice: number })[]
  subtotal: number
  shippingCost: number
  total: number
  /** the cart lines this order was made from, removed from the cart once it is paid */
  cartItemIds: string[]
  lastStatus?: { checkout: CheckoutStatus; status: FulfilmentStatus }
}

const orders = localStore<PlacedOrder[]>('orders', [])
const MAX_ORDERS = 30

export const useOrders = orders.use
export const getOrderRecord = (id: string) => orders.get().find((o) => o.id === id)

export function recordOrder(o: PlacedOrder) {
  orders.set((all) => [o, ...all.filter((x) => x.id !== o.id)].slice(0, MAX_ORDERS))
}

export function updateOrderStatus(id: string, checkout: CheckoutStatus, status: FulfilmentStatus) {
  orders.set((all) => all.map((o) => (o.id === id ? { ...o, lastStatus: { checkout, status } } : o)))
}
