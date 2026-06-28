import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button, Card, Header, KV, Screen, SectionTitle, Txt } from "@/src/components/ui";
import { C, FS, S } from "@/src/theme/tokens";
import { CameraProbe } from "@/src/components/CameraProbe";
import {
  BatteryInfo,
  DeviceInfo,
  SensorInfo,
  StorageInfo,
  describeSize,
  fmtBytes,
  getBatteryInfo,
  getDeviceInfo,
  getSensorInfo,
  getStorageInfo,
} from "@/src/lib/capabilities";

export default function Diagnostics() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [device, setDevice] = useState<DeviceInfo | null>(null);
  const [battery, setBattery] = useState<BatteryInfo | null>(null);
  const [storage, setStorage] = useState<StorageInfo | null>(null);
  const [sensors, setSensors] = useState<SensorInfo | null>(null);
  const [sizes, setSizes] = useState<string[]>([]);

  useEffect(() => {
    (async () => {
      setDevice(await getDeviceInfo());
      setBattery(await getBatteryInfo());
      setStorage(await getStorageInfo());
      setSensors(await getSensorInfo());
    })();
  }, []);

  const maxPhoto = useMemo(() => {
    if (!sizes.length) return null;
    const sorted = [...sizes]
      .map((s) => ({ s, ...describeSize(s) }))
      .sort((a, b) => b.mp - a.mp);
    return sorted[0];
  }, [sizes]);

  const loading = !device || !battery || !storage || !sensors;

  return (
    <Screen>
      <Header title="Diagnóstico" />
      <CameraProbe onSizes={setSizes} />
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={C.brand} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: S.lg, paddingBottom: insets.bottom + S.xxl }}>
          <Txt mono weight="bold" size={FS.xxl}>
            {device?.modelName || "Aparelho"}
          </Txt>
          <Txt size={FS.base} color={C.onSurface3}>
            {[device?.manufacturer, device?.osName, device?.osVersion].filter(Boolean).join(" · ")}
          </Txt>

          <SectionTitle>Câmera</SectionTitle>
          <Card>
            <KV
              label="Resolução máx. de foto"
              value={maxPhoto ? maxPhoto.label : "—"}
              ok={maxPhoto ? true : null}
            />
            <KV label="Resoluções detectadas" value={sizes.length ? `${sizes.length} modos` : "—"} ok={sizes.length ? true : null} />
            <Txt size={FS.sm} color={C.onSurface3} style={{ marginTop: S.xs }}>
              Lidas via Camera2 (getAvailablePictureSizes). Disponível em aparelho real.
            </Txt>
          </Card>

          <SectionTitle>Sensores (estabilização)</SectionTitle>
          <Card>
            <KV label="Giroscópio" value={sensors?.gyro ? "Presente" : "Ausente"} ok={!!sensors?.gyro} />
            <KV label="Acelerômetro" value={sensors?.accel ? "Presente" : "Ausente"} ok={!!sensors?.accel} />
            <KV label="Magnetômetro" value={sensors?.mag ? "Presente" : "Ausente"} ok={!!sensors?.mag} />
            <Txt size={FS.sm} color={C.onSurface3} style={{ marginTop: S.xs }}>
              Usados no nível eletrônico e na mira estabilizada.
            </Txt>
          </Card>

          <SectionTitle>Sistema</SectionTitle>
          <Card>
            <KV label="Memória RAM" value={fmtBytes(device?.totalMemory)} ok={device?.totalMemory ? true : null} />
            <KV label="CPU" value={device?.cpu || "—"} />
            <KV label="Armazenamento livre" value={fmtBytes(storage?.free)} ok={storage?.free ? true : null} />
            <KV label="Armazenamento total" value={fmtBytes(storage?.total)} />
            <KV
              label="Bateria"
              value={battery?.level != null ? `${Math.round((battery.level || 0) * 100)}%` : "—"}
              ok={battery?.level != null ? true : null}
            />
          </Card>

          <SectionTitle>Recursos de IA</SectionTitle>
          <Card>
            <KV label="Super-resolução Real-ESRGAN" value="Nuvem (fal.ai)" ok={true} />
            <KV label="Texto Literal (preserva original)" value="Disponível" ok={true} />
            <Txt size={FS.sm} color={C.onSurface3} style={{ marginTop: S.xs }}>
              Acionado sob consentimento. Modelos fiéis, sem reconstrução generativa.
            </Txt>
          </Card>

          <View style={{ marginTop: S.xl }}>
            <Button
              title="Ver relatório completo"
              icon="clipboard-text"
              testID="open-report-button"
              onPress={() => router.push("/report")}
            />
          </View>
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
});
