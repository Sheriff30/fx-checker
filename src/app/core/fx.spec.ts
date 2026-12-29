import {
  amountFrom,
  asAmount,
  asRate,
  changeOf,
  CODES,
  isReached,
  lineOf,
  pairOf,
  rateOf,
  signed,
  toMarket,
} from './fx';

const rows = [
  { date: '2026-05-13', quote: 'EUR', rate: 0.85 },
  { date: '2026-05-14', quote: 'EUR', rate: 0.853 },
  { date: '2026-05-14', quote: 'JPY', rate: 157.91 },
  { date: '2026-05-14', quote: 'XAU', rate: 0.0002 },
];

describe('the market', () => {
  const market = toMarket(rows);
  if (!market) throw new Error('no market');

  it('gives any pair out of what a dollar buys', () => {
    expect(rateOf(market, pairOf('USD/EUR'))).toBe(0.853);
    expect(rateOf(market, pairOf('EUR/JPY'))).toBeCloseTo(185.123, 3);
    expect(rateOf(market, pairOf('USD/EGP'))).toBeNull();
    expect(market.day).toBe('2026-05-14');
  });
  it('compares with the day before, both ways round', () => {
    expect(changeOf(market, pairOf('USD/EUR'))).toBeCloseTo(0.353, 3);
    expect(changeOf(market, pairOf('EUR/USD'))).toBeLessThan(0);
    expect(changeOf(market, pairOf('USD/JPY'))).toBe(0);
  });
  it('is nothing out of nothing', () => expect(toMarket([])).toBeNull());
});

describe('numbers', () => {
  it('are read as people type them', () => {
    expect(['1,000.50', ' 20 ', '١٬٠٠٠٫٥', '.5', '', 'abc', '0', '-3', '1.2.3'].map(amountFrom)).toEqual([
      1000.5,
      20,
      1000.5,
      0.5,
      null,
      null,
      null,
      null,
      null,
    ]);
  });
  it('are written with the figures that matter', () => {
    expect([0.853, 1.3575, 157.914, 94.91, 24_650.4, 0.000_065_4].map(asRate)).toEqual([
      '0.8530',
      '1.3575',
      '157.91',
      '94.910',
      '24,650',
      '0.00006540',
    ]);
    expect([853.02, 157_910.4].map(asAmount)).toEqual(['853.02', '157,910']);
    expect([0.16, -0.22, 0.001].map((value) => signed(value, 2))).toEqual(['+0.16', '−0.22', '0.00']);
  });
});

it('draws a line between its lowest and its highest', () => {
  const { low, high, spots } = lineOf(
    [1, 3, 2].map((rate) => ({ date: '', rate })),
    100,
    50,
  );
  expect([low, high, spots]).toEqual([
    1,
    3,
    [
      { x: 0, y: 50 },
      { x: 50, y: 0 },
      { x: 100, y: 25 },
    ],
  ]);
  expect(lineOf([{ date: '', rate: 2 }], 100, 50).path).toBe('M50.0 25.0');
});

it('knows when a rate is reached, from either side', () => {
  expect([isReached({ target: 50, isAbove: true }, 50.1), isReached({ target: 50, isAbove: false }, 50.1)]).toEqual([
    true,
    false,
  ]);
});

it('names every currency once', () => expect(new Set(CODES).size).toBe(CODES.length));
