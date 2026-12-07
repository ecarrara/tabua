import { expect, open, test } from "nsh/test";

const RATES = { result: "success", rates: { USD: 1, EUR: 0.8, BRL: 5 } };
const network = { "https://open.er-api.com/v6/latest/USD": { status: 200, body: JSON.stringify(RATES) } };
const note = (text: string) => JSON.stringify([{ id: "a", text, createdAt: 1, updatedAt: 1 }]);

test("a first launch opens the welcome note with its results", async () => {
  const app = await open("./App.tsx", { width: 960, height: 640, platform: "macos", network });
  await app.waitFor("text:$1,900.00");
  expect(app.texts()).toContain("Welcome to Tabua");
  // The rates arrived: the conversion has a result.
  await app.waitFor("text:€606.00");
});

test("typing a calculation shows its result, and pressing it copies it", async () => {
  const app = await open("./App.tsx", { width: 960, height: 640, platform: "macos", network, storage: { "tabua.notes.v1": note("") } });
  await app.type("id:editor", "rent = 1,250\nrent * 12");
  await app.waitFor("text:15,000");
  await app.press("id:result:1");
  expect(app.clipboard()).toBe("15,000");
  await app.waitUntil(() => app.storage()["tabua.notes.v1"]?.includes("rent * 12"));
});

test("notes are created, searched and deleted", async () => {
  const app = await open("./App.tsx", { width: 960, height: 640, platform: "macos", network, storage: { "tabua.notes.v1": note("# Groceries\n3 * 4") } });
  await app.waitFor("text:12");
  await app.press("id:New note");
  await app.type("id:editor", "# Travel\n2 * 450");
  await app.waitFor("text:900");
  expect(app.count("text:Travel")).toBe(2); // the list and the title bar

  await app.type("id:Search", "grocer");
  expect(app.shows("id:note:a")).toBe(true);
  expect(app.count("text:Travel")).toBe(1); // the title bar only
  await app.clear("id:Search");

  app.onDialog(() => "Delete");
  await app.press("id:Delete note");
  await app.waitFor("text:Travel", { state: "gone" });
  await app.waitFor("text:# Groceries");
});

test("a phone shows the list and the note one at a time", async () => {
  const app = await open("./App.tsx", { platform: "android", network, storage: { "tabua.notes.v1": note("# Groceries\n3 * 4") } });
  await app.waitFor("text:12");
  expect(app.shows("id:Search")).toBe(false);
  await app.back();
  expect(app.shows("id:Search")).toBe(true);
  expect(app.shows("id:editor")).toBe(false);
  await app.press("id:note:a");
  await app.waitFor("text:12");
});

test("the appearance is chosen in the sidebar and kept", async () => {
  const app = await open("./App.tsx", { width: 960, height: 640, platform: "macos", network, colorScheme: "light" });
  await app.waitFor("id:appearance:dark");
  const light = app.viewStyle("id:app")?.backgroundColor;
  await app.press("id:appearance:dark");
  await app.waitUntil(() => app.viewStyle("id:app")?.backgroundColor !== light);
  expect(app.storage()["tabua.appearance.v1"]).toBe("dark");
  await app.press("id:appearance:light");
  await app.waitUntil(() => app.viewStyle("id:app")?.backgroundColor === light);

  // A stored choice wins over the system's appearance at the next launch.
  const next = await open("./App.tsx", { width: 960, height: 640, platform: "macos", network, colorScheme: "light", storage: { "tabua.appearance.v1": "dark" } });
  await next.waitFor("id:appearance:dark");
  expect(next.viewStyle("id:app")?.backgroundColor).not.toBe(light);
});
