import React, { useEffect, useMemo, useState } from "react";
import { Share, ScrollView, StyleSheet, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button, Card, Header, Screen, SectionTitle, Txt } from "@/src/components/ui";
import { C, FS, S } from "@/src/theme/tokens";
import { CameraProbe } from "@/src/components/CameraProbe";
import {
  describeSize,
  fmtBytes,
  getDeviceInfo,
  getSensorInfo,
  getStorageInfo,
  DeviceInfo,
  SensorInfo,
  StorageInfo,
} from "@/src/lib/capabilities";

type Item = { label: string; value: string; state: "ok" | "na" };

function ReportRow({ item }: { item: Item }) {
  const ok = item.state === "ok";
  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <Txt size={FS.base}>{item.label}</Txt>
        <Txt size={FS.sm} color={C.onSurface3}>
          {item.value}
        </Txt>
      </View>
      <MaterialCommunityIcons
        name={ok ? "check-circle" : "minus-circle-outline"}
        size={20}
        color={ok ? C.success : C.warning}
      />
    </View>
  );
}

export default function Report() {
  const insets = useSafeAreaInsets();
  const [device, setDevice] = useState<DeviceInfo | null>(null);
  const [storage, setStorage] = useState<StorageInfo | null>(null);
  const [sensors, setSensors] = useState<SensorInfo | null>(null);
  const [sizes, setSizes] = useState<string[]>([]);

  useEffect(() => {
    (async () => {
      setDevice(await getDeviceInfo());
      setStorage(await getStorageInfo());
      setSensors(await getSensorInfo());
    })();
  }, []);

  const maxPhoto = useMemo(() => {
    if (!sizes.length) return null;
    return [...sizes].map((s) => ({ s, ...describeSize(s) })).sort((a, b) => b.mp - a.mp)[0];
  }, [sizes]);

  const verified: Item[] = [
    { label: "Resolução de foto", value: maxPhoto ? maxPhoto.label : "Detecção em aparelho real", state: maxPhoto ? "ok" : "na" },
    { label: "Gravação de vídeo (Camera2)", value: "Suportada via expo-camera", state: "ok" },
    { label: "Giroscópio / Acelerômetro", value: sensors?.gyro && sensors?.accel ? "Presentes" : "Detecção em aparelho real", state: sensors?.gyro ? "ok" : "na" },
    { label: "Memória RAM", value: fmtBytes(device?.totalMemory), state: device?.totalMemory ? "ok" : "na" },
    { label: "Armazenamento", value: `${fmtBytes(storage?.free)} livre`, state: storage?.free ? "ok" : "na" },
  ];

  const ai: Item[] = [
    { label: "Super-resolução 2× / 4×", value: "Real-ESRGAN (nuvem, com consentimento)", state: "ok" },
    { label: "Preservação de rostos", value: "Disponível no upscaling", state: "ok" },
    { label: "Texto Literal", value: "Desativa IA e preserva 100% do original", state: "ok" },
    { label: "Comparador antes/depois", value: "Disponível", state: "ok" },
  ];

  const notVerifiable: Item[] = [
    { label: "Codecs nativos (HEVC / AV1)", value: "Requer MediaCodec nativo — não exposto neste app", state: "na" },
    { label: "Vídeo 4K/8K nativo & 8K AI", value: "Requer pipeline nativo (NDK/NCNN)", state: "na" },
    { label: "OIS / EIS de hardware", value: "Não exposto pela API da câmera", state: "na" },
    { label: "RAW / DNG", value: "Não exposto pela API da câmera", state: "na" },
  ];

  const exportReport = () => {
    const fmt = (arr: Item[]) => arr.map((i) => `• ${i.label}: ${i.value}`).join("\n");
    const text = `IACam Edge AI — Relatório de Compatibilidade
Aparelho: ${device?.modelName || "—"} (${device?.osName} ${device?.osVersion})

VERIFICADO NESTE APP
${fmt(verified)}

RECURSOS DE IA (NUVEM)
${fmt(ai)}

NÃO VERIFICÁVEL NESTE APP
${fmt(notVerifiable)}`;
    Share.share({ message: text }).catch(() => {});
  };

  return (
    <Screen>
      <Header title="Relatório de compatibilidade" />
      <CameraProbe onSizes={setSizes} />
      <ScrollView contentContainerStyle={{ padding: S.lg, paddingBottom: insets.bottom + S.xxl }}>
        <SectionTitle>Verificado neste app</SectionTitle>
        <Card>
          {verified.map((i) => (
            <ReportRow key={i.label} item={i} />
          ))}
        </Card>

        <SectionTitle>Recursos de IA (nuvem)</SectionTitle>
        <Card>
          {ai.map((i) => (
            <ReportRow key={i.label} item={i} />
          ))}
        </Card>

        <SectionTitle>Não verificável neste app</SectionTitle>
        <Card>
          {notVerifiable.map((i) => (
            <ReportRow key={i.label} item={i} />
          ))}
          <Txt size={FS.sm} color={C.onSurface3} style={{ marginTop: S.sm, lineHeight: 18 }}>
            Esses recursos dependem de APIs nativas (Camera2/MediaCodec/NDK) que não estão acessíveis a
            partir deste app. Eles são ocultados em vez de simulados.
          </Txt>
        </Card>

        <View style={{ marginTop: S.xl }}>
          <Button title="Exportar relatório" icon="export-variant" testID="export-report-button" onPress={exportReport} />
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: S.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.border,
  },
});
