// One note: its text in an editor that grows with it, and beside each line
// that is a calculation, its result. Both scroll together in one scroll view,
// so the results never lag behind the text.

import { Clipboard, computed, effect, Scroll, signal, Text, untracked, View, type ScrollRef } from "nsh";
import { Button, Editor, type EditorRef } from "nsh/base";
import { evaluate } from "../engine/engine";
import { decorate, FONT_SIZE, LINE_HEIGHT } from "../markdown";
import { rates } from "../rates";
import { notes, updateNote } from "../store";

/** Where a result goes: beside the first row of its line. */
interface Row {
  line: number;
  top: number;
  height: number;
}

const PADDING_TOP = 14;
const PADDING_BOTTOM = 56;

export function NoteEditor(props: { id: string; compact: boolean }) {
  const id = props.id;
  const text = signal(untracked(() => notes().find((n) => n.id === id)?.text ?? ""));
  const results = computed(() => evaluate(text(), rates()));
  const decorations = computed(() => decorate(text(), results()));
  const rows = signal<Row[]>([]);
  const copied = signal(-1);
  const viewport = signal(0);
  const resultWidth = () => (props.compact ? 148 : 208);
  // The editor is at least as tall as the pane, so a press below the text lands in it.
  const minRows = () => Math.max(3, Math.floor((viewport() - PADDING_TOP - PADDING_BOTTOM) / LINE_HEIGHT));

  let editor: EditorRef | undefined;
  let scroll: ScrollRef | undefined;
  let scrollTop = 0;
  let generation = 0;
  let frame: number | undefined;

  async function measure() {
    if (!editor) return;
    const turn = ++generation;
    const lines: number[] = [];
    untracked(results).forEach((r, line) => r.text && lines.push(line));
    const boxes = await Promise.all(
      lines.map((line) => editor!.rangeBounds({ start: { line, column: 0 }, end: { line, column: 0 } })),
    );
    if (turn !== generation) return;
    const next: Row[] = [];
    boxes.forEach((box, i) => {
      const first = box[0]?.bounds;
      if (first) next.push({ line: lines[i], top: first.origin.y, height: first.size.height });
    });
    rows.set(next);
  }

  /** Measures once the editor has laid the latest text out. */
  function schedule() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(measure);
  }

  effect(() => {
    results();
    schedule();
  });

  /** Keeps the caret in view: the editor does not scroll, the pane around it does. */
  async function revealCaret() {
    const caret = (await editor?.caretBounds())?.bounds;
    const height = untracked(viewport);
    if (!caret || !scroll || !height) return;
    const top = caret.origin.y;
    const bottom = top + caret.size.height;
    const margin = LINE_HEIGHT;
    if (bottom + margin > scrollTop + height) scroll.scrollTo({ y: bottom + margin - height, animated: false });
    else if (top - margin < scrollTop) scroll.scrollTo({ y: Math.max(0, top - margin), animated: false });
  }

  let copyTimer: number | undefined;
  function copy(line: number) {
    const value = untracked(results)[line]?.text;
    if (!value) return;
    Clipboard.writeText(value).catch(() => {});
    copied.set(line);
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => copied.set(-1), 900);
  }

  return (
    <Scroll
      ref={(r) => (scroll = r)}
      class="flex-1"
      testID="note-scroll"
      keyboardShouldPersistTaps="always"
      onLayout={(e) => viewport.set(e.bounds.size.height)}
      onScroll={(e) => (scrollTop = e.offset.y)}
    >
      <View>
        <Editor
          ref={(r) => {
            editor = r;
            schedule();
          }}
          testID="editor"
          accessibilityLabel="Note"
          defaultValue={untracked(text)}
          autoFocus={!untracked(text)}
          softWrap
          lineNumbers={false}
          folding={false}
          indentGuides={false}
          activeLine={false}
          autoClose={false}
          highlighting={false}
          scrollBeyondLastLine={false}
          minRows={minRows()}
          fontSize={FONT_SIZE}
          lineHeight={LINE_HEIGHT}
          decorations={decorations()}
          styles={{
            // The editor draws the caret as tall as the row; scaled, it is about as tall
            // as the text on every row, a heading's taller one included.
            caret: { transform: [{ scaleY: 0.7 }] },
            content: {
              paddingLeft: props.compact ? 16 : 28,
              paddingRight: resultWidth(),
              paddingTop: PADDING_TOP,
              paddingBottom: PADDING_BOTTOM,
            },
          }}
          onChange={(e) => {
            text.set(e.value);
            updateNote(id, e.value);
          }}
          onSelectionChange={() => requestAnimationFrame(revealCaret)}
          onScroll={schedule}
        />
        <Each of={rows()} key={(row) => row.line}>
          {(row) => (
            <Button
              class="absolute right-3 px-2 rounded-md hover:bg-accent active:opacity-60"
              style={{ top: row().top, height: row().height, maxWidth: resultWidth() - 20 }}
              accessibilityLabel={`Copy result ${results()[row().line]?.text ?? ""}`}
              testID={`result:${row().line}`}
              onPress={() => copy(row().line)}
            >
              <Text
                class="font-mono text-result"
                classList={{ "text-muted-foreground": copied() === row().line }}
                style={{ fontSize: FONT_SIZE, lineHeight: row().height, numberOfLines: 1 }}
              >
                {copied() === row().line ? "Copied" : (results()[row().line]?.text ?? "")}
              </Text>
            </Button>
          )}
        </Each>
      </View>
    </Scroll>
  );
}
