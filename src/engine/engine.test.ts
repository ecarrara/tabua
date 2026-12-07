import { expect, test } from "nsh/test";
import { evaluate } from "./engine";

const rates = { USD: 1, EUR: 0.8, BRL: 5, JPY: 150 };

/** The results of `lines`, one text per line (`null` where a line has none). */
function run(...lines: string[]): (string | null)[] {
  return evaluate(lines.join("\n"), rates).map((r) => r.text ?? null);
}

function one(line: string): string | null {
  return run(line)[0];
}

test("arithmetic", () => {
  expect(one("2 + 2 * 3")).toBe("8");
  expect(one("(2 + 2) * 3")).toBe("12");
  expect(one("2^10")).toBe("1,024");
  expect(one("-2^2")).toBe("-4");
  expect(one("1 / 3")).toBe("0.333333");
  expect(one("10 mod 3")).toBe("1");
  expect(one("2 times 3 plus 4")).toBe("10");
  expect(one("100 divided by 4")).toBe("25");
  expect(one("1,234.5 + 0.5")).toBe("1,235");
  expect(one("5k + 2M")).toBe("2,005,000");
  expect(one("0xFF + 1")).toBe("256");
  expect(one("255 in hex")).toBe("0xFF");
  expect(one("sqrt(16) + abs(-3)")).toBe("7");
  expect(one("round(3.14159, 2)")).toBe("3.14");
  expect(one("max(1, 5, 3)")).toBe("5");
  expect(one("sin(90 deg)")).toBe("1");
});

test("percentages", () => {
  expect(one("20% of 80")).toBe("16");
  expect(one("80 + 20%")).toBe("96");
  expect(one("80 - 20%")).toBe("64");
  expect(one("20% off 80")).toBe("64");
  expect(one("20% on 80")).toBe("96");
  expect(one("30 as % of 120")).toBe("25%");
  expect(one("0.25 as %")).toBe("25%");
  expect(one("€1,000 - 15%")).toBe("€850.00");
});

test("units", () => {
  expect(one("5 km in mi")).toBe("3.1069 mi");
  expect(one("5 ft 3 in in cm")).toBe("160.02 cm");
  expect(one("3 in in cm")).toBe("7.62 cm");
  expect(one("1 h + 30 min")).toBe("90 min");
  expect(one("90 min in h")).toBe("1.5 h");
  expect(one("100 km / 2 h")).toBe("50 km/h");
  expect(one("3 m * 4 m")).toBe("12 m²");
  expect(one("20 C in F")).toBe("68°F");
  expect(one("2 GB in MB")).toBe("2,000 MB");
  expect(one("5 kg + 500 g")).toBe("5,500 g");
  expect(one("1 km + 1 kg")).toBeNull();
});

test("currencies", () => {
  expect(one("$20 + $5.50")).toBe("$25.50");
  expect(one("$100 in EUR")).toBe("€80.00");
  expect(one("100 EUR in BRL")).toBe("R$625.00");
  expect(one("R$ 50 * 3")).toBe("R$150.00");
  expect(one("1200 JPY in USD")).toBe("$8.00");
  // Without rates, only a conversion has no result.
  expect(evaluate("$20 + $5", null)[0].text).toBe("$25.00");
  expect(evaluate("$20 in EUR", null)[0].text).toBeUndefined();
});

test("variables and lines above", () => {
  expect(run("x = 5", "y = x * 2 // twice", "x + y")).toEqual(["5", "10", "15"]);
  expect(run("price = $12.50", "4 * price in EUR")).toEqual(["$12.50", "€40.00"]);
  expect(run("tax = 8%", "100 + tax")).toEqual(["8%", "108"]);
  expect(run("10", "20", "sum", "", "5", "total")).toEqual(["10", "20", "30", null, "5", "5"]);
  expect(run("10", "20", "avg")).toEqual(["10", "20", "15"]);
  expect(run("21", "prev * 2")).toEqual(["21", "42"]);
});

test("notes around the math", () => {
  expect(run("# Budget 2026", "Rent: 1,200", "- Food: 450.50", "- [ ] Fun: $80", "buy 5 apples", "// 2 + 2")).toEqual([
    null,
    "1,200",
    "450.5",
    "$80.00",
    null,
    null,
  ]);
});
