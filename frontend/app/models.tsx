import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Card, Header, Screen, SectionTitle, Txt, useToast } from "@/src/components/ui";
import { C, FS, R, S } from "@/src/theme/tokens";
import { api, UpscaleModel } from "@/src/api/client";
import { useApp } from "@/src/state/AppContext";

export default function Models() {
  const insets = useSafeAreaInsets();
  const { settings, updateSettings } = useApp();
  const toast = useToast();
  const [models, setModels] = useState<UpscaleModel[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const m = await api.models();
      setModels(m);
    } catch {
      toast("Falha ao carregar modelos", "error");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <Screen>
      <Header title="Modelos de IA" />
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={C.brand} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: S.lg, paddingBottom: insets.bottom + S.xxl }}>
          <SectionTitle>Modelos disponíveis</SectionTitle>
          {models.map((m) => {
            const selected = settings.defaultModelId === m.id;
            return (
              <Pressable
                key={m.id}
                testID={`model-${m.id}`}
                onPress={() => {
                  updateSettings({ defaultModelId: m.id, defaultScale: m.scale });
                  toast(`Modelo padrão: ${m.name}`, "success");
                }}
              >
                <Card style={[styles.modelCard, selected && { borderColor: C.brand }]}>
                  <View style={styles.modelIcon}>
                    <MaterialCommunityIcons name="image-filter-center-focus-strong" size={24} color={C.brand} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={styles.row}>
                      <Txt weight="semi" size={FS.base}>
                        {m.name}
                      </Txt>
                      {m.recommended ? (
                        <View style={styles.badge}>
                          <Txt mono size={10} color={C.onBrand} weight="bold">
                            RECOMENDADO
                          </Txt>
                        </View>
                      ) : null}
                    </View>
                    <Txt size={FS.sm} color={C.onSurface3} style={{ marginTop: 2 }}>
                      {m.desc}
                    </Txt>
                    <Txt mono size={FS.sm} color={C.onSurface3} style={{ marginTop: 4 }}>
                      Ampliação {m.scale}× · {m.size_mb} MB · {m.fal_model}
                    </Txt>
                  </View>
                  <MaterialCommunityIcons
                    name={selected ? "check-circle" : "circle-outline"}
                    size={22}
                    color={selected ? C.brand : C.onSurface3}
                  />
                </Card>
              </Pressable>
            );
          })}

          <SectionTitle>Como funciona</SectionTitle>
          <Card>
            <View style={styles.infoRow}>
              <MaterialCommunityIcons name="cloud-check-outline" size={20} color={C.brand} />
              <Txt size={FS.base} color={C.onSurface2} style={{ marginLeft: S.md, flex: 1 }}>
                Os modelos rodam na nuvem (fal.ai). Nada é baixado para o aparelho — o tamanho indicado é
                o do modelo no servidor.
              </Txt>
            </View>
            <View style={[styles.infoRow, { marginTop: S.md }]}>
              <MaterialCommunityIcons name="text-recognition" size={20} color={C.success} />
              <Txt size={FS.base} color={C.onSurface2} style={{ marginLeft: S.md, flex: 1 }}>
                São modelos de super-resolução fiéis (família Real-ESRGAN), não generativos. Não inventam
                texto, números ou detalhes ausentes.
              </Txt>
            </View>
          </Card>

          <SectionTitle>Licenças</SectionTitle>
          <Card>
            <Txt size={FS.sm} color={C.onSurface3} style={{ lineHeight: 19 }}>
              Real-ESRGAN / ESRGAN — BSD-3-Clause (xinntao/Real-ESRGAN). Execução fornecida por fal.ai.
              Ao usar o upscaling você concorda com os termos do provedor de IA.
            </Txt>
          </Card>
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: S.sm },
  modelCard: { flexDirection: "row", alignItems: "center", marginBottom: S.sm, borderWidth: 1 },
  modelIcon: {
    width: 46,
    height: 46,
    borderRadius: R.md,
    backgroundColor: C.brandSoft,
    alignItems: "center",
    justifyContent: "center",
    marginRight: S.md,
  },
  badge: { backgroundColor: C.brand, borderRadius: R.sm, paddingHorizontal: 6, paddingVertical: 2 },
  infoRow: { flexDirection: "row", alignItems: "flex-start" },
});
