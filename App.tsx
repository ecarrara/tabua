import { horizontalSizeClass, keymap, mount, platform, signal, Text, View } from "nsh";
import { AlertDialog, Button } from "nsh/base";
import { Window } from "nsh/desktop";
import { BackHandler } from "nsh/mobile";
import back from "./assets/back.svg";
import sidebar from "./assets/sidebar.svg";
import trash from "./assets/trash.svg";
import { loadRates } from "./src/rates";
import { createNote, deleteNote, loadNotes, ready, selectedId, selectedNote, titleOf } from "./src/store";
import { loadAppearance } from "./src/theme";
import { Bar, IconButton, OWN_TITLE_BAR } from "./src/ui/chrome";
import { NoteEditor } from "./src/ui/NoteEditor";
import { Sidebar } from "./src/ui/Sidebar";

// The appearance first, so the app never shows in the wrong one.
loadAppearance().then(loadNotes);
loadRates();

async function confirmDelete() {
  const note = selectedNote();
  if (!note) return;
  const { action } = await AlertDialog.show({
    title: "Delete this note?",
    description: `"${titleOf(note.text)}" will be deleted. This cannot be undone.`,
    actions: [
      { id: "cancel", label: "Cancel", role: "cancel" },
      { id: "delete", label: "Delete", role: "destructive" },
    ],
  });
  if (action === "delete") deleteNote(note.id);
}

function App() {
  // A phone shows one pane at a time; a wider window shows both.
  const compact = () => horizontalSizeClass() === "compact";
  const sidebarOpen = signal(true);
  const listShown = signal(false);
  const showSidebar = () => (compact() ? listShown() : sidebarOpen());
  const showNote = () => !compact() || !listShown();

  keymap.bind("mod+n", () => {
    createNote();
    listShown.set(false);
  }, { when: "always" });

  if (platform.os === "android") {
    // Back from a note goes to the list; from the list it leaves the app.
    BackHandler.on("press", () => {
      if (!compact() || listShown()) return false;
      listShown.set(true);
      return true;
    });
  }

  return (
    <View
      class="flex-1 flex-row bg-background"
      testID="app"
      style={{
        paddingTop: "env(safe-area-inset-top)",
        paddingRight: "env(safe-area-inset-right)",
        paddingBottom: "env(safe-area-inset-bottom)",
        paddingLeft: "env(safe-area-inset-left)",
      }}
    >
      <If when={ready() && showSidebar()}>
        <View
          class="border-sidebar-border"
          classList={{ "flex-1": compact(), "border-r": !compact() }}
          style={{ width: compact() ? undefined : 264 }}
        >
          <Sidebar onOpen={() => listShown.set(false)} />
        </View>
      </If>
      <If when={ready() && showNote()}>
        <View class="flex-1">
          <Bar>
            <If
              when={compact()}
              else={<IconButton icon={sidebar} label="Toggle sidebar" onPress={() => sidebarOpen.update((v) => !v)} />}
            >
              <IconButton icon={back} label="Notes" onPress={() => listShown.set(true)} />
            </If>
            <Text class="flex-1 px-2 text-sm font-medium text-center text-foreground" style={{ numberOfLines: 1 }}>
              {selectedNote() ? titleOf(selectedNote()!.text) : "Tabua"}
            </Text>
            <If when={selectedNote()} else={<View class="w-8" />}>
              <IconButton icon={trash} label="Delete note" onPress={confirmDelete} />
            </If>
          </Bar>
          <If
            when={selectedId()}
            else={
              <View class="flex-1 items-center justify-center gap-3">
                <Text class="text-sm text-muted-foreground">No note selected</Text>
                <Button
                  class="px-3 h-8 justify-center rounded-md bg-primary active:opacity-80"
                  testID="Create note"
                  onPress={() => createNote()}
                >
                  <Text class="text-sm font-medium text-primary-foreground">New note</Text>
                </Button>
              </View>
            }
          >
            {/* Keyed by the note, so each note gets an editor (and an undo history) of its own. */}
            <Each of={selectedId() ? [selectedId()!] : []}>{(id) => <NoteEditor id={id()} compact={compact()} />}</Each>
          </If>
        </View>
      </If>
    </View>
  );
}

mount(() => (
  <Window
    id="main"
    title="Tabua"
    titleBar={OWN_TITLE_BAR ? { style: "hidden" } : undefined}
    defaultSize={{ width: 960, height: 640 }}
    restoreBounds
  >
    {App}
  </Window>
));
