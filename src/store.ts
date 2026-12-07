// The notes: kept in the app's storage, which every platform has.

import { computed, signal, Storage } from "nsh";

export interface Note {
  id: string;
  text: string;
  createdAt: number;
  updatedAt: number;
}

const KEY = "tabua.notes.v1";
const SELECTED_KEY = "tabua.selected.v1";

const WELCOME = `# Welcome to Tabua

Notes that do the math. Write anything: a line that is a calculation shows its result on the right.

## Trip to Lisbon
flights = 2 * $420
hotel = 5 * $135
- Food: $60 * 5
- Museums: $85
total

per_person = (flights + hotel) / 2
per_person in EUR

## Things it understands
20% of 180
180 + 15%
30 as % of 120
5 km in mi
1 h 30 min + 45 min
72 F in C
2.5 GB in MB
sqrt(144) + 2^8
255 in hex

// Lines starting with // are comments.
// Press a result to copy it.
`;

export const notes = signal<Note[]>([]);
export const selectedId = signal<string | null>(null);
/** The notes were read from storage. */
export const ready = signal(false);

export const sortedNotes = computed(() => [...notes()].sort((a, b) => b.updatedAt - a.updatedAt));
export const selectedNote = computed(() => notes().find((n) => n.id === selectedId()) ?? null);

/** A note's title: its first line with text, without its Markdown marks. */
export function titleOf(text: string): string {
  for (const line of text.split("\n")) {
    const title = line.replace(/^\s*(#{1,6}\s+|[-*+]\s+(\[[ xX]\]\s+)?|>\s*|\/\/\s*)/, "").trim();
    if (title) return title;
  }
  return "New note";
}

/** The line after the title, for the list. */
export function previewOf(text: string): string {
  const lines = text.split("\n").filter((l) => l.trim());
  return lines[1]?.replace(/^\s*#{1,6}\s+/, "").trim() ?? "";
}

let saveTimer: number | undefined;

function save(): void {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    Storage.setItem(KEY, JSON.stringify(notes())).catch((e) => console.warn("could not save notes", e));
  }, 250);
}

function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export async function loadNotes(): Promise<void> {
  let list: Note[] = [];
  try {
    const stored = await Storage.getItem(KEY);
    if (stored) list = JSON.parse(stored) as Note[];
  } catch (e) {
    console.warn("could not read notes", e);
  }
  if (!list.length) {
    const now = Date.now();
    list = [{ id: newId(), text: WELCOME, createdAt: now, updatedAt: now }];
  }
  notes.set(list);
  const last = await Storage.getItem(SELECTED_KEY).catch(() => null);
  const newest = [...list].sort((a, b) => b.updatedAt - a.updatedAt)[0];
  selectedId.set(list.some((n) => n.id === last) ? last : newest.id);
  ready.set(true);
}

export function selectNote(id: string): void {
  selectedId.set(id);
  Storage.setItem(SELECTED_KEY, id).catch(() => {});
}

export function createNote(): Note {
  const now = Date.now();
  const note: Note = { id: newId(), text: "", createdAt: now, updatedAt: now };
  notes.update((list) => [note, ...list]);
  selectNote(note.id);
  save();
  return note;
}

export function updateNote(id: string, text: string): void {
  notes.update((list) => list.map((n) => (n.id === id && n.text !== text ? { ...n, text, updatedAt: Date.now() } : n)));
  save();
}

export function deleteNote(id: string): void {
  const rest = notes().filter((n) => n.id !== id);
  notes.set(rest);
  if (selectedId() === id) {
    const next = [...rest].sort((a, b) => b.updatedAt - a.updatedAt)[0];
    if (next) selectNote(next.id);
    else selectedId.set(null);
  }
  save();
}
