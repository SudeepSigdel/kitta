/** Plain meanings, keyed by the label shown on screen. */
export const GLOSSARY: Record<string, string> = {
  NEPSE: 'The Nepal Stock Exchange. Its index is one number for how listed shares are doing together.',
  Kitta: 'A share. 10 kitta means 10 shares.',
  WACC: 'What one share cost you on average, including fees. Meroshare lists it in the My WACC report.',
  EPS: 'Earnings per share: the company’s profit at a yearly rate, divided by its number of shares.',
  'P/E': 'Price divided by EPS: rupees paid for each rupee of yearly profit. Blank when the company is losing money.',
  'Book value': 'What the company owns minus what it owes, per share.',
  'P/BV': 'Price divided by book value. Under 1 means a share costs less than its part of what the company owns.',
  RSI: 'A 0 to 100 measure of recent rises against falls. Under 30 is usually called oversold, over 70 overbought; the screener uses a looser 35. It does not say what happens next.',
  'Market cap': 'The price of all the company’s shares together. 1 arba is 100 crore rupees.',
  Turnover: 'Rupees traded in the session. 1 arba is 100 crore rupees.',
  'Volume ×': 'Shares traded today compared with this stock’s own recent average. 2 means twice the usual.',
  Dividend: 'The cash the company last gave per share, as a percentage of the Rs 100 face value, not of the price. 10% is Rs 10 a share, before tax.',
  'Cash dividend': 'The cash the company last gave per share, as a percentage of the Rs 100 face value, not of the price. 10% is Rs 10 a share, before tax.',
  'Bonus shares': 'Free shares given to holders, as a percentage of the shares they had. 5% is 5 new shares for every 100.',
}
