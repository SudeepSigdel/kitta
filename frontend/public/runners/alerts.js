/* global addEventListener, CapacitorKV, CapacitorNotifications, fetch */
// Runs inside the Android app while it is closed, about every 15 minutes. There is no page here:
// only storage, fetch and notifications. The alerts never leave the phone.
const API = 'https://kitta-api.sudeepsigdel.com.np'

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

async function checkPrices() {
  const told = read('told')
  const waiting = read('alerts').filter((a) => !told.includes(key(a)))
  if (!waiting.length) return []
  const reply = await fetch(`${API}/api/market/quotes`)
  if (!reply.ok) return []
  const prices = new Map((await reply.json()).quotes.map((q) => [q.symbol, q.price]))
  const reached = waiting.filter((a) => {
    const price = prices.get(a.symbol)
    return price !== undefined && (a.direction === 'above' ? price >= a.price : price <= a.price)
  })
  if (reached.length) CapacitorKV.set('told', JSON.stringify([...told, ...reached.map(key)]))
  return reached.map((a) => ({ title: `${a.symbol} is at ${prices.get(a.symbol)}`, body: `Your alert: ${a.direction} ${a.price}.` }))
}

// How many days ahead each kind of date is worth a reminder. Company dates only for your own shares.
const NOTICE = {
  ipo_opens: { days: 1, own: false, text: 'IPO opens' },
  ipo_closes: { days: 0, own: false, text: 'IPO closes' },
  book_close: { days: 3, own: true, text: 'Book closes' },
  right_closes: { days: 2, own: true, text: 'Right share application closes' },
}
const NEPAL_OFFSET = 5.75 * 60 * 60 * 1000

async function checkDates(now) {
  const own = read('symbols')
  const nepal = new Date(now + NEPAL_OFFSET)
  // Nobody wants an IPO reminder at three in the morning.
  if (nepal.getUTCHours() < 7 || nepal.getUTCHours() >= 20) return []
  const reply = await fetch(`${API}/api/events/upcoming`)
  if (!reply.ok) return []
  const today = Date.parse(nepal.toISOString().slice(0, 10))
  const sent = read('reminded')
  const due = (await reply.json()).events.flatMap((e) => {
    const rule = NOTICE[e.kind]
    const days = (Date.parse(e.date) - today) / 86400000
    const id = `${e.kind}|${e.symbol}|${e.date}`
    if (!rule || days < 0 || days > rule.days || sent.includes(id) || (rule.own && !own.includes(e.symbol))) return []
    const when = days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`
    return [{ id, title: `${e.symbol}: ${rule.text} ${when}`, body: e.detail || e.date }]
  })
  if (due.length) CapacitorKV.set('reminded', JSON.stringify([...sent, ...due.map((d) => d.id)].slice(-200)))
  return due
}

// The app says whether dates are wanted, and for which shares.
addEventListener('reminders', (resolve, reject, args) => {
  try {
    CapacitorKV.set('remind', args.on ? '1' : '')
    CapacitorKV.set('symbols', JSON.stringify(args.symbols || []))
    resolve()
  } catch (error) {
    reject(error)
  }
})

addEventListener('check', async (resolve, reject) => {
  try {
    // One failing does not stop the other.
    const found = [await checkPrices().catch(() => [])]
    if (CapacitorKV.get('remind').value === '1') found.push(await checkDates(Date.now()).catch(() => []))
    const notes = found.flat()
    if (notes.length) {
      CapacitorNotifications.schedule(notes.map((n, i) => ({ id: (Date.now() % 1000000) + i, title: n.title, body: n.body })))
    }
    resolve()
  } catch (error) {
    reject(error)
  }
})
