import React, { useCallback, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Card, Header, ProgressBar, Screen, SectionTitle, Txt } from "@/src/components/ui";
import { C, FS, S } from "@/src/theme/tokens";
import { useApp } from "@/src/state/AppContext";
import {
  BatteryInfo,
  StorageInfo,
  fmtBytes,
  getBatteryInfo,
  getDeviceInfo,
  getStorageInfo,
} from "@/src/lib/capabilities";

function Metric({
  icon,
  label,
  value,
  pct,
  color,
}: {
  icon: any;
  label: string;
  value: string;
  pct?: number;
  color: string;
}) {
  return (
    <View style={styles.metric}>
      <View style={styles.metricHead}>
        <View style={styles.row}>
          <MaterialCommunityIcons name={icon} size={18} color={color} />
          <Txt size={FS.base} style={{ marginLeft: S.sm }}>
            {label}
          </Txt>
        </View>
        <Txt mono weight="semi" size={FS.lg} color={color}>
          {value}
        </Txt>
      </View>
      {pct != null ? (
        <View style={{ marginTop: S.sm }}>
          <ProgressBar value={pct} color={color} />
        </View>
      ) : null}
    </View>
  );
}

export default function SystemMonitor() {
  const insets = useSafeAreaInsets();
  const { settings } = useApp();
  const [battery, setBattery] = useState<BatteryInfo | null>(null);
  const [storage, setStorage] = useState<StorageInfo | null>(null);
  const [ram, setRam] = useState<number | null>(null);

  const load = useCallback(async () => {
    setBattery(await getBatteryInfo());
    setStorage(await getStorageInfo());
    const d = await getDeviceInfo();
    setRam(d.totalMemory);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
      const id = setInterval(load, 4000);
      return () => clearInterval(id);
    }, [load]),
  );

  const batPct = battery?.level != null ? Math.round(battery.level * 100) : null;
  const batColor = batPct == null ? C.onSurface3 : batPct < 20 ? C.error : batPct < 40 ? C.warning : C.success;
  const charging = battery?.state === 2 || battery?.state === 3;

  const storeUsedPct =
    storage?.free != null && storage?.total != null && storage.total > 0
      ? Math.round(((storage.total - storage.free) / storage.total) * 100)
      : null;
  const storeColor = storeUsedPct == null ? C.onSurface3 : storeUsedPct > 90 ? C.error : storeUsedPct > 75 ? C.warning : C.brand;

  return (
    <Screen>
      <Header title="Monitor do sistema" />
      <ScrollView contentContainerStyle={{ padding: S.lg, paddingBottom: insets.bottom + S.xxl }}>
        <SectionTitle>Tempo real</SectionTitle>
        <Card>
          <Metric
            icon={charging ? "battery-charging" : "battery"}
            label={`Bateria${charging ? " · carregando" : ""}`}
            value={batPct != null ? `${batPct}%` : "—"}
            pct={batPct ?? undefined}
            color={batColor}
          />
          <View style={styles.sep} />
          <Metric
            icon="harddisk"
            label="Armazenamento usado"
            value={storeUsedPct != null ? `${storeUsedPct}%` : "—"}
            pct={storeUsedPct ?? undefined}
            color={storeColor}
          />
          <Txt size={FS.sm} color={C.onSurface3} style={{ marginTop: S.xs }}>
            {fmtBytes(storage?.free)} livre de {fmtBytes(storage?.total)}
          </Txt>
          <View style={styles.sep} />
          <Metric icon="memory" label="Memória RAM" value={fmtBytes(ram)} color={C.info} />
          <View style={styles.sep} />
          <Metric
            icon="leaf"
            label="Modo economia"
            value={battery?.lowPower == null ? "—" : battery.lowPower ? "Ativo" : "Desligado"}
            color={battery?.lowPower ? C.warning : C.success}
          />
        </Card>

        <SectionTitle>Proteção de processamento</SectionTitle>
        <Card>
          <View style={styles.protRow}>
            <MaterialCommunityIcons
              name={settings.processOnlyWhileCharging ? "power-plug" : "power-plug-off"}
              size={20}
              color={settings.processOnlyWhileCharging ? C.brand : C.onSurface3}
            />
            <Txt size={FS.base} color={C.onSurface2} style={{ marginLeft: S.md, flex: 1 }}>
              {settings.processOnlyWhileCharging
                ? charging
                  ? "Processamento liberado (carregando)"
                  : "Processamento pausado até conectar o carregador"
                : "Processar a qualquer momento (configurável)"}
            </Txt>
          </View>
        </Card>

        <Card style={{ marginTop: S.md, backgroundColor: C.surface3 }}>
          <View style={styles.row}>
            <MaterialCommunityIcons name="information-outline" size={18} color={C.onSurface3} />
            <Txt size={FS.sm} color={C.onSurface3} style={{ marginLeft: S.sm, flex: 1, lineHeight: 18 }}>
              Temperatura de CPU/GPU e uso de núcleos não são acessíveis a apps neste stack — por isso não
              são exibidos (em vez de mostrar valores falsos). Bateria, RAM e armazenamento são reais.
            </Txt>
          </View>
        </Card>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  metric: { paddingVertical: S.xs },
  metricHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: C.border, marginVertical: S.md },
  protRow: { flexDirection: "row", alignItems: "center" },
});
