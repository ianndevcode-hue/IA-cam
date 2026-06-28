import React, { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EmptyState, Header, ProgressBar, Screen, Tabs, ToggleRow, Txt, useToast } from "@/src/components/ui";
import { C, FS, R, S } from "@/src/theme/tokens";
import { api, Job } from "@/src/api/client";
import { useApp } from "@/src/state/AppContext";

const TABS = [
  { key: "all", label: "Todas" },
  { key: "pending", label: "Pendentes" },
  { key: "processing", label: "Processando" },
  { key: "done", label: "Concluídos" },
];

const STATUS = {
  queued: { label: "Na fila", color: C.onSurface3, icon: "clock-outline" as const },
  processing: { label: "Processando", color: C.brand, icon: "progress-clock" as const },
  done: { label: "Concluído", color: C.success, icon: "check-circle" as const },
  failed: { label: "Falhou", color: C.error, icon: "alert-circle" as const },
};

export default function Queue() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const { settings, updateSettings } = useApp();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [tab, setTab] = useState("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const j = await api.listJobs();
      setJobs(j);
    } catch {
      // keep previous
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
      const id = setInterval(load, 2500);
      return () => clearInterval(id);
    }, [load]),
  );

  const filtered = jobs.filter((j) => {
    if (tab === "all") return true;
    if (tab === "pending") return j.status === "queued" || j.status === "failed";
    if (tab === "processing") return j.status === "processing";
    if (tab === "done") return j.status === "done";
    return true;
  });

  const onDelete = async (id: string) => {
    try {
      await api.deleteJob(id);
      setJobs((prev) => prev.filter((j) => j.id !== id));
      toast("Removido da fila", "success");
    } catch {
      toast("Falha ao remover", "error");
    }
  };

  const onRetry = async (id: string) => {
    try {
      await api.retryJob(id);
      toast("Reprocessando…", "info");
      load();
    } catch (e: any) {
      toast(e?.message || "Falha ao reprocessar", "error");
    }
  };

  return (
    <Screen>
      <Header title="Fila de processamento" />
      <Tabs tabs={TABS} active={tab} onChange={setTab} />
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={C.brand} />
        </View>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="layers-outline"
          title="Nada na fila"
          desc="Inicie um aprimoramento com IA a partir da galeria para ver o progresso aqui."
        />
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: S.lg, paddingBottom: insets.bottom + 80 }}
          refreshControl={
            <RefreshControl
              tintColor={C.brand}
              refreshing={refreshing}
              onRefresh={async () => {
                setRefreshing(true);
                await load();
                setRefreshing(false);
              }}
            />
          }
        >
          {filtered.map((j) => {
            const st = STATUS[j.status];
            return (
              <Pressable
                key={j.id}
                testID={`job-${j.id}`}
                disabled={j.status !== "done"}
                onPress={() =>
                  router.push({
                    pathname: "/compare",
                    params: { before: j.source_url || "", after: j.result_url || "", model: j.model_name },
                  })
                }
                style={styles.jobCard}
              >
                <View style={styles.thumb}>
                  {j.result_url ? (
                    <Image source={{ uri: j.result_url }} style={styles.thumbImg} contentFit="cover" />
                  ) : (
                    <MaterialCommunityIcons name="image-outline" size={24} color={C.onSurface3} />
                  )}
                </View>
                <View style={{ flex: 1, marginLeft: S.md }}>
                  <Txt mono weight="medium" size={FS.base} numberOfLines={1}>
                    {j.name}
                  </Txt>
                  <Txt size={FS.sm} color={C.onSurface3} numberOfLines={1}>
                    {j.model_name} · {j.scale}×{j.face ? " · rostos" : ""}
                  </Txt>
                  <View style={styles.statusRow}>
                    <MaterialCommunityIcons name={st.icon} size={14} color={st.color} />
                    <Txt size={FS.sm} color={st.color} style={{ marginLeft: 4 }}>
                      {st.label}
                    </Txt>
                  </View>
                  {j.status === "processing" || j.status === "queued" ? (
                    <View style={{ marginTop: 6 }}>
                      <ProgressBar value={j.progress} />
                    </View>
                  ) : null}
                  {j.status === "failed" && j.error ? (
                    <Txt size={FS.sm} color={C.error} numberOfLines={2} style={{ marginTop: 4 }}>
                      {j.error}
                    </Txt>
                  ) : null}
                </View>
                <View style={{ justifyContent: "center", gap: S.sm }}>
                  {j.status === "failed" ? (
                    <Pressable testID={`retry-${j.id}`} hitSlop={8} onPress={() => onRetry(j.id)}>
                      <MaterialCommunityIcons name="refresh" size={22} color={C.brand} />
                    </Pressable>
                  ) : null}
                  <Pressable testID={`delete-${j.id}`} hitSlop={8} onPress={() => onDelete(j.id)}>
                    <MaterialCommunityIcons name="trash-can-outline" size={22} color={C.onSurface3} />
                  </Pressable>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      <View style={[styles.footer, { paddingBottom: insets.bottom + S.sm }]}>
        <ToggleRow
          label="Processar apenas carregando"
          value={settings.processOnlyWhileCharging}
          onValueChange={(v) => updateSettings({ processOnlyWhileCharging: v })}
          testID="queue-charging-toggle"
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  jobCard: {
    flexDirection: "row",
    backgroundColor: C.surface2,
    borderRadius: R.lg,
    padding: S.md,
    marginBottom: S.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
  },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: R.md,
    backgroundColor: C.surface3,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  thumbImg: { width: "100%", height: "100%" },
  statusRow: { flexDirection: "row", alignItems: "center", marginTop: 4 },
  footer: {
    paddingHorizontal: S.lg,
    backgroundColor: C.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.border,
  },
});
