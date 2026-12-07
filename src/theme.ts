// The app's appearance: the system's, or the user's choice of light or dark,
// kept in the app's storage.

import { setColorScheme, signal, Storage } from "nsh";

export type Appearance = "system" | "light" | "dark";

const KEY = "tabua.appearance.v1";

/** What the user chose; `system` follows the device. */
export const appearance = signal<Appearance>("system");

export async function loadAppearance(): Promise<void> {
  const stored = await Storage.getItem(KEY).catch(() => null);
  if (stored === "light" || stored === "dark") {
    appearance.set(stored);
    setColorScheme(stored);
  }
}

export function setAppearance(choice: Appearance): void {
  appearance.set(choice);
  setColorScheme(choice);
  Storage.setItem(KEY, choice).catch(() => {});
}
