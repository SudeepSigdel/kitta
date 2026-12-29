/* global addEventListener, CapacitorKV, CapacitorNotifications, fetch */
// Runs inside the Android app while it is closed, about every 15 minutes. There is no page here:
// only storage, fetch and notifications. The alerts never leave the phone.
const QUOTES = 'https://kitta-api.sudeepsigdel.com.np/api/market/quotes'

const read = (key) => {
  try {
    return JSON.parse(CapacitorKV.get(key).value || '[]')
  } catch {
    return []
  }
}
const key = (a) => `${a.symbol}|${a.direction}|${a.price}`

// The app hands over its alerts whenever they change.
addEventListener('sync', (resolve, reject, args) => {
  try {
    const waiting = (args.alerts || []).filter((a) => !a.firedAt)
    CapacitorKV.set('alerts', JSON.stringify(waiting))
    const open = new Set(waiting.map(key))
    CapacitorKV.set('told', JSON.stringify(read('told').filter((k) => open.has(k))))
    resolve()
  } catch (error) {
    reject(error)
  }
})

addEventListener('check', async (resolve, reject) => {
  try {
    const told = read('told')
    const waiting = read('alerts').filter((a) => !told.includes(key(a)))
    if (!waiting.length) return resolve()
    const reply = await fetch(QUOTES)
    if (!reply.ok) return resolve()
    const prices = new Map((await reply.json()).quotes.map((q) => [q.symbol, q.price]))
    const reached = waiting.filter((a) => {
      const price = prices.get(a.symbol)
      return price !== undefined && (a.direction === 'above' ? price >= a.price : price <= a.price)
    })
    if (reached.length) {
      CapacitorNotifications.schedule(
        reached.map((a, i) => ({
          id: (Date.now() % 1000000) + i,
          title: `${a.symbol} is at ${prices.get(a.symbol)}`,
          body: `Your alert: ${a.direction} ${a.price}.`,
        }))
      )
      CapacitorKV.set('told', JSON.stringify([...told, ...reached.map(key)]))
    }
    resolve()
  } catch (error) {
    reject(error)
  }
})
