// Design tokens for IACam Edge AI — dark-first pro-camera palette.
// Sourced from /app/design_guidelines.json.

export const C = {
  surface: "#000000",
  onSurface: "#FFFFFF",
  surface2: "#121212",
  onSurface2: "#E4E4E7",
  surface3: "#1E1E1E",
  onSurface3: "#A1A1AA",
  inverse: "#FFFFFF",
  onInverse: "#000000",

  brand: "#06B6D4",
  onBrand: "#000000",
  brandSoft: "#083344",
  onBrandSoft: "#22D3EE",

  amber: "#F59E0B", // extreme zoom / warnings
  onAmber: "#000000",

  success: "#10B981",
  warning: "#F59E0B",
  error: "#EF4444",
  info: "#3B82F6",

  border: "#27272A",
  borderStrong: "#3F3F46",
  divider: "#27272A",

  scrim: "rgba(0,0,0,0.55)",
  glass: "rgba(18,18,18,0.82)",
  glassLight: "rgba(30,30,30,0.7)",
} as const;

export const S = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const R = {
  sm: 6,
  md: 12,
  lg: 20,
  pill: 999,
} as const;

// Custom fonts loaded in app/_layout.tsx via expo-font.
export const F = {
  // Barlow Condensed → technical metrics (ISO, EV, zoom, fps)
  display: "BarlowCondensed-SemiBold",
  displayBold: "BarlowCondensed-Bold",
  displayMed: "BarlowCondensed-Medium",
  // Barlow → general UI text
  body: "Barlow-Regular",
  med: "Barlow-Medium",
  semi: "Barlow-SemiBold",
} as const;

export const FS = { sm: 12, base: 14, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;
