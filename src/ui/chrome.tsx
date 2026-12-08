// The small pieces both panes share: the header row and icon buttons.

import { colorScheme, Image, platform, token, View, type ImageAsset, type JSX } from "nsh";
import { Button, TitleBar } from "nsh/base";

/** macOS and Linux draw the app's own title bar; elsewhere the system keeps its own. */
export const OWN_TITLE_BAR = platform.os === "macos" || platform.os === "linux";

/** A pane's header row. On macOS and Linux it is also the window's title bar. */
export function Bar(props: { children?: JSX.Element }) {
  const row = <View class="flex-1 h-12 flex-row items-center gap-1 px-3">{props.children}</View>;
  if (OWN_TITLE_BAR) return <TitleBar class="h-12 border-b border-border">{row}</TitleBar>;
  return <View class="h-12 flex-row border-b border-border">{row}</View>;
}

export function IconButton(props: { icon: ImageAsset; label: string; onPress: () => void; destructive?: boolean }) {
  // `token()` is read again when the appearance changes.
  const tint = () => (colorScheme(), token(props.destructive ? "destructive" : "muted-foreground"));
  return (
    <Button
      class="w-8 h-8 items-center justify-center rounded-md hover:bg-accent active:opacity-60"
      accessibilityLabel={props.label}
      testID={props.label}
      tooltip={props.label}
      hitSlop={6}
      onPress={props.onPress}
    >
      <Image src={props.icon} style={{ width: 16, height: 16, tintColor: tint() }} />
    </Button>
  );
}
