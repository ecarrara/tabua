// Exchange rates for currency conversions: loaded once a day from a public
// endpoint and kept in the app's storage, so conversions work offline with
// the last rates seen. Without any, only same-currency math has results.

import { signal, Storage } from "nsh";
import type { Rates } from "./engine/units";

const KEY = "tabua.rates.v1";
const URL = "https://open.er-api.com/v6/latest/USD";
const MAX_AGE = 12 * 60 * 60 * 1000;

/** Units of each currency per US dollar; `null` until some are known. */
export const rates = signal<Rates | null>(null);

export async function loadRates(): Promise<void> {
  let fetchedAt = 0;
  try {
    const cached = await Storage.getItem(KEY);
    if (cached) {
      const parsed = JSON.parse(cached) as { at: number; rates: Rates };
      fetchedAt = parsed.at;
      rates.set(parsed.rates);
    }
  } catch {
    // A broken cache is replaced by the fetch below.
  }
  if (Date.now() - fetchedAt < MAX_AGE) return;
  try {
    const response = await fetch(URL);
    const body = (await response.json()) as { result?: string; rates?: Rates };
    if (body.result !== "success" || !body.rates) return;
    rates.set(body.rates);
    await Storage.setItem(KEY, JSON.stringify({ at: Date.now(), rates: body.rates }));
  } catch {
    // Offline: the cached rates, if any, stay.
  }
}
