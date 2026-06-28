import React, { createContext, useCallback, useContext, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextProps,
  View,
  ViewStyle,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { C, F, FS, R, S } from "@/src/theme/tokens";

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>["name"];

/* ----------------------------- Text ----------------------------------- */
export function Txt({
  children,
  style,
  mono,
  weight = "regular",
  size = FS.base,
  color = C.onSurface,
  ...rest
}: TextProps & {
  mono?: boolean;
  weight?: "regular" | "medium" | "semi" | "bold";
  size?: number;
  color?: string;
}) {
  const family = mono
    ? weight === "bold"
      ? F.displayBold
      : weight === "medium"
        ? F.displayMed
        : F.display
    : weight === "semi" || weight === "bold"
      ? F.semi
      : weight === "medium"
        ? F.med
        : F.body;
  return (
    <Text {...rest} style={[{ color, fontFamily: family, fontSize: size }, style]}>
      {children}
    </Text>
  );
}

/* ----------------------------- Screen ---------------------------------- */
export function Screen({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[styles.screen, style]}>{children}</View>;
}

/* ----------------------------- Header ---------------------------------- */
export function Header({
  title,
  right,
  onBack,
  subtitle,
}: {
  title: string;
  right?: React.ReactNode;
  onBack?: () => void;
  subtitle?: string;
}) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  return (
    <View style={[styles.header, { paddingTop: insets.top + S.sm }]}>
      <Pressable
        testID="header-back-button"
        hitSlop={12}
        onPress={() => (onBack ? onBack() : router.back())}
        style={styles.headerSide}
      >
        <MaterialCommunityIcons name="chevron-left" size={28} color={C.onSurface} />
      </Pressable>
      <View style={styles.headerCenter}>
        <Txt weight="semi" size={FS.lg}>
          {title}
        </Txt>
        {subtitle ? (
          <Txt size={FS.sm} color={C.onSurface3}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      <View style={[styles.headerSide, { alignItems: "flex-end" }]}>{right}</View>
    </View>
  );
}

/* ----------------------------- IconButton ------------------------------ */
export function IconBtn({
  name,
  onPress,
  size = 22,
  color = C.onSurface,
  active,
  testID,
  bg = true,
}: {
  name: IconName;
  onPress?: () => void;
  size?: number;
  color?: string;
  active?: boolean;
  testID?: string;
  bg?: boolean;
}) {
  return (
    <Pressable
      testID={testID}
      hitSlop={10}
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onPress?.();
      }}
      style={[
        styles.iconBtn,
        bg && styles.iconBtnBg,
        active && { backgroundColor: C.brand },
      ]}
    >
      <MaterialCommunityIcons name={name} size={size} color={active ? C.onBrand : color} />
    </Pressable>
  );
}

/* ----------------------------- Button ---------------------------------- */
export function Button({
  title,
  onPress,
  variant = "primary",
  loading,
  disabled,
  icon,
  testID,
  style,
}: {
  title: string;
  onPress?: () => void;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  loading?: boolean;
  disabled?: boolean;
  icon?: IconName;
  testID?: string;
  style?: ViewStyle;
}) {
  const palette =
    variant === "primary"
      ? { bg: C.brand, fg: C.onBrand }
      : variant === "danger"
        ? { bg: C.error, fg: "#fff" }
        : variant === "secondary"
          ? { bg: C.surface3, fg: C.onSurface }
          : { bg: "transparent", fg: C.brand };
  const isDisabled = disabled || loading;
  return (
    <Pressable
      testID={testID}
      disabled={isDisabled}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onPress?.();
      }}
      style={[
        styles.button,
        { backgroundColor: palette.bg, opacity: isDisabled ? 0.5 : 1 },
        variant === "ghost" && { borderWidth: 0 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.fg} />
      ) : (
        <View style={styles.row}>
          {icon ? (
            <MaterialCommunityIcons
              name={icon}
              size={18}
              color={palette.fg}
              style={{ marginRight: S.sm }}
            />
          ) : null}
          <Txt weight="semi" size={FS.base} color={palette.fg}>
            {title}
          </Txt>
        </View>
      )}
    </Pressable>
  );
}

/* ----------------------------- Card ------------------------------------ */
export function Card({
  children,
  style,
  onPress,
  testID,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
  onPress?: () => void;
  testID?: string;
}) {
  const inner = <View style={[styles.card, style]}>{children}</View>;
  if (onPress)
    return (
      <Pressable testID={testID} onPress={onPress}>
        {inner}
      </Pressable>
    );
  return inner;
}

/* ----------------------------- Row ------------------------------------- */
export function KV({
  label,
  value,
  valueColor = C.onSurface,
  ok,
  testID,
}: {
  label: string;
  value: string;
  valueColor?: string;
  ok?: boolean | null;
  testID?: string;
}) {
  return (
    <View style={styles.kv} testID={testID}>
      <Txt size={FS.base} color={C.onSurface3}>
        {label}
      </Txt>
      <View style={styles.row}>
        <Txt mono weight="medium" size={FS.base} color={valueColor} style={{ marginRight: ok == null ? 0 : S.sm }}>
          {value}
        </Txt>
        {ok === true ? (
          <MaterialCommunityIcons name="check-circle" size={16} color={C.success} />
        ) : ok === false ? (
          <MaterialCommunityIcons name="close-circle" size={16} color={C.onSurface3} />
        ) : null}
      </View>
    </View>
  );
}

/* ----------------------------- NavRow ---------------------------------- */
export function NavRow({
  icon,
  label,
  onPress,
  testID,
  right,
}: {
  icon: IconName;
  label: string;
  onPress?: () => void;
  testID?: string;
  right?: string;
}) {
  return (
    <Pressable testID={testID} onPress={onPress} style={styles.navRow}>
      <MaterialCommunityIcons name={icon} size={22} color={C.onSurface2} />
      <Txt size={FS.base} style={{ flex: 1, marginLeft: S.md }}>
        {label}
      </Txt>
      {right ? (
        <Txt size={FS.sm} color={C.onSurface3} style={{ marginRight: S.xs }}>
          {right}
        </Txt>
      ) : null}
      <MaterialCommunityIcons name="chevron-right" size={22} color={C.onSurface3} />
    </Pressable>
  );
}

/* ----------------------------- ToggleRow ------------------------------- */
export function ToggleRow({
  label,
  desc,
  value,
  onValueChange,
  testID,
}: {
  label: string;
  desc?: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
  testID?: string;
}) {
  return (
    <View style={styles.toggleRow}>
      <View style={{ flex: 1, paddingRight: S.md }}>
        <Txt size={FS.base}>{label}</Txt>
        {desc ? (
          <Txt size={FS.sm} color={C.onSurface3} style={{ marginTop: 2 }}>
            {desc}
          </Txt>
        ) : null}
      </View>
      <Switch
        testID={testID}
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: C.surface3, true: C.brand }}
        thumbColor="#fff"
      />
    </View>
  );
}

/* ----------------------------- ProgressBar ----------------------------- */
export function ProgressBar({ value, color = C.brand }: { value: number; color?: string }) {
  return (
    <View style={styles.progressTrack}>
      <View style={[styles.progressFill, { width: `${Math.max(4, Math.min(100, value))}%`, backgroundColor: color }]} />
    </View>
  );
}

/* ----------------------------- Pill ------------------------------------ */
export function Pill({
  label,
  active,
  accent = C.brand,
  onPress,
  testID,
}: {
  label: string;
  active?: boolean;
  accent?: string;
  onPress?: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      style={[
        styles.pill,
        active && { backgroundColor: accent + "22", borderColor: accent },
      ]}
    >
      <Txt mono size={FS.sm} weight={active ? "semi" : "regular"} color={active ? accent : C.onSurface3}>
        {label}
      </Txt>
    </Pressable>
  );
}

/* ----------------------------- SectionTitle ---------------------------- */
export function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <Txt mono size={FS.sm} weight="semi" color={C.brand} style={styles.sectionTitle}>
      {String(children).toUpperCase()}
    </Txt>
  );
}

/* ----------------------------- EmptyState ------------------------------ */
export function EmptyState({
  icon = "image-off-outline",
  title,
  desc,
  action,
}: {
  icon?: IconName;
  title: string;
  desc?: string;
  action?: React.ReactNode;
}) {
  return (
    <View style={styles.empty}>
      <MaterialCommunityIcons name={icon} size={48} color={C.onSurface3} />
      <Txt weight="semi" size={FS.lg} style={{ marginTop: S.md }}>
        {title}
      </Txt>
      {desc ? (
        <Txt size={FS.base} color={C.onSurface3} style={{ textAlign: "center", marginTop: S.xs, paddingHorizontal: S.xl }}>
          {desc}
        </Txt>
      ) : null}
      {action ? <View style={{ marginTop: S.lg }}>{action}</View> : null}
    </View>
  );
}

/* ----------------------------- Tabs ------------------------------------ */
export function Tabs({
  tabs,
  active,
  onChange,
}: {
  tabs: { key: string; label: string }[];
  active: string;
  onChange: (k: string) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.tabsRow}
    >
      {tabs.map((t) => {
        const isActive = t.key === active;
        return (
          <Pressable
            key={t.key}
            testID={`tab-${t.key}`}
            onPress={() => onChange(t.key)}
            style={styles.tab}
          >
            <Txt
              size={FS.base}
              weight={isActive ? "semi" : "regular"}
              color={isActive ? C.onSurface : C.onSurface3}
            >
              {t.label}
            </Txt>
            <View style={[styles.tabUnderline, isActive && { backgroundColor: C.brand }]} />
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/* ----------------------------- Toast ----------------------------------- */
type ToastType = "info" | "success" | "error";
const ToastCtx = createContext<(msg: string, type?: ToastType) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<{ msg: string; type: ToastType } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((msg: string, type: ToastType = "info") => {
    setToast({ msg, type });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 2800);
  }, []);

  const color =
    toast?.type === "success" ? C.success : toast?.type === "error" ? C.error : C.brand;

  return (
    <ToastCtx.Provider value={show}>
      {children}
      {toast ? (
        <View pointerEvents="none" style={[styles.toastWrap, { bottom: insets.bottom + S.xxl }]}>
          <View style={[styles.toast, { borderColor: color }]}>
            <MaterialCommunityIcons
              name={
                toast.type === "success"
                  ? "check-circle"
                  : toast.type === "error"
                    ? "alert-circle"
                    : "information"
              }
              size={18}
              color={color}
            />
            <Txt size={FS.base} style={{ marginLeft: S.sm, flex: 1 }}>
              {toast.msg}
            </Txt>
          </View>
        </View>
      ) : null}
    </ToastCtx.Provider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.surface },
  row: { flexDirection: "row", alignItems: "center" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: S.md,
    paddingBottom: S.md,
    backgroundColor: C.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.border,
  },
  headerSide: { width: 44, justifyContent: "center" },
  headerCenter: { flex: 1, alignItems: "center" },
  iconBtn: { width: 44, height: 44, borderRadius: R.md, alignItems: "center", justifyContent: "center" },
  iconBtnBg: { backgroundColor: C.glass },
  button: {
    height: 52,
    borderRadius: R.md,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: S.lg,
  },
  card: {
    backgroundColor: C.surface2,
    borderRadius: R.lg,
    padding: S.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
  },
  kv: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: S.sm,
  },
  navRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: S.md,
    paddingHorizontal: S.lg,
    backgroundColor: C.surface2,
    borderRadius: R.md,
    marginBottom: S.sm,
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: S.md,
  },
  progressTrack: {
    height: 6,
    borderRadius: R.pill,
    backgroundColor: C.surface3,
    overflow: "hidden",
  },
  progressFill: { height: 6, borderRadius: R.pill },
  pill: {
    paddingHorizontal: S.md,
    height: 32,
    borderRadius: R.pill,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.surface2,
  },
  sectionTitle: { marginTop: S.lg, marginBottom: S.sm, letterSpacing: 1 },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: S.xxxl },
  tabsRow: { paddingHorizontal: S.lg, gap: S.lg },
  tab: { paddingVertical: S.md, alignItems: "center" },
  tabUnderline: {
    height: 2,
    width: "100%",
    marginTop: S.xs,
    borderRadius: R.pill,
    backgroundColor: "transparent",
  },
  toastWrap: { position: "absolute", left: 0, right: 0, alignItems: "center", paddingHorizontal: S.lg },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.surface2,
    borderRadius: R.md,
    borderWidth: 1,
    paddingVertical: S.md,
    paddingHorizontal: S.lg,
    maxWidth: 420,
  },
});
