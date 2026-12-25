import { fireEvent, render, screen } from "@testing-library/react-native";
import { useState } from "react";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { themes, ThemeProvider, useTheme } from "@/registry/native/lib/theme";
import { CountUp } from "@/registry/native/ui/count-up";
import { Dock, DockItem, DockMark, useDockTone } from "@/registry/native/ui/dock";
import { Sticker } from "@/registry/native/ui/sticker";
import { Text } from "@/registry/native/ui/text";

const { colors } = themes.light;

function Tone({ name }: { name: string }) {
  return <Text>{`${name} ${useDockTone()}`}</Text>;
}

function DockHarness() {
  const [value, setValue] = useState("home");
  return (
    <SafeAreaProvider>
      <Dock value={value} onValueChange={setValue}>
        <DockItem value="home" label="Home">
          <Tone name="home" />
        </DockItem>
        <DockMark value="play" label="Play">
          <Text>Mark</Text>
        </DockMark>
        <DockItem value="you" label="You">
          <Tone name="you" />
        </DockItem>
      </Dock>
    </SafeAreaProvider>
  );
}

describe("Dock", () => {
  it("selects the pressed destination and paints its label and icon with the foreground", async () => {
    await render(<DockHarness />);
    expect(screen.getByRole("tab", { name: "Home", selected: true })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("tab", { name: "You" }));
    expect(screen.getByRole("tab", { name: "You", selected: true })).toBeOnTheScreen();
    expect(screen.getByText("You")).toHaveStyle({ color: colors.foreground, fontWeight: "700" });
    expect(screen.getByText(`you ${colors.foreground}`)).toBeOnTheScreen();
    expect(screen.getByText("Home")).toHaveStyle({
      color: colors.mutedForeground,
      fontWeight: "500",
    });
    expect(screen.getByText(`home ${colors.mutedForeground}`)).toBeOnTheScreen();
  });

  it("tints the pill with the layer's opacity, so a ring in any format stays see-through", async () => {
    await render(
      <SafeAreaProvider>
        <ThemeProvider ring="hsl(48, 96%, 53%)">
          <Dock value="home" onValueChange={() => {}}>
            <DockItem value="home" label="Home">
              <View testID="icon" />
            </DockItem>
          </Dock>
        </ThemeProvider>
      </SafeAreaProvider>
    );
    expect(screen.getByTestId("icon").parent?.parent?.children[0]).toHaveStyle({
      backgroundColor: "hsl(48, 96%, 53%)",
      opacity: 0.22,
    });
  });

  it("draws no pill when the selected item has no icon", async () => {
    await render(
      <SafeAreaProvider>
        <Dock value="home" onValueChange={() => {}}>
          <DockItem value="home" label="Home">
            {false}
          </DockItem>
        </Dock>
      </SafeAreaProvider>
    );
    expect(screen.getByRole("tab", { name: "Home" }).children).toHaveLength(1);
  });

  it.each(["play", "home"])(
    "gives the mark's drawing the whole mark to size itself against (%s selected)",
    async (value) => {
      await render(
        <SafeAreaProvider>
          <Dock value={value} onValueChange={() => {}}>
            <DockItem value="home" label="Home" />
            <DockMark value="play" label="Play">
              <View testID="logo" style={{ width: "100%", height: "100%" }} />
            </DockMark>
          </Dock>
        </SafeAreaProvider>
      );
      expect(screen.getByTestId("logo").parent).toHaveStyle({
        position: "absolute",
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        alignItems: "center",
        justifyContent: "center",
      });
    }
  );
});

describe("CountUp", () => {
  it("shows the final formatted number when the duration is zero", async () => {
    await render(<CountUp value={12} duration={0} format={(value) => `${value} days`} />);
    expect(screen.getByText("12 days")).toHaveStyle({
      fontSize: 56,
      fontVariant: ["tabular-nums"],
    });
  });
});

describe("Sticker", () => {
  it("draws a dashed tile until it is earned", async () => {
    await render(<Sticker index={2} title="Week" detail="Seven days" progress={0.5} />);
    expect(screen.getByText("#02")).toBeOnTheScreen();
    expect(screen.getByText("Week")).toBeOnTheScreen();
  });
});

describe("display text", () => {
  it("is a large tabular number and is not a heading", async () => {
    await render(<Text variant="display">42</Text>);
    expect(screen.getByText("42")).toHaveStyle({ fontSize: 56, letterSpacing: -1.5 });
    expect(screen.queryByRole("heading", { name: "42" })).toBeNull();
  });
});

function RingName() {
  const { colors } = useTheme();
  return <Text>{colors.ring}</Text>;
}

describe("ring override", () => {
  it("replaces the ring under a provider and leaves the shared theme alone", async () => {
    await render(
      <ThemeProvider ring="#E8B4C4">
        <RingName />
      </ThemeProvider>
    );
    expect(screen.getByText("#E8B4C4")).toBeOnTheScreen();
    expect(themes.light.colors.ring).toBe("#737373");
  });
});
