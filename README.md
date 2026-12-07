# Tabua

A notepad that does the math, in the spirit of Numi and Soulver: Markdown notes where every line
that is a calculation shows its result on the right. Built with [nsh](https://nsh.dev) in TSX only,
so one codebase runs on macOS, Linux, Android and the web.

```text
# Trip to Lisbon
flights = 2 * $420                     $840.00
hotel = 5 * $135                       $675.00
- Food: $60 * 5                        $300.00
total                                $1,815.00
total in EUR                         €1,452.00
```

## What a line can be

| | |
| --- | --- |
| Arithmetic | `2 + 2 * 3`, `2^10`, `10 mod 3`, `1,234.5`, `5k`, `2M`, `0xFF`, `2 times 3 plus 4` |
| Percentages | `20% of 80`, `80 + 20%`, `20% off 80`, `30 as % of 120` |
| Variables | `rent = 1,250`, then `rent * 12` |
| Lines above | `sum` / `total`, `avg`, `prev` (up to the nearest blank line or heading) |
| Units | `5 km in mi`, `5 ft 3 in in cm`, `1 h + 30 min`, `100 km / 2 h`, `72 F in C`, `2 GB in MB` |
| Currencies | `$20 + $5.50`, `100 EUR in BRL`, `R$ 50 * 3` (rates fetched daily from open.er-api.com, cached) |
| Functions | `sqrt`, `abs`, `round`, `floor`, `ceil`, `min`, `max`, `sin`, `cos`, `tan`, `ln`, `log`, `exp` |
| Formats | `255 in hex`, `10 in bin`, `0.25 as %` |

Anything else is just text. Headings (`#`), lists (`-`, `1.`, `- [ ]`), labels (`Rent: 1,200`) and
comments (`// ...`) are styled in place; a list item or a labelled line can still be a calculation.
Press a result to copy it. `Cmd/Ctrl+N` makes a new note. The sidebar's footer picks the appearance:
the system's, light or dark.

## Layout

```text
App.tsx                the window: sidebar + note, or one at a time on a phone
src/engine/            the calculator, no UI: engine.ts (lexer, parser, evaluator), units.ts, format.ts
src/markdown.ts        the editor's decorations (headings, comments, variable names)
src/store.ts           the notes, kept in the app's storage
src/rates.ts           exchange rates
src/theme.ts           the appearance: system, light or dark
src/ui/                Sidebar, NoteEditor (editor + aligned results), shared chrome
assets/                icons
```

Colors come from the theme's design tokens (`bg-background`, `bg-sidebar`, `text-muted-foreground`, ...);
`nsh.json` adds two of its own, `result` and `variable`.

## Commands

```sh
nsh run                      # this machine; --target web, android, linux, macos
nsh check                    # type check
nsh test                     # engine tests and app tests, headless
nsh package --target web     # or macos, linux, android
```
