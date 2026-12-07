<h1 align="center">Tabua</h1>

<p align="center">
  <b>Notes that do the math.</b><br>
  Write the way you think. Every line that is a calculation shows its answer on the right.
</p>

<p align="center">
  macOS &nbsp;·&nbsp; Linux &nbsp;·&nbsp; Android &nbsp;·&nbsp; Web
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/trip-dark.png">
    <img src="docs/screenshots/trip-light.png" width="820" alt="Tabua on macOS: a note planning a trip to Lisbon, with the result of each line in a column on the right">
  </picture>
</p>

Tabua is a notepad and a calculator in one, in the spirit of Numi and Soulver. Notes are plain
Markdown. Give a number a name, add up a list, convert a price to another currency: the result
appears as you type and stays next to the line that made it.

- **Plain text first.** Headings, lists, labels and comments are styled in place. A line that is
  not a calculation is just a line.
- **Names instead of cells.** `rent = 1,250`, then `rent * 12` anywhere below.
- **Units and currencies.** `5 km in mi`, `72 F in C`, `100 EUR in BRL`, with exchange rates
  refreshed twice a day and cached for when you are offline.
- **One press to copy.** Press a result and it is on the clipboard.
- **Yours.** Notes stay on your device. The only request the app makes is for exchange rates.

## A tour of the syntax

| | Write | Get |
| --- | --- | --- |
| Arithmetic | `2 + 2 * 3` &nbsp; `2^10` &nbsp; `10 mod 3` &nbsp; `2 times 3 plus 4` | `8` &nbsp; `1,024` &nbsp; `1` &nbsp; `10` |
| Big numbers | `5k` &nbsp; `2M` &nbsp; `3 million` | `5,000` &nbsp; `2,000,000` &nbsp; `3,000,000` |
| Percentages | `20% of 180` &nbsp; `180 + 15%` &nbsp; `20% off 80` &nbsp; `30 as % of 120` | `36` &nbsp; `207` &nbsp; `64` &nbsp; `25%` |
| Variables | `salary = $6,400` then `22% of salary` | `$1,408.00` |
| Lines above | `total` or `sum`, `avg`, `prev` | adds up the lines since the last heading or blank line |
| Length, mass, volume | `28 km in mi` &nbsp; `5 ft 3 in in cm` &nbsp; `2 * 23 kg in lb` | `17.3984 mi` &nbsp; `160.02 cm` &nbsp; `101.4126 lb` |
| Time and speed | `1 h 30 min + 45 min` &nbsp; `100 km / 2 h` | `135 min` &nbsp; `50 km/h` |
| Temperature, data | `72 F in C` &nbsp; `2.5 GB in MB` | `22.2222°C` &nbsp; `2,500 MB` |
| Currencies | `$20 + $5.50` &nbsp; `100 EUR in BRL` &nbsp; `R$ 50 * 3` | `$25.50` &nbsp; today's rate &nbsp; `R$150.00` |
| Functions | `sqrt(144) + 2^8` &nbsp; `round`, `floor`, `ceil`, `min`, `max`, `sin`, `ln`, `log` ... | `268` |
| Number bases | `255 in hex` &nbsp; `10 in bin` &nbsp; `0xFF + 1` | `0xFF` &nbsp; `0b1010` &nbsp; `256` |

Around the math, a note is Markdown: `#` headings, `-` lists, `- [ ]` tasks, `Label: 1,200` and
`// comments`. A list item or a labelled line can still be a calculation.

## Light and dark

The sidebar's footer picks the appearance: the system's, light or dark.

<p align="center">
  <img src="docs/screenshots/budget-light.png" width="49%" alt="A monthly budget note in the light appearance">
  <img src="docs/screenshots/budget-dark.png" width="49%" alt="The same note in the dark appearance">
</p>

## Install

Each [release](../../releases) carries a package per platform.

| Platform | File | Notes |
| --- | --- | --- |
| macOS | `Tabua-macos-arm64.zip` | Apple silicon. The app is not notarized yet: the first time, allow it in System Settings, Privacy & Security. |
| Linux | `Tabua-linux-x86_64.tar.gz` | Needs GTK 4.14 and WebKitGTK 6 (Ubuntu 24.04 or later): `sudo apt install libgtk-4-1 libwebkitgtk-6.0-4`. Unpack and run `Tabua/Tabua`. |
| Android | `Tabua-android.apk` | Android 8 or later. Install with `adb install`, or open the file on the device. |
| iOS | `Tabua-ios-simulator.zip` | For the simulator only. Devices need a build signed by Apple. |

The web version is a static site: `nsh package --target web` writes it to `.nsh/out/Tabua`.

## Build it yourself

Tabua is written in TSX with [nsh](https://nsh.dev), which draws each platform's native
controls from one codebase. With nsh installed:

```sh
nsh run                        # run on this machine, with hot reload
nsh run --target web           # or android, ios
nsh check                      # type check
nsh test                       # the calculator's tests and the app's, headless
nsh package --target macos     # or linux, android, ios-simulator, web
```

## How it is put together

```text
App.tsx            the window: sidebar and note, or one at a time on a phone
src/engine/        the calculator, with no UI: tokenizer, parser, evaluator, units, formatting
src/markdown.ts    the styling of a note's text: headings, comments, variable names
src/store.ts       the notes, kept in the app's storage
src/rates.ts       exchange rates, from open.er-api.com
src/theme.ts       the appearance: system, light or dark
src/ui/            Sidebar, NoteEditor (the editor and its column of results), shared chrome
```

The editor is nsh's own `Editor`; Tabua measures where each line lands and places its result
beside it, so results stay aligned through wrapped lines and tall headings. Colors come from the
theme's design tokens, plus two of Tabua's own for results and variable names.
