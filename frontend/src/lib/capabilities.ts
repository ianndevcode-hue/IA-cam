// Real device capability probing. Every value here is read from a real
// system API (expo-device / expo-battery / expo-sensors / expo-file-system).
// Nothing is faked — unavailable values come back null and the UI hides them.

import * as Device from "expo-device";
import * as Battery from "expo-battery";
import { Gyroscope, Accelerometer, Magnetometer } from "expo-sensors";
import * as FileSystem from "expo-file-system/legacy";

export type DeviceInfo = {
  modelName: string | null;
  brand: string | null;
  manufacturer: string | null;
  osName: string | null;
  osVersion: string | null;
  totalMemory: number | null; // bytes
  cpu: string | null;
  isPhysical: boolean;
};

export type BatteryInfo = {
  level: number | null; // 0..1
  state: number | null; // Battery.BatteryState
  lowPower: boolean | null;
};

export type StorageInfo = { free: number | null; total: number | null };
export type SensorInfo = { gyro: boolean; accel: boolean; mag: boolean };

export async function getDeviceInfo(): Promise<DeviceInfo> {
  return {
    modelName: Device.modelName ?? null,
    brand: Device.brand ?? null,
    manufacturer: Device.manufacturer ?? null,
    osName: Device.osName ?? null,
    osVersion: Device.osVersion ?? null,
    totalMemory: Device.totalMemory ?? null,
    cpu: (Device.supportedCpuArchitectures ?? []).join(", ") || null,
    isPhysical: !!Device.isDevice,
  };
}

export async function getBatteryInfo(): Promise<BatteryInfo> {
  try {
    const [level, state, lowPower] = await Promise.all([
      Battery.getBatteryLevelAsync(),
      Battery.getBatteryStateAsync(),
      Battery.isLowPowerModeEnabledAsync(),
    ]);
    return { level, state, lowPower };
  } catch {
    return { level: null, state: null, lowPower: null };
  }
}

export async function getStorageInfo(): Promise<StorageInfo> {
  try {
    const [free, total] = await Promise.all([
      FileSystem.getFreeDiskStorageAsync(),
      FileSystem.getTotalDiskCapacityAsync(),
    ]);
    return { free, total };
  } catch {
    return { free: null, total: null };
  }
}

export async function getSensorInfo(): Promise<SensorInfo> {
  const safe = async (p: Promise<boolean>) => {
    try {
      return await p;
    } catch {
      return false;
    }
  };
  const [gyro, accel, mag] = await Promise.all([
    safe(Gyroscope.isAvailableAsync()),
    safe(Accelerometer.isAvailableAsync()),
    safe(Magnetometer.isAvailableAsync()),
  ]);
  return { gyro, accel, mag };
}

export function fmtBytes(n: number | null | undefined): string {
  if (n == null) return "—";
  const gb = n / 1024 ** 3;
  if (gb >= 1) return `${gb.toFixed(1)} GB`;
  const mb = n / 1024 ** 2;
  return `${mb.toFixed(0)} MB`;
}

// Derive a human-readable "supported photo resolution" from a size string
// like "4000x3000" → "12 MP (4000×3000)".
export function describeSize(size: string): { mp: number; label: string } {
  const [w, h] = size.split("x").map((s) => parseInt(s, 10));
  if (!w || !h) return { mp: 0, label: size };
  const mp = (w * h) / 1_000_000;
  return { mp, label: `${mp.toFixed(0)} MP · ${w}×${h}` };
}
