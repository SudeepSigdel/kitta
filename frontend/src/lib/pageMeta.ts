/** The browser tab title and search description for each page. */
export const SITE_NAME = 'Kitta'

const PAGES: Record<string, [string, string]> = {
  '/': ['NEPSE today: index, prices and charts', 'Live NEPSE index, share prices, charts, dividends and IPO dates. Free.'],
  '/markets': ['NEPSE market: turnover, sectors and top movers', 'Turnover, sector moves, top gainers and losers on NEPSE today.'],
  '/screener': ['Share screener for NEPSE', 'Filter NEPSE shares by price, P/E, book value, dividend and technicals.'],
  '/calendar': ['IPO, book closure and AGM calendar', 'Upcoming IPOs, right shares, book closure dates and general meetings in Nepal.'],
  '/dividends': ['NEPSE dividends: cash, bonus and yield', 'Latest cash and bonus dividends of Nepal’s listed companies, with yield at today’s price and book close dates.'],
  '/learn': ['Share market basics for Nepal', 'Book close, bonus and right shares, WACC, P/E and other NEPSE terms in plain words.'],
  '/privacy': ['Privacy', 'What Kitta keeps on your device and what it stores on the server.'],
  '/watchlist': ['Watchlist', 'Track NEPSE shares without an account.'],
  '/brokers': ['Broker accumulation in NEPSE', 'Which shares a few brokers are buying up or selling off, from the daily floorsheet. Free.'],
  '/funds': ['Mutual fund NAV and discount', 'Net asset value of Nepal’s listed mutual funds against their market price.'],
  '/my-shares': ['My shares: portfolio and profit after tax', 'See what your shares are worth and what you would keep after fees and tax.'],
  '/tools': ['Share calculators: fees, tax, WACC and dividends', 'Broker commission, capital gains tax, WACC, right and bonus share calculators.'],
  '/compare': ['Compare shares', 'Compare the price history and figures of NEPSE shares.'],
}

export function pageMeta(pathname: string): { title: string; description: string } {
  const stock = /^\/(stocks|chart)\/([^/]+)/.exec(pathname)
  if (stock) {
    const symbol = decodeURIComponent(stock[2]).toUpperCase()
    return stock[1] === 'chart'
      ? { title: `${symbol} chart | ${SITE_NAME}`, description: `${symbol} price chart with indicators and drawing tools.` }
      : { title: `${symbol} share price, dividend and chart | ${SITE_NAME}`, description: `${symbol} share price today, dividend history, announcements and company figures.` }
  }
  const page = PAGES[pathname]
  if (!page) return { title: SITE_NAME, description: PAGES['/'][1] }
  return { title: `${page[0]} | ${SITE_NAME}`, description: page[1] }
}
