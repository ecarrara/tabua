// Units the engine knows. A unit converts to its category's base with
// `value * factor + offset` (the offset is only for temperatures).

export type Category =
  | "length"
  | "area"
  | "mass"
  | "time"
  | "temperature"
  | "volume"
  | "data"
  | "speed"
  | "angle"
  | "currency";

export interface Unit {
  id: string;
  cat: Category;
  /** Base units per one of this unit. Currencies: filled from the rates. */
  factor: number;
  offset?: number;
  /** What results show after the number. */
  sym: string;
}

type Def = [id: string, factor: number, sym: string, names: string[], offset?: number];

const DEFS: Record<Exclude<Category, "currency">, Def[]> = {
  length: [
    ["mm", 0.001, "mm", ["mm", "millimeter", "millimetre"]],
    ["cm", 0.01, "cm", ["cm", "centimeter", "centimetre"]],
    ["m", 1, "m", ["m", "meter", "metre"]],
    ["km", 1000, "km", ["km", "kilometer", "kilometre"]],
    ["in", 0.0254, "in", ["in", "inch", "inches", '"']],
    ["ft", 0.3048, "ft", ["ft", "foot", "feet", "'"]],
    ["yd", 0.9144, "yd", ["yd", "yard"]],
    ["mi", 1609.344, "mi", ["mi", "mile"]],
  ],
  area: [
    ["cm2", 0.0001, "cm²", ["cm2", "cm²", "sqcm"]],
    ["m2", 1, "m²", ["m2", "m²", "sqm"]],
    ["km2", 1e6, "km²", ["km2", "km²", "sqkm"]],
    ["ha", 1e4, "ha", ["ha", "hectare"]],
    ["acre", 4046.8564224, "acres", ["acre"]],
    ["sqin", 0.00064516, "in²", ["sqin", "in2", "in²"]],
    ["sqft", 0.09290304, "ft²", ["sqft", "ft2", "ft²"]],
    ["sqmi", 2589988.110336, "mi²", ["sqmi", "mi2", "mi²"]],
  ],
  mass: [
    ["mg", 0.001, "mg", ["mg", "milligram"]],
    ["g", 1, "g", ["g", "gram"]],
    ["kg", 1000, "kg", ["kg", "kilo", "kilogram"]],
    ["t", 1e6, "t", ["t", "ton", "tonne"]],
    ["oz", 28.349523125, "oz", ["oz", "ounce"]],
    ["lb", 453.59237, "lb", ["lb", "lbs", "pound"]],
    ["st", 6350.29318, "st", ["st", "stone"]],
  ],
  time: [
    ["ms", 0.001, "ms", ["ms", "millisecond"]],
    ["s", 1, "s", ["s", "sec", "second"]],
    ["min", 60, "min", ["min", "minute"]],
    ["h", 3600, "h", ["h", "hr", "hour"]],
    ["day", 86400, "days", ["d", "day"]],
    ["week", 604800, "weeks", ["wk", "week"]],
    ["month", 2629800, "months", ["mo", "month"]],
    ["year", 31557600, "years", ["yr", "year"]],
  ],
  temperature: [
    ["C", 1, "°C", ["C", "°C", "celsius"], 273.15],
    ["F", 5 / 9, "°F", ["F", "°F", "fahrenheit"], 459.67 * (5 / 9)],
    ["K", 1, "K", ["K", "kelvin"]],
  ],
  volume: [
    ["ml", 0.001, "ml", ["ml", "milliliter", "millilitre"]],
    ["l", 1, "l", ["l", "L", "liter", "litre"]],
    ["m3", 1000, "m³", ["m3", "m³"]],
    ["tsp", 0.00492892159375, "tsp", ["tsp", "teaspoon"]],
    ["tbsp", 0.01478676478125, "tbsp", ["tbsp", "tablespoon"]],
    ["floz", 0.0295735295625, "fl oz", ["floz"]],
    ["cup", 0.2365882365, "cups", ["cup"]],
    ["pt", 0.473176473, "pt", ["pt", "pint"]],
    ["qt", 0.946352946, "qt", ["qt", "quart"]],
    ["gal", 3.785411784, "gal", ["gal", "gallon"]],
  ],
  data: [
    ["bit", 0.125, "bit", ["b", "bit"]],
    ["B", 1, "B", ["B", "byte"]],
    ["KB", 1e3, "KB", ["KB", "kB", "kb", "kilobyte"]],
    ["MB", 1e6, "MB", ["MB", "mb", "megabyte"]],
    ["GB", 1e9, "GB", ["GB", "gb", "gigabyte"]],
    ["TB", 1e12, "TB", ["TB", "tb", "terabyte"]],
    ["PB", 1e15, "PB", ["PB", "pb", "petabyte"]],
    ["KiB", 1024, "KiB", ["KiB", "kib"]],
    ["MiB", 1024 ** 2, "MiB", ["MiB", "mib"]],
    ["GiB", 1024 ** 3, "GiB", ["GiB", "gib"]],
    ["TiB", 1024 ** 4, "TiB", ["TiB", "tib"]],
  ],
  speed: [
    ["m/s", 1, "m/s", ["m/s", "mps"]],
    ["km/h", 1 / 3.6, "km/h", ["km/h", "kph", "kmh"]],
    ["mph", 0.44704, "mph", ["mph", "mi/h"]],
    ["ft/s", 0.3048, "ft/s", ["ft/s", "fps"]],
    ["knot", 0.514444444444, "kn", ["kn", "knot"]],
  ],
  angle: [
    ["rad", 1, "rad", ["rad", "radian"]],
    ["deg", Math.PI / 180, "°", ["deg", "degree", "°"]],
  ],
};

const UNITS = new Map<string, Unit>();
const BY_NAME = new Map<string, Unit>();

for (const cat of Object.keys(DEFS) as (keyof typeof DEFS)[]) {
  for (const [id, factor, sym, names, offset] of DEFS[cat]) {
    const unit: Unit = { id, cat, factor, sym, offset };
    UNITS.set(id, unit);
    for (const name of names) BY_NAME.set(name, unit);
  }
}

/** How currencies are written besides their ISO codes. */
const CURRENCY_SYMBOLS: Record<string, string> = {
  $: "USD",
  "€": "EUR",
  "£": "GBP",
  "¥": "JPY",
  "₹": "INR",
  R$: "BRL",
};
const CURRENCY_WORDS: Record<string, string> = {
  dollar: "USD",
  dollars: "USD",
  euro: "EUR",
  euros: "EUR",
  real: "BRL",
  reais: "BRL",
  yen: "JPY",
};
const CURRENCY_PREFIX: Record<string, string> = { USD: "$", EUR: "€", GBP: "£", JPY: "¥", INR: "₹", BRL: "R$" };
/** Codes read as currencies even before any rate is known. */
const KNOWN_CODES = new Set(
  "USD EUR GBP JPY BRL CAD AUD CHF CNY INR MXN ARS CLP COP KRW SEK NOK DKK PLN NZD SGD HKD ZAR TRY ILS AED".split(" "),
);
const NO_DECIMALS = new Set(["JPY", "KRW", "CLP"]);

/** Units of currency per US dollar, by ISO code; `null` until loaded. */
export type Rates = Record<string, number>;

export function currencyOfSymbol(symbol: string): string | undefined {
  return CURRENCY_SYMBOLS[symbol];
}

export function currencyUnit(code: string, rates: Rates | null): Unit {
  const rate = code === "USD" ? 1 : rates?.[code];
  // The base of currencies is the dollar; without a rate the factor is NaN,
  // which only a conversion to another currency ever reads.
  return { id: code, cat: "currency", factor: rate ? 1 / rate : NaN, sym: code };
}

/** The unit `name` writes, if any: exact first, then any case, then singular. */
export function findUnit(name: string, rates: Rates | null): Unit | undefined {
  const exact = BY_NAME.get(name);
  if (exact) return exact;
  const lower = name.toLowerCase();
  const upper = name.toUpperCase();
  if (CURRENCY_WORDS[lower]) return currencyUnit(CURRENCY_WORDS[lower], rates);
  if (upper.length === 3) {
    // Any code the rates know in capitals (`PEN`), the common ones in
    // lowercase too (`eur`): `5 pen` stays five pens.
    const known = KNOWN_CODES.has(upper);
    if (name === upper && (known || (rates && upper in rates))) return currencyUnit(upper, rates);
    if (name === lower && known) return currencyUnit(upper, rates);
  }
  // Single letters keep their case: `C` is Celsius, `c` is nothing.
  if (name.length === 1) return undefined;
  const any = BY_NAME.get(lower);
  if (any) return any;
  if (lower.endsWith("es")) {
    const u = BY_NAME.get(lower.slice(0, -2));
    if (u) return u;
  }
  if (lower.endsWith("s")) return BY_NAME.get(lower.slice(0, -1));
  return undefined;
}

export function unitById(id: string): Unit {
  const unit = UNITS.get(id);
  if (!unit) throw new Error(`unknown unit ${id}`);
  return unit;
}

export function toBase(value: number, unit: Unit): number {
  return value * unit.factor + (unit.offset ?? 0);
}

export function fromBase(value: number, unit: Unit): number {
  return (value - (unit.offset ?? 0)) / unit.factor;
}

export function currencyPrefix(code: string): string | undefined {
  return CURRENCY_PREFIX[code];
}

export function currencyDecimals(code: string): number {
  return NO_DECIMALS.has(code) ? 0 : 2;
}

/** The area of a square whose side is one `unit`, and back. */
const SQUARE: Record<string, string> = { cm: "cm2", m: "m2", km: "km2", in: "sqin", ft: "sqft", mi: "sqmi" };

export function squareOf(unit: Unit): Unit {
  return unitById(SQUARE[unit.id] ?? "m2");
}

export function sideOf(area: Unit): Unit {
  for (const side in SQUARE) if (SQUARE[side] === area.id) return unitById(side);
  return unitById("m");
}

/** The speed that covers one `length` in one `time`, where it has a name. */
export function speedOf(length: Unit, time: Unit): Unit {
  if (time.id === "h" && length.id === "km") return unitById("km/h");
  if (time.id === "h" && length.id === "mi") return unitById("mph");
  if (time.id === "s" && length.id === "ft") return unitById("ft/s");
  return unitById("m/s");
}

/** The length a speed is measured in. */
export function lengthOf(speed: Unit): Unit {
  if (speed.id === "km/h") return unitById("km");
  if (speed.id === "mph") return unitById("mi");
  if (speed.id === "ft/s") return unitById("ft");
  return unitById("m");
}
