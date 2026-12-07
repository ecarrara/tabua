import { currencyDecimals, currencyPrefix } from "./units";
import type { Value } from "./engine";

function group(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** A number as results show it: grouped thousands, four decimals at most (six digits below one). */
export function formatNumber(n: number, decimals?: number): string {
  if (!Number.isFinite(n)) return n > 0 ? "∞" : "-∞";
  if (n === 0) return decimals ? (0).toFixed(decimals) : "0";
  const abs = Math.abs(n);
  if (abs >= 1e15 || abs < 1e-6) {
    return n.toExponential(6).replace(/\.?0+e/, "e").replace("e+", "e");
  }
  let text: string;
  if (decimals !== undefined) {
    text = abs.toFixed(decimals);
  } else if (abs < 1) {
    text = String(Number(abs.toPrecision(6)));
  } else {
    text = Number(abs.toPrecision(12)).toFixed(4).replace(/\.?0+$/, "");
  }
  const [whole, fraction] = text.split(".");
  const sign = n < 0 && Number(text) !== 0 ? "-" : "";
  return sign + group(whole) + (fraction ? "." + fraction : "");
}

function inBase(n: number, radix: number, prefix: string): string {
  const whole = Math.trunc(n);
  return (whole < 0 ? "-" : "") + prefix + Math.abs(whole).toString(radix).toUpperCase();
}

/** A result as the results column shows it and as a copy takes it. */
export function formatValue(value: Value): string {
  const { n, unit } = value;
  if (value.pct) return formatNumber(n) + "%";
  if (value.radix === 16) return inBase(n, 16, "0x");
  if (value.radix === 2) return inBase(n, 2, "0b");
  if (value.radix === 8) return inBase(n, 8, "0o");
  if (!unit) return formatNumber(n);
  if (unit.cat === "currency") {
    const prefix = currencyPrefix(unit.id);
    const text = formatNumber(Math.abs(n), currencyDecimals(unit.id));
    const sign = n < 0 ? "-" : "";
    return prefix ? sign + prefix + text : `${sign}${text} ${unit.id}`;
  }
  const attached = unit.sym.startsWith("°");
  return formatNumber(n) + (attached ? "" : " ") + unit.sym;
}
