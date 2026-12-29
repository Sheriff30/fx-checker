import { inject, Service } from '@angular/core';

import type { Alert, Logged, Pair, Rates } from './fx';
import { SOMEBODY } from './supabase';

export type Desk = { pins: Pair[]; log: Logged[]; alerts: Alert[] };

/** What a person keeps: pinned pairs, the conversions they logged, and the rates they wait for. */
@Service()
export class DeskApi {
  private readonly somebody = inject(SOMEBODY);

  /** A guest finds a desk that has been worked at. Its examples are made with today's rates, so they are given. */
  async read(rates: Rates): Promise<Desk> {
    const client = await this.somebody();
    const { error: refused } = await client.rpc('start', { p_rates: rates });
    if (refused) throw refused;
    const [pins, log, alerts] = await Promise.all([
      client.from('pins').select('base, quote').order('created_at'),
      client
        .from('conversions')
        .select('id, base, quote, amount, rate, at')
        .order('at', { ascending: false })
        .limit(200),
      client.from('alerts').select('id, base, quote, target, is_above, hit_at').order('created_at'),
    ]);
    if (pins.error) throw pins.error;
    if (log.error) throw log.error;
    if (alerts.error) throw alerts.error;
    return {
      pins: pins.data,
      log: log.data,
      alerts: alerts.data.map(({ is_above, hit_at, ...alert }) => ({ ...alert, isAbove: is_above, hitAt: hit_at })),
    };
  }

  async pin({ base, quote }: Pair): Promise<void> {
    const { error } = await (
      await this.somebody()
    )
      .from('pins')
      .upsert({ base, quote }, { onConflict: 'user_id,base,quote', ignoreDuplicates: true });
    if (error) throw error;
  }

  async unpin(pair: Pair): Promise<void> {
    const { error } = await (await this.somebody()).from('pins').delete().match({ base: pair.base, quote: pair.quote });
    if (error) throw error;
  }

  async log({ id, base, quote, amount, rate }: Logged): Promise<void> {
    const { error } = await (await this.somebody()).from('conversions').insert({ id, base, quote, amount, rate });
    if (error) throw error;
  }

  async forget(ids: string[]): Promise<void> {
    const { error } = await (await this.somebody()).from('conversions').delete().in('id', ids);
    if (error) throw error;
  }

  async watch({ id, base, quote, target, isAbove }: Alert): Promise<void> {
    const { error } = await (
      await this.somebody()
    )
      .from('alerts')
      .insert({ id, base, quote, target, is_above: isAbove });
    if (error) throw error;
  }

  async unwatch(id: string): Promise<void> {
    const { error } = await (await this.somebody()).from('alerts').delete().eq('id', id);
    if (error) throw error;
  }

  async reached(ids: string[], at: string): Promise<void> {
    const { error } = await (await this.somebody()).from('alerts').update({ hit_at: at }).in('id', ids);
    if (error) throw error;
  }
}
