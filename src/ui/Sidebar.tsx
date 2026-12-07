// The list of notes: newest first, filtered by the search field.

import { computed, Scroll, signal, Text, View } from "nsh";
import { Button, Input } from "nsh/base";
import plus from "../../assets/plus.svg";
import { appearance, setAppearance, type Appearance } from "../theme";
import { createNote, previewOf, selectedId, selectNote, sortedNotes, titleOf } from "../store";
import { Bar, IconButton } from "./chrome";

function when(time: number): string {
  const date = new Date(time);
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  if (sameDay) return `${date.getHours()}:${String(date.getMinutes()).padStart(2, "0")}`;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const year = date.getFullYear() === now.getFullYear() ? "" : ` ${date.getFullYear()}`;
  return `${months[date.getMonth()]} ${date.getDate()}${year}`;
}

const APPEARANCES: { id: Appearance; label: string }[] = [
  { id: "system", label: "Auto" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

/** Light, dark, or whichever the system shows. */
function AppearancePicker() {
  return (
    <View class="flex-row p-0.5 gap-0.5 rounded-lg bg-sidebar-accent" role="radiogroup" accessibilityLabel="Appearance">
      <Each of={APPEARANCES}>
        {(option) => (
          <Button
            class="flex-1 h-7 items-center justify-center rounded-md active:opacity-70 selected:bg-background"
            role="radio"
            selected={appearance() === option().id}
            testID={`appearance:${option().id}`}
            onPress={() => setAppearance(option().id)}
          >
            <Text
              class="text-xs font-medium text-muted-foreground"
              classList={{ "text-foreground": appearance() === option().id }}
            >
              {option().label}
            </Text>
          </Button>
        )}
      </Each>
    </View>
  );
}

export function Sidebar(props: { onOpen: () => void }) {
  const query = signal("");
  const shown = computed(() => {
    const q = query().trim().toLowerCase();
    return q ? sortedNotes().filter((n) => n.text.toLowerCase().includes(q)) : sortedNotes();
  });

  return (
    <View class="flex-1 bg-sidebar">
      <Bar>
        <View class="flex-1" />
        <IconButton
          icon={plus}
          label="New note"
          onPress={() => {
            createNote();
            props.onOpen();
          }}
        />
      </Bar>
      <View class="px-3 pt-3 pb-1">
        <Input
          class="h-8 px-2.5 rounded-md bg-background border border-sidebar-border text-sm text-foreground"
          placeholder="Search"
          testID="Search"
          autoCapitalize="none"
          autoCorrect={false}
          value={query()}
          onChange={(e) => query.set(e.value)}
        />
      </View>
      <Scroll class="flex-1">
        <View class="p-2 gap-0.5">
          <Each of={shown()} key={(n) => n.id}>
            {(note) => (
              <Button
                class="px-2.5 py-2 rounded-md hover:bg-sidebar-accent active:opacity-70 selected:bg-sidebar-accent"
                selected={selectedId() === note().id}
                testID={`note:${note().id}`}
                onPress={() => {
                  selectNote(note().id);
                  props.onOpen();
                }}
              >
                <Text class="text-sm font-medium text-sidebar-foreground" style={{ numberOfLines: 1 }}>
                  {titleOf(note().text)}
                </Text>
                <View class="flex-row gap-1.5 mt-0.5">
                  <Text class="text-xs text-muted-foreground">{when(note().updatedAt)}</Text>
                  <Text class="flex-1 text-xs text-muted-foreground/70" style={{ numberOfLines: 1 }}>
                    {previewOf(note().text)}
                  </Text>
                </View>
              </Button>
            )}
          </Each>
          <If when={!shown().length}>
            <Text class="px-2.5 py-6 text-sm text-center text-muted-foreground">
              {query().trim() ? "No notes match" : "No notes yet"}
            </Text>
          </If>
        </View>
      </Scroll>
      <View class="p-3 border-t border-sidebar-border">
        <AppearancePicker />
      </View>
    </View>
  );
}
