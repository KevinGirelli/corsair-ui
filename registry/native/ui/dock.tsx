import {
  Children,
  isValidElement,
  useContext,
  createContext,
  type ReactElement,
  type ReactNode,
} from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme, withAlpha } from "@/registry/native/lib/theme";
import { Text } from "@/registry/native/ui/text";

/** How far the centre mark rises above the bar. The dock reserves this space. */
const LIFT = 28;
const BAR = 64;
const MARK = 64;

interface DockProps {
  /** The `value` of the selected destination. */
  value: string;
  onValueChange: (value: string) => void;
  children: ReactNode;
}

interface DockItemProps {
  value: string;
  label: string;
  children?: ReactNode;
}

interface DockMarkProps {
  value: string;
  label: string;
  children: ReactNode;
}

const ToneContext = createContext<string | undefined>(undefined);

/**
 * The colour for an icon drawn inside an item: `foreground` while its
 * destination is selected, `mutedForeground` otherwise.
 */
function useDockTone(): string | undefined {
  return useContext(ToneContext);
}

/**
 * A bottom bar of destinations with one raised centre mark. Destinations only:
 * the mark is a place, the same as the items beside it. `colors.ring` paints
 * the pill behind the selected icon and the selected mark; labels and icons
 * keep the theme's text colours, so they are readable with any ring. The bar
 * needs no label: each item names itself.
 *
 * @example
 * <Dock value={tab} onValueChange={setTab}>
 *   <DockItem value="home" label="Home" />
 *   <DockMark value="play" label="Play"><Mark /></DockMark>
 *   <DockItem value="you" label="You" />
 * </Dock>
 */
function Dock({ value, onValueChange, children }: DockProps) {
  const { colors, font, radius } = useTheme();
  const insets = useSafeAreaInsets();
  const items = Children.toArray(children).filter(isDockChild);

  return (
    <View style={{ paddingTop: LIFT }}>
      <View
        style={[
          styles.bar,
          {
            top: LIFT,
            backgroundColor: colors.card,
            borderTopLeftRadius: radius.xl + 10,
            borderTopRightRadius: radius.xl + 10,
          },
        ]}
      />
      <View role="tablist" style={[styles.row, { paddingBottom: insets.bottom }]}>
        {items.map((item) => {
          const selected = item.props.value === value;
          const mark = item.type === DockMark;
          const tone = selected ? colors.foreground : colors.mutedForeground;
          // A layer's opacity, not withAlpha: it works with every colour format.
          const tint = { backgroundColor: colors.ring, opacity: 0.22, borderRadius: radius.full };
          return (
            <Pressable
              key={item.props.value}
              role="tab"
              aria-label={item.props.label}
              aria-selected={selected}
              onPress={() => onValueChange(item.props.value)}
              style={mark ? styles.markTab : styles.tab}
            >
              {mark ? (
                <View
                  style={[
                    styles.mark,
                    {
                      borderColor: selected ? colors.ring : withAlpha(colors.ring, 0.4),
                      // Opaque under the tint, so the bar's edge never shows through.
                      backgroundColor: selected ? colors.card : colors.background,
                    },
                  ]}
                >
                  {selected ? <View style={[StyleSheet.absoluteFill, tint]} /> : null}
                  <View style={[StyleSheet.absoluteFill, styles.markContent]}>
                    {item.props.children}
                  </View>
                </View>
              ) : Children.toArray(item.props.children).length > 0 ? (
                <View>
                  {selected ? <View style={[styles.pill, tint]} /> : null}
                  <View style={styles.icon}>
                    <ToneContext.Provider value={tone}>{item.props.children}</ToneContext.Provider>
                  </View>
                </View>
              ) : null}
              <Text variant="small" style={{ color: tone, ...font(selected ? "bold" : "medium") }}>
                {item.props.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function DockItem(_props: DockItemProps) {
  return null;
}

function DockMark(_props: DockMarkProps) {
  return null;
}

function isDockChild(node: ReactNode): node is ReactElement<DockItemProps> {
  return isValidElement<DockItemProps>(node) && (node.type === DockItem || node.type === DockMark);
}

const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    right: 0,
    bottom: 0,
    left: 0,
  },
  row: {
    flexDirection: "row",
  },
  tab: {
    flex: 1,
    height: BAR,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  /** The tab's own layout, for an item with more than one child. */
  icon: {
    alignItems: "center",
    gap: 2,
  },
  /** Around the icon without taking space, so the label stays where it is. */
  pill: {
    position: "absolute",
    top: -2,
    right: -16,
    bottom: -2,
    left: -16,
  },
  markTab: {
    flex: 1,
    height: BAR,
    marginTop: -LIFT,
    alignItems: "center",
  },
  mark: {
    width: MARK,
    height: MARK,
    borderRadius: MARK / 2,
    borderWidth: 2,
  },
  /** Fills the mark, so a drawing sized in percentages or with `flex` keeps its size. */
  markContent: {
    alignItems: "center",
    justifyContent: "center",
  },
});

export {
  Dock,
  DockItem,
  DockMark,
  useDockTone,
  type DockItemProps,
  type DockMarkProps,
  type DockProps,
};
