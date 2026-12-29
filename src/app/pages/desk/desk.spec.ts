import { screen, waitFor, within } from '@testing-library/angular';
import axe from 'axe-core';

import { type Desk, DeskApi } from '@/core/desk.api';
import type { Market } from '@/core/fx';
import { RatesApi } from '@/core/rates.api';
import { renderApp } from '@testing/render-app';

const market: Market = {
  day: '2026-05-14',
  isOld: false,
  now: { USD: 1, EUR: 0.853, GBP: 0.7366, JPY: 157.91, EGP: 50 },
  before: { USD: 1, EUR: 0.852, GBP: 0.7366, JPY: 158, EGP: 50 },
};
const kept: Desk = {
  pins: [
    { base: 'USD', quote: 'EUR' },
    { base: 'GBP', quote: 'USD' },
  ],
  log: [
    {
      id: 'l1',
      base: 'USD',
      quote: 'EUR',
      amount: 100,
      rate: 0.8,
      at: new Date(Date.now() - 20 * 60_000).toISOString(),
    },
  ],
  alerts: [{ id: 'a1', base: 'USD', quote: 'EGP', target: 49, isAbove: true, hitAt: null }],
};
const open = async (path = '/', rates: Partial<RatesApi> = {}, desk: Desk = { pins: [], log: [], alerts: [] }) => {
  const done = async () => undefined;
  const api = {
    read: vi.fn(async () => desk),
    pin: vi.fn(done),
    unpin: vi.fn(done),
    log: vi.fn(done),
    forget: vi.fn(done),
    watch: vi.fn(done),
    unwatch: vi.fn(done),
    reached: vi.fn(done),
  };
  const history = vi.fn(async () => [
    { date: '2026-05-13', rate: 0.8516 },
    { date: '2026-05-14', rate: 0.853 },
  ]);
  const view = await renderApp(path, {
    providers: [
      { provide: RatesApi, useValue: { market: async () => market, history, ...rates } },
      { provide: DeskApi, useValue: api },
    ],
  });
  await waitFor(() => expect(api.read).toHaveBeenCalled());
  return { ...view, api, history };
};
const received = () => screen.getByRole('status', { name: 'Receive' }).textContent.trim();

describe('converting', () => {
  it('follows what is typed, and keeps it in the address', async () => {
    const { person, router } = await open();
    expect(received()).toBe('853.02'.replace('02', '00'));
    const amount = screen.getByLabelText('Send');
    await person.clear(amount);
    expect(received()).toBe('0');
    await person.type(amount, '2000');
    expect(received()).toBe('1,706.00');
    await waitFor(() => expect(router.url).toBe('/?from=USD&to=EUR&amount=2000'));
  });

  it('opens a conversion from its address', async () => {
    await open('/?from=EUR&to=JPY&amount=100&tab=compare');
    expect(received()).toBe('18,512.31');
    expect(screen.getByRole('tab', { name: 'Compare' }).getAttribute('aria-selected')).toBe('true');
  });

  it('finds a currency by its name, with the keyboard alone', async () => {
    const { person } = await open();
    await person.click(screen.getByRole('button', { name: 'Receive, Euro' }));
    await person.type(await screen.findByRole('combobox', { name: 'Search currencies...' }), 'egypt{Enter}');
    expect(received()).toBe('50,000.00');
    await person.keyboard('s');
    expect(screen.getByText('1 EGP = 0.0200 USD')).toBeTruthy();
  });

  it('says what a fee takes', async () => {
    const { person } = await open();
    await person.selectOptions(screen.getByLabelText('After a fee of'), '5');
    expect(screen.getByText(/42\.65 less/)).toBeTruthy();
  });

  it('says so when there are no rates, and tries again', async () => {
    const rates = vi.fn().mockRejectedValueOnce(new Error()).mockResolvedValue(market);
    const done = renderApp('/', {
      providers: [
        { provide: RatesApi, useValue: { market: rates, history: async () => [] } },
        { provide: DeskApi, useValue: { read: async () => kept } },
      ],
    });
    const { person } = await done;
    await person.click(await screen.findByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(received()).toBe('853.00'));
  });
});

describe('what is kept', () => {
  it('pins, and takes it back if it is refused', async () => {
    const { person, api } = await open();
    api.pin.mockRejectedValueOnce(new Error());
    await person.click(screen.getByRole('button', { name: 'Favorite' }));
    expect(await screen.findByText(/didn’t go through/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Favorite' }).getAttribute('aria-pressed')).toBe('false');
    await person.click(screen.getByRole('button', { name: 'Favorite' }));
    expect(api.pin).toHaveBeenLastCalledWith({ base: 'USD', quote: 'EUR' });
    expect(screen.getByRole('tab', { name: /Favorites\s*1/ })).toBeTruthy();
  });

  it('logs a conversion, and says what the old ones would bring today', async () => {
    const { person, api } = await open('/?tab=log', {}, kept);
    expect(screen.getByText('20m')).toBeTruthy();
    expect(screen.getByText('85.30')).toBeTruthy();
    await person.click(screen.getByRole('button', { name: 'Log conversion' }));
    expect(api.log.mock.calls[0]).toMatchObject([{ base: 'USD', quote: 'EUR', amount: 1000, rate: 0.853 }]);
    await person.click(screen.getByRole('button', { name: 'Clear all' }));
    await person.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Clear all' }));
    expect(await screen.findByText('No conversions logged yet')).toBeTruthy();
  });

  it('tells when a rate has been reached', async () => {
    const { api } = await open('/?tab=alerts', {}, kept);
    expect(await screen.findByText('USD/EGP has reached 49.000.')).toBeTruthy();
    expect(api.reached.mock.calls[0]?.[0 as never]).toEqual(['a1']);
  });

  it('waits for a rate from the side it is on', async () => {
    const { person, api } = await open('/?tab=alerts');
    const target = screen.getByLabelText('Tell me when 1 USD is');
    await person.clear(target);
    await person.click(screen.getByRole('button', { name: 'Watch it' }));
    expect(screen.getByRole('alert').textContent).toContain('Write a rate');
    await person.type(target, '0.8{Enter}');
    expect(api.watch.mock.calls[0]).toMatchObject([{ target: 0.8, isAbove: false }]);
  });
});

describe('the history', () => {
  it('sums up the range, and asks for another', async () => {
    const { person, history } = await open();
    expect(await screen.findByText('+0.0014')).toBeTruthy();
    expect(screen.getByText('▲ +0.16%')).toBeTruthy();
    await person.click(screen.getByRole('button', { name: 'One year' }));
    await waitFor(() => expect(history.mock.lastCall?.[1 as never]).toBe('1Y'));
  });

  it('says so when it can’t be had', async () => {
    await open('/', { history: vi.fn().mockRejectedValue(new Error()) });
    expect(await screen.findByRole('heading', { name: 'No chart data available' })).toBeTruthy();
  });
});

it('has no accessibility problems a machine can find', async () => {
  const { container } = await open('/', {}, kept);
  const { violations } = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } });
  expect(violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([]);
});
