// Helpers for the permission UX contract: contextual requests + a Settings
// fallback when the user has permanently blocked a permission.

import { Linking } from "react-native";

export function openAppSettings() {
  Linking.openSettings().catch(() => {});
}

export type PermStatus = "granted" | "denied" | "blocked" | "undetermined";

export function classify(p: {
  granted: boolean;
  canAskAgain: boolean;
  status: string;
}): PermStatus {
  if (p.granted) return "granted";
  if (p.status === "undetermined") return "undetermined";
  if (!p.canAskAgain) return "blocked";
  return "denied";
}
