/** The currencies this app knows, each with a flag in `public/images/flags`. Their names come from the browser, in either language. */
export const CODES = [
  'AED',
  'ARS',
  'AUD',
  'BDT',
  'BHD',
  'BRL',
  'CAD',
  'CHF',
  'CLP',
  'CNY',
  'COP',
  'CZK',
  'DKK',
  'EGP',
  'EUR',
  'GBP',
  'HKD',
  'HNL',
  'HTG',
  'HUF',
  'IDR',
  'INR',
  'ISK',
  'JOD',
  'JPY',
  'KES',
  'KRW',
  'KWD',
  'LBP',
  'LKR',
  'MAD',
  'MXN',
  'MYR',
  'NGN',
  'NOK',
  'NPR',
  'NZD',
  'OMR',
  'PEN',
  'PHP',
  'PKR',
  'PLN',
  'QAR',
  'RON',
  'RUB',
  'SAR',
  'SEK',
  'SGD',
  'THB',
  'TRY',
  'TWD',
  'UAH',
  'USD',
  'VND',
  'XCD',
  'ZAR',
] as const;
export const POPULAR = ['USD', 'EUR', 'GBP'];
export const COMPARED = ['EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'INR', 'CNY', 'BDT'];
export const TICKER = [
  'EUR/USD',
  'USD/JPY',
  'GBP/USD',
  'USD/CHF',
  'EUR/GBP',
  'AUD/USD',
  'USD/CAD',
  'USD/EGP',
  'EUR/TRY',
  'USD/SAR',
  'USD/INR',
  'EUR/CHF',
];

export type Pair = { base: string; quote: string };
export type Rates = Record<string, number>;
/** What a dollar buys of everything, on the last day there are rates for and on the one before it. */
export type Market = { day: string; now: Rates; before: Rates; isOld: boolean };
export type RateRow = { date: string; quote: string; rate: number };

export const pairOf = (text: string): Pair => ({ base: text.slice(0, 3), quote: text.slice(4, 7) });
export const isSame = (a: Pair, b: Pair) => a.base === b.base && a.quote === b.quote;
export const isCode = (text: string | null | undefined): text is string => CODES.some((code) => code === text);

/** One answer holds every pair: any rate is one dollar rate over another. */
export const toMarket = (rows: RateRow[]): Market | null => {
  const byQuote = new Map<string, RateRow[]>();
  for (const row of rows) byQuote.set(row.quote, [...(byQuote.get(row.quote) ?? []), row]);
  const market: Market = { day: '', now: { USD: 1 }, before: { USD: 1 }, isOld: false };
  for (const [quote, found] of byQuote) {
    const [last, previous] = found.toSorted((a, b) => b.date.localeCompare(a.date));
    if (!last || !isCode(quote)) continue;
    market.now[quote] = last.rate;
    market.before[quote] = (previous ?? last).rate;
    if (last.date > market.day) market.day = last.date;
  }
  return market.day ? market : null;
};
const over = (rates: Rates, { base, quote }: Pair) => {
  const [from, to] = [rates[base], rates[quote]];
  return from && to ? to / from : null;
};
export const rateOf = (market: Market, pair: Pair) => over(market.now, pair);
/** In percent, since the day before. */
export const changeOf = (market: Market, pair: Pair) => {
  const [now, before] = [over(market.now, pair), over(market.before, pair)];
  return now && before ? (now / before - 1) * 100 : 0;
};

/** As people type it: "1,000.50", "1000", "١٠٠٠". Null while it is no amount. */
export const amountFrom = (text: string): number | null => {
  const plain = text
    .replaceAll(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x06_60))
    .replaceAll('٫', '.')
    .replaceAll(/[\s,٬]/g, '');
  if (!/^(?:\d+\.?\d*|\.\d+)$/.test(plain)) return null;
  const amount = Number(plain);
  return amount > 0 && amount <= 1e12 ? amount : null;
};

// Latin digits and commas in both languages, as on the boards of banks.
const written = (value: number, digits: number) =>
  new Intl.NumberFormat('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);
/** Five figures that mean something: 0.8530, 157.91, 24,650. */
export const asRate = (rate: number) => {
  if (!(rate > 0 && rate < Infinity)) return '—';
  if (rate >= 10_000) return written(rate, 0);
  if (rate >= 1) return written(rate, 5 - String(Math.trunc(rate)).length);
  return written(rate, rate >= 0.01 ? 4 : Math.min(8, 3 - Math.floor(Math.log10(rate))));
};
export const asAmount = (amount: number) => written(amount, amount >= 100_000 ? 0 : 2);
export const signed = (value: number, digits: number) => {
  const text = written(Math.abs(value), digits);
  // Too small to be seen is no change, not "+0.00".
  return Number(text) === 0 ? text : `${value > 0 ? '+' : '−'}${text}`;
};

// ---------------------------------------------------------------- history

export const RANGES = { '1D': 1, '1W': 7, '1M': 31, '3M': 92, '1Y': 366, '5Y': 1827 };
export type Range = keyof typeof RANGES;
export type Point = { date: string; rate: number };
export const dayBefore = (days: number, from = new Date()) =>
  new Date(from.getTime() - days * 86_400_000).toISOString().slice(0, 10);
/** Where a line through these goes, in a box of this size. */
export const lineOf = (points: Point[], width: number, height: number) => {
  const rates = points.map(({ rate }) => rate);
  const [low, high] = [Math.min(...rates), Math.max(...rates)];
  const spots = rates.map((rate, index) => ({
    x: points.length > 1 ? (index / (points.length - 1)) * width : width / 2,
    // A rate that never moved is a line through the middle.
    y: high > low ? ((high - rate) / (high - low)) * height : height / 2,
  }));
  return {
    low,
    high,
    spots,
    path: spots.map(({ x, y }, index) => `${index ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(''),
  };
};

// ---------------------------------------------------------------- alerts

export type Alert = Pair & { id: string; target: number; isAbove: boolean; hitAt: string | null };
export const isReached = ({ target, isAbove }: Pick<Alert, 'target' | 'isAbove'>, rate: number) =>
  isAbove ? rate >= target : rate <= target;

export type Logged = Pair & { id: string; amount: number; rate: number; at: string };
/** For a spreadsheet: everything quoted, and nothing that one would run as a formula. */
export const toCsv = (rows: string[][]) =>
  rows.map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(',')).join('\r\n');
