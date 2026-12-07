// The calculator: each line of a note is read on its own, top to bottom,
// sharing variables. A line that is not a calculation has no result.

import {
  type Rates,
  type Unit,
  currencyOfSymbol,
  currencyUnit,
  findUnit,
  fromBase,
  lengthOf,
  sideOf,
  speedOf,
  squareOf,
  toBase,
  unitById,
} from "./units";
import { formatValue } from "./format";

export interface Value {
  n: number;
  unit?: Unit;
  /** A percentage: `n` is 20 for 20%. */
  pct?: boolean;
  /** Shown in this base (`in hex`). */
  radix?: 2 | 8 | 16;
}

export interface LineResult {
  /** The line's value, when it is a calculation. */
  value?: Value;
  /** The value as text. */
  text?: string;
  /** The variable the line assigns. */
  name?: string;
  /** Where the calculation is in the line (after a list marker or a label). */
  from: number;
  to: number;
  /** The names the calculation reads or assigns, as columns of the line. */
  names: { start: number; end: number }[];
  /** `heading` and `blank` lines end a `sum`. */
  kind: "calc" | "text" | "blank" | "heading";
}

class CalcError extends Error {}

function fail(message: string): never {
  throw new CalcError(message);
}

// ───────────────────────────── Tokens ─────────────────────────────

type Token =
  | { t: "num"; v: number; start: number; end: number }
  | { t: "id"; v: string; start: number; end: number }
  | { t: "cur"; v: string; start: number; end: number }
  | { t: "op"; v: string; start: number; end: number };

const ID_START = /[A-Za-z_°µÀ-ɏ]/;
const ID_PART = /[A-Za-z0-9_°µ²³À-ɏ]/;
const COMPOUND_UNITS = ["km/h", "mi/h", "ft/s", "m/s"];

function tokenize(src: string): Token[] {
  const out: Token[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === " " || c === "\t") {
      i++;
      continue;
    }
    const start = i;
    if (/[0-9]/.test(c) || (c === "." && /[0-9]/.test(src[i + 1] ?? ""))) {
      const radix = /^0[xX][0-9a-fA-F]+/.exec(src.slice(i)) ?? /^0[bB][01]+/.exec(src.slice(i)) ?? /^0[oO][0-7]+/.exec(src.slice(i));
      if (radix) {
        i += radix[0].length;
        out.push({ t: "num", v: Number(radix[0]), start, end: i });
        continue;
      }
      // 1,234,567.89 · 1_000 · 12.5 · .5 · 1e6
      const m = /^(\d{1,3}(,\d{3})+(?!\d)|\d[\d_]*)?(\.\d+)?([eE][+-]?\d+(?![A-Za-z_]))?/.exec(src.slice(i))!;
      i += m[0].length;
      out.push({ t: "num", v: Number(m[0].replace(/[,_]/g, "")), start, end: i });
      continue;
    }
    if (c === "R" && src[i + 1] === "$") {
      i += 2;
      out.push({ t: "cur", v: "BRL", start, end: i });
      continue;
    }
    const currency = currencyOfSymbol(c);
    if (currency) {
      i++;
      out.push({ t: "cur", v: currency, start, end: i });
      continue;
    }
    if (ID_START.test(c)) {
      const compound = COMPOUND_UNITS.find((u) => src.startsWith(u, i) && !ID_PART.test(src[i + u.length] ?? ""));
      if (compound) {
        i += compound.length;
      } else {
        while (i < src.length && ID_PART.test(src[i])) i++;
      }
      out.push({ t: "id", v: src.slice(start, i), start, end: i });
      continue;
    }
    if ("+-*/^(),=%;".includes(c)) {
      i++;
      out.push({ t: "op", v: c === ";" ? "," : c, start, end: i });
      continue;
    }
    if (c === "×" || c === "·") {
      i++;
      out.push({ t: "op", v: "*", start, end: i });
      continue;
    }
    if (c === "÷") {
      i++;
      out.push({ t: "op", v: "/", start, end: i });
      continue;
    }
    if (c === "−" || c === "–") {
      i++;
      out.push({ t: "op", v: "-", start, end: i });
      continue;
    }
    fail(`unexpected ${c}`);
  }
  return out;
}

// ──────────────────────────── Arithmetic ────────────────────────────

const num = (n: number): Value => ({ n });

function convert(value: Value, unit: Unit): Value {
  if (!value.unit) return { n: value.n, unit };
  if (value.unit.cat !== unit.cat) fail(`cannot convert ${value.unit.id} to ${unit.id}`);
  if (value.unit.id === unit.id) return { n: value.n, unit };
  const n = fromBase(toBase(value.n, value.unit), unit);
  if (Number.isNaN(n)) fail("no exchange rate");
  return { n, unit };
}

function add(a: Value, b: Value, sign: 1 | -1): Value {
  if (b.pct && !a.pct) return { ...a, n: a.n * (1 + (sign * b.n) / 100) };
  if (a.pct && !b.pct) fail("a percentage cannot take a number");
  if (a.pct && b.pct) return { n: a.n + sign * b.n, pct: true };
  if (a.unit && b.unit) {
    // As Numi: the result is in the unit written last.
    const left = convert(a, b.unit);
    return { n: left.n + sign * b.n, unit: b.unit };
  }
  return { n: a.n + sign * b.n, unit: a.unit ?? b.unit };
}

function multiply(a: Value, b: Value): Value {
  if (a.pct && b.pct) return { n: (a.n * b.n) / 100, pct: true };
  if (b.pct) return { ...a, n: (a.n * b.n) / 100 };
  if (a.pct) return { ...b, n: (a.n * b.n) / 100 };
  if (a.unit && b.unit) {
    const [x, y] = [a.unit.cat, b.unit.cat];
    if (x === "length" && y === "length") {
      const unit = squareOf(b.unit);
      const side = sideOf(unit);
      return { n: convert(a, side).n * convert(b, side).n, unit };
    }
    if ((x === "speed" && y === "time") || (x === "time" && y === "speed")) {
      const [speed, time] = x === "speed" ? [a, b] : [b, a];
      const unit = lengthOf(speed.unit!);
      return { n: fromBase(toBase(speed.n, speed.unit!) * toBase(time.n, time.unit!), unit), unit };
    }
    fail(`cannot multiply ${a.unit.id} by ${b.unit.id}`);
  }
  return { n: a.n * b.n, unit: a.unit ?? b.unit };
}

function divide(a: Value, b: Value): Value {
  if (b.pct && a.pct) return num(a.n / b.n);
  if (b.pct) return { ...a, n: a.n / (b.n / 100) };
  if (a.pct) return { n: a.n / b.n, pct: true };
  if (a.unit && b.unit) {
    const [x, y] = [a.unit.cat, b.unit.cat];
    if (x === y) return num(toBase(a.n, a.unit) / toBase(b.n, b.unit));
    if (x === "length" && y === "time") {
      const unit = speedOf(a.unit, b.unit);
      return { n: fromBase(toBase(a.n, a.unit) / toBase(b.n, b.unit), unit), unit };
    }
    if (x === "length" && y === "speed") {
      const unit = unitById("h");
      return { n: fromBase(toBase(a.n, a.unit) / toBase(b.n, b.unit), unit), unit };
    }
    if (x === "area" && y === "length") {
      const unit = sideOf(a.unit);
      return { n: fromBase(toBase(a.n, a.unit) / toBase(b.n, b.unit), unit), unit };
    }
    // A price per something: $90 / 3 h.
    if (x === "currency") return { n: a.n / b.n, unit: a.unit };
    fail(`cannot divide ${a.unit.id} by ${b.unit.id}`);
  }
  if (b.unit) fail(`cannot divide a number by ${b.unit.id}`);
  return { n: a.n / b.n, unit: a.unit };
}

function power(a: Value, b: Value): Value {
  if (b.unit || b.pct) fail("an exponent is a plain number");
  if (a.unit) {
    if (a.unit.cat === "length" && b.n === 2) return multiply(a, a);
    fail("cannot raise a unit to a power");
  }
  return { n: a.n ** b.n, pct: a.pct };
}

function plain(v: Value, what: string): number {
  if (v.unit && v.unit.cat !== "angle") fail(`${what} takes a plain number`);
  return v.pct ? v.n / 100 : v.n;
}

function radians(v: Value): number {
  return v.unit?.cat === "angle" ? toBase(v.n, v.unit) : plain(v, "it");
}

function factorial(n: number): number {
  if (n < 0 || !Number.isInteger(n) || n > 170) fail("factorial of a whole number up to 170");
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}

const MATH: Record<string, (x: number) => number> = {
  sqrt: Math.sqrt,
  cbrt: Math.cbrt,
  ln: Math.log,
  log: Math.log10,
  log2: Math.log2,
  exp: Math.exp,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  fact: factorial,
};
const TRIG: Record<string, (x: number) => number> = { sin: Math.sin, cos: Math.cos, tan: Math.tan };
const KEEP_UNIT: Record<string, (x: number) => number> = {
  abs: Math.abs,
  round: Math.round,
  floor: Math.floor,
  ceil: Math.ceil,
};

function call(name: string, args: Value[]): Value {
  const one = () => (args.length === 1 ? args[0] : fail(`${name} takes one value`));
  if (name in KEEP_UNIT) {
    if (name === "round" && args.length === 2) {
      const scale = 10 ** plain(args[1], "round");
      return { ...args[0], n: Math.round(args[0].n * scale) / scale };
    }
    return { ...one(), n: KEEP_UNIT[name](one().n) };
  }
  if (name in TRIG) {
    // Results a hair off zero (sin(pi)) read as zero.
    const r = TRIG[name](radians(one()));
    return num(Math.abs(r) < 1e-15 ? 0 : r);
  }
  if (name in MATH) return num(MATH[name](plain(one(), name)));
  if (name === "min" || name === "max") {
    if (!args.length) fail(`${name} takes values`);
    return args.reduce((best, v) => {
      const same = best.unit && v.unit ? convert(v, best.unit) : v;
      return (name === "min" ? same.n < best.n : same.n > best.n) ? { ...best, n: same.n, unit: best.unit ?? v.unit } : best;
    });
  }
  return fail(`unknown function ${name}`);
}

const FUNCTIONS = new Set([...Object.keys(MATH), ...Object.keys(TRIG), ...Object.keys(KEEP_UNIT), "min", "max"]);
const CONSTANTS: Record<string, number> = { pi: Math.PI, π: Math.PI, tau: Math.PI * 2, e: Math.E };
const SCALES: Record<string, number> = { thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12 };
const CONVERT_WORDS = new Set(["in", "to", "as", "into"]);
const RADIX_WORDS: Record<string, 2 | 8 | 16> = { hex: 16, bin: 2, binary: 2, oct: 8, octal: 8 };

// ───────────────────────────── Parser ─────────────────────────────

export interface Scope {
  vars: Map<string, Value>;
  rates: Rates | null;
  /** The results above the line, nearest first, up to a blank line or a heading. */
  above: () => Value[];
  /** The nearest result above the line. */
  previous: () => Value | undefined;
}

class Parser {
  private pos = 0;
  readonly names: { start: number; end: number }[] = [];

  constructor(
    private readonly tokens: Token[],
    private readonly scope: Scope,
    /** Whether `in` after a plain number is inches (else the conversion word). */
    private readonly inches: boolean,
  ) {}

  private peek(offset = 0): Token | undefined {
    return this.tokens[this.pos + offset];
  }

  private isOp(v: string, offset = 0): boolean {
    const t = this.peek(offset);
    return t?.t === "op" && t.v === v;
  }

  private isWord(v: string, offset = 0): boolean {
    const t = this.peek(offset);
    return t?.t === "id" && t.v.toLowerCase() === v;
  }

  private eat(v: string): boolean {
    if (this.isOp(v)) {
      this.pos++;
      return true;
    }
    return false;
  }

  private eatWord(v: string): boolean {
    if (this.isWord(v)) {
      this.pos++;
      return true;
    }
    return false;
  }

  parseLine(): Value {
    const value = this.conversion();
    if (this.pos < this.tokens.length) fail("unexpected input");
    return value;
  }

  /** The unit the next tokens name, consumed. */
  private unit(): Unit | undefined {
    const t = this.peek();
    if (t?.t === "cur") {
      this.pos++;
      return currencyUnit(t.v, this.scope.rates);
    }
    if (t?.t !== "id") return undefined;
    // "sq m", "square feet"
    if ((t.v === "sq" || t.v === "square") && this.peek(1)?.t === "id") {
      const side = findUnit((this.peek(1) as { v: string }).v, this.scope.rates);
      if (side?.cat === "length") {
        this.pos += 2;
        return squareOf(side);
      }
    }
    const unit = findUnit(t.v, this.scope.rates);
    if (unit) this.pos++;
    return unit;
  }

  private conversion(): Value {
    let value = this.additive();
    for (;;) {
      const t = this.peek();
      if (t?.t !== "id" || !CONVERT_WORDS.has(t.v.toLowerCase())) return value;
      const mark = this.pos;
      this.pos++;
      // 30 as % of 120 · 30 as a % of 120
      if (t.v.toLowerCase() === "as") {
        this.eatWord("a");
        if (this.eat("%")) {
          if (this.eatWord("of")) {
            const whole = this.additive();
            value = { n: divide(value, whole).n * 100, pct: true };
          } else {
            value = { n: plain(value, "%") * 100, pct: true };
          }
          continue;
        }
      }
      if (this.eat("%")) {
        value = { n: plain(value, "%") * 100, pct: true };
        continue;
      }
      const word = this.peek();
      if (word?.t === "id" && word.v.toLowerCase() in RADIX_WORDS) {
        this.pos++;
        value = { n: plain(value, word.v), radix: RADIX_WORDS[word.v.toLowerCase()] };
        continue;
      }
      const unit = this.unit();
      if (!unit) {
        this.pos = mark;
        return value;
      }
      value = convert(value, unit);
    }
  }

  private additive(): Value {
    let left = this.multiplicative();
    for (;;) {
      if (this.eat("+") || this.eatWord("plus")) left = add(left, this.multiplicative(), 1);
      else if (this.eat("-") || this.eatWord("minus")) left = add(left, this.multiplicative(), -1);
      else return left;
    }
  }

  private multiplicative(): Value {
    let left = this.unary();
    for (;;) {
      if (this.eat("*") || this.eatWord("times")) {
        left = multiply(left, this.unary());
      } else if (this.isWord("multiplied") && this.isWord("by", 1)) {
        this.pos += 2;
        left = multiply(left, this.unary());
      } else if (this.eat("/")) {
        left = divide(left, this.unary());
      } else if (this.isWord("divided") && this.isWord("by", 1)) {
        this.pos += 2;
        left = divide(left, this.unary());
      } else if (this.eatWord("mod")) {
        const right = this.unary();
        left = { n: left.n % plain(right, "mod"), unit: left.unit };
      } else if (left.pct && this.isWord("of")) {
        // 20% of 80
        this.pos++;
        left = multiply(this.unary(), left);
      } else if (left.pct && this.isWord("on")) {
        // 20% on 80: 96
        this.pos++;
        left = add(this.unary(), left, 1);
      } else if (left.pct && this.isWord("off")) {
        // 20% off 80: 64
        this.pos++;
        left = add(this.unary(), left, -1);
      } else {
        return left;
      }
    }
  }

  private unary(): Value {
    if (this.eat("-")) {
      const v = this.unary();
      return { ...v, n: -v.n };
    }
    if (this.eat("+")) return this.unary();
    const base = this.postfix();
    if (this.eat("^")) return power(base, this.unary());
    return base;
  }

  /** A value and what follows it directly: a unit, %, a scale word. */
  private postfix(): Value {
    let value = this.primary();
    for (;;) {
      const t = this.peek();
      if (!t) return value;
      if (t.t === "op" && t.v === "%" && !value.pct && !value.unit) {
        this.pos++;
        value = { n: value.n, pct: true };
        continue;
      }
      if (t.t === "op" && t.v === "^" && value.unit?.cat === "length" && this.peek(1)?.t === "num" && (this.peek(1) as { v: number }).v === 2) {
        // 5 m^2
        this.pos += 2;
        value = { n: value.n, unit: squareOf(value.unit) };
        continue;
      }
      if (t.t === "num" && value.unit && this.peek(-1)?.t === "id") {
        // 5 ft 3 in · 1 h 30 min: a smaller part of the same kind follows.
        const after = this.peek(1);
        const part = after?.t === "id" ? findUnit(after.v, this.scope.rates) : undefined;
        const whole = value.unit;
        if (part && part.cat === whole.cat && part.cat !== "currency" && part.factor < whole.factor) {
          this.pos += 2;
          value = convert(add(value, { n: t.v, unit: part }, 1), whole);
          continue;
        }
        return value;
      }
      if (t.t !== "id" || value.unit || value.pct) return value;
      const lower = t.v.toLowerCase();
      const before = this.peek(-1);
      const attached = before?.t === "num" && before.end === t.start;
      if ((t.v === "k" && attached) || t.v === "M" || lower in SCALES) {
        this.pos++;
        value = num(value.n * (t.v === "k" ? 1e3 : t.v === "M" ? 1e6 : SCALES[lower]));
        continue;
      }
      if (lower === "in" && !this.inches) return value;
      if (CONVERT_WORDS.has(lower) && lower !== "in") return value;
      const unit = this.unit();
      if (!unit) return value;
      value = { n: value.n, unit };
    }
  }

  private primary(): Value {
    const t = this.peek();
    if (!t) fail("unexpected end");
    if (t.t === "num") {
      this.pos++;
      return num(t.v);
    }
    if (t.t === "cur") {
      // $20 · €1,200.50
      this.pos++;
      const amount = this.peek();
      if (amount?.t !== "num") fail("a currency symbol comes before an amount");
      this.pos++;
      let n = amount.v;
      const scale = this.peek();
      if (scale?.t === "id" && ((scale.v === "k" && scale.start === amount.end) || scale.v === "M" || scale.v.toLowerCase() in SCALES)) {
        this.pos++;
        n *= scale.v === "k" ? 1e3 : scale.v === "M" ? 1e6 : SCALES[scale.v.toLowerCase()];
      }
      return { n, unit: currencyUnit(t.v, this.scope.rates) };
    }
    if (t.t === "op" && t.v === "(") {
      this.pos++;
      const value = this.conversion();
      if (!this.eat(")")) fail("missing )");
      return value;
    }
    if (t.t === "id") {
      const lower = t.v.toLowerCase();
      if (FUNCTIONS.has(lower) && this.isOp("(", 1) && !this.scope.vars.has(t.v)) {
        this.pos += 2;
        const args: Value[] = [];
        if (!this.eat(")")) {
          do args.push(this.conversion());
          while (this.eat(","));
          if (!this.eat(")")) fail("missing )");
        }
        return call(lower, args);
      }
      const variable = this.scope.vars.get(t.v);
      if (variable) {
        this.pos++;
        this.names.push({ start: t.start, end: t.end });
        return variable;
      }
      if (lower === "prev" || lower === "previous") {
        this.pos++;
        return this.scope.previous() ?? fail("nothing above");
      }
      if (lower === "sum" || lower === "total") {
        this.pos++;
        const above = this.scope.above();
        if (!above.length) fail("nothing above");
        // Added from the top down, so the result is in the last line's unit.
        return above.reduceRight((acc, v) => add(acc, v, 1));
      }
      if (lower === "avg" || lower === "average") {
        this.pos++;
        const above = this.scope.above();
        if (!above.length) fail("nothing above");
        const total = above.reduceRight((acc, v) => add(acc, v, 1));
        return { ...total, n: total.n / above.length };
      }
      if (t.v in CONSTANTS) {
        this.pos++;
        return num(CONSTANTS[t.v]);
      }
    }
    return fail("not a value");
  }
}

function parse(tokens: Token[], scope: Scope): { value: Value; names: { start: number; end: number }[] } {
  let error: unknown;
  // `in` is both inches and the conversion word: try the first reading, then the other.
  for (const inches of [true, false]) {
    const parser = new Parser(tokens, scope, inches);
    try {
      return { value: parser.parseLine(), names: parser.names };
    } catch (e) {
      if (!(e instanceof CalcError)) throw e;
      error ??= e;
    }
  }
  throw error;
}

// ───────────────────────────── Lines ─────────────────────────────

const LIST_MARKER = /^(\s*)(?:[-*+]\s+(?:\[[ xX]\]\s+)?|\d+[.)]\s+|>\s*)/;
const LABEL = /^([^:=()]{1,40}?):(?:\s+|$)/;
const ASSIGN = /^\s*([A-Za-z_À-ɏ][A-Za-z0-9_À-ɏ]*)\s*=(?!=)/;

function evaluateLine(line: string, scope: Scope): LineResult {
  if (!line.trim()) return { kind: "blank", from: 0, to: 0, names: [] };
  if (/^\s*#{1,6}(\s|$)/.test(line)) return { kind: "heading", from: 0, to: 0, names: [] };

  let from = LIST_MARKER.exec(line)?.[0].length ?? 0;
  let to = line.length;
  const comment = line.indexOf("//", from);
  if (comment >= 0) to = comment;
  const label = LABEL.exec(line.slice(from, to));
  if (label && /[A-Za-zÀ-ɏ]/.test(label[1])) from += label[0].length;
  while (from < to && /\s/.test(line[from])) from++;
  while (to > from && /\s/.test(line[to - 1])) to--;

  const text: LineResult = { kind: "text", from, to, names: [] };
  if (from >= to) return text;

  let source = line.slice(from, to);
  let offset = from;
  let name: string | undefined;
  const names: { start: number; end: number }[] = [];
  const assign = ASSIGN.exec(source);
  if (assign) {
    name = assign[1];
    const start = offset + assign[0].indexOf(name);
    names.push({ start, end: start + name.length });
    offset += assign[0].length;
    source = source.slice(assign[0].length);
  }

  try {
    const tokens = tokenize(source);
    if (!tokens.length) return text;
    const parsed = parse(tokens, scope);
    const value = parsed.value;
    if (Number.isNaN(value.n)) return text;
    for (const n of parsed.names) names.push({ start: n.start + offset, end: n.end + offset });
    if (name) scope.vars.set(name, value);
    return { kind: "calc", value, text: formatValue(value), name, from, to, names };
  } catch (e) {
    if (e instanceof CalcError) return text;
    throw e;
  }
}

/** Evaluates a note: one result per line of `text`. */
export function evaluate(text: string, rates: Rates | null = null): LineResult[] {
  const lines = text.split("\n");
  const results: LineResult[] = [];
  const vars = new Map<string, Value>();
  for (let i = 0; i < lines.length; i++) {
    const scope: Scope = {
      vars,
      rates,
      above: () => {
        const out: Value[] = [];
        for (let j = i - 1; j >= 0; j--) {
          const r = results[j];
          if (r.kind === "blank" || r.kind === "heading") break;
          if (r.value) out.push(r.value);
        }
        return out;
      },
      previous: () => {
        for (let j = i - 1; j >= 0; j--) if (results[j].value) return results[j].value;
        return undefined;
      },
    };
    results.push(evaluateLine(lines[i], scope));
  }
  return results;
}
