import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button, Card, Header, Screen, SectionTitle, ToggleRow, Txt, useToast } from "@/src/components/ui";
import { C, FS, R, S } from "@/src/theme/tokens";
import { api, UpscaleModel } from "@/src/api/client";
import { prepareForUpload } from "@/src/lib/media";
import { getBatteryInfo } from "@/src/lib/capabilities";
import { useApp } from "@/src/state/AppContext";

export default function Upscale() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const { settings, updateSettings } = useApp();
  const params = useLocalSearchParams<{ uri: string; name: string }>();

  const [models, setModels] = useState<UpscaleModel[]>([]);
  const [modelId, setModelId] = useState(settings.defaultModelId);
  const [scale, setScale] = useState<2 | 4>(settings.defaultScale === 2 ? 2 : 4);
  const [face, setFace] = useState(false);
  const [textLiteral, setTextLiteral] = useState(false);
  const [busy, setBusy] = useState(false);
  const [charging, setCharging] = useState<boolean | null>(null);

  useEffect(() => {
    api.models().then(setModels).catch(() => {});
  }, []);

  useEffect(() => {
    getBatteryInfo().then((b) => setCharging(b.state === 2 || b.state === 3));
  }, []);

  const consent = settings.consentCloudUpscale;
  const blockedByCharge = settings.processOnlyWhileCharging && charging === false;

  const onProcess = useCallback(async () => {
    if (textLiteral) {
      toast("Texto Literal ativo: IA desativada para preservar o original", "info");
      return;
    }
    if (!consent) {
      toast("Conceda o consentimento para o upscaling em nuvem", "error");
      return;
    }
    setBusy(true);
    try {
      const prep = await prepareForUpload(params.uri, scale === 4 ? 1280 : 1536);
      if (!prep.base64) throw new Error("Não foi possível ler a imagem");
      await api.createJob({
        name: params.name || "Imagem",
        image_base64: prep.base64,
        model_id: modelId,
        scale,
        face,
        source_width: prep.width,
        source_height: prep.height,
      });
      toast("Enviado para a fila de processamento", "success");
      router.replace("/queue");
    } catch (e: any) {
      toast(e?.message || "Falha ao enviar", "error");
    } finally {
      setBusy(false);
    }
  }, [textLiteral, consent, params.uri, params.name, scale, face, modelId, router, toast]);

  return (
    <Screen>
      <Header title="Super-resolução IA" />
      <ScrollView contentContainerStyle={{ padding: S.lg, paddingBottom: insets.bottom + S.xxl }}>
        <Image source={{ uri: params.uri }} style={styles.preview} contentFit="cover" transition={150} />

        <SectionTitle>Modelo</SectionTitle>
        {models.map((m) => {
          const sel = modelId === m.id;
          return (
            <Pressable key={m.id} testID={`up-model-${m.id}`} onPress={() => setModelId(m.id)}>
              <Card style={[styles.modelRow, sel && { borderColor: C.brand }]}>
                <MaterialCommunityIcons name="image-filter-center-focus-strong" size={20} color={sel ? C.brand : C.onSurface3} />
                <View style={{ flex: 1, marginLeft: S.md }}>
                  <Txt weight="medium" size={FS.base}>
                    {m.name}
                  </Txt>
                  <Txt size={FS.sm} color={C.onSurface3}>
                    {m.desc}
                  </Txt>
                </View>
                <MaterialCommunityIcons name={sel ? "radiobox-marked" : "radiobox-blank"} size={20} color={sel ? C.brand : C.onSurface3} />
              </Card>
            </Pressable>
          );
        })}

        <SectionTitle>Ampliação</SectionTitle>
        <View style={styles.row}>
          {[2, 4].map((s) => (
            <Pressable key={s} testID={`scale-${s}`} onPress={() => setScale(s as 2 | 4)} style={[styles.scalePill, scale === s && { backgroundColor: C.brand }]}>
              <Txt mono weight="semi" size={FS.lg} color={scale === s ? C.onBrand : "#fff"}>
                {s}×
              </Txt>
            </Pressable>
          ))}
        </View>

        <SectionTitle>Opções</SectionTitle>
        <Card>
          <ToggleRow label="Preservação de rostos" desc="Refina rostos durante a ampliação" value={face} onValueChange={setFace} testID="face-toggle" />
          <ToggleRow
            label="Texto Literal"
            desc="Desativa a IA e mantém 100% do original (recomendado p/ documentos, placas, números)"
            value={textLiteral}
            onValueChange={setTextLiteral}
            testID="upscale-text-literal"
          />
        </Card>

        <SectionTitle>Privacidade & consentimento</SectionTitle>
        <Card>
          <ToggleRow
            label="Enviar à nuvem para processar"
            desc="A imagem é enviada ao serviço de IA (fal.ai · Real-ESRGAN). O original permanece no aparelho."
            value={consent}
            onValueChange={(v) => updateSettings({ consentCloudUpscale: v })}
            testID="upscale-consent"
          />
        </Card>

        {blockedByCharge ? (
          <View style={styles.warn}>
            <MaterialCommunityIcons name="power-plug-off" size={18} color={C.warning} />
            <Txt size={FS.sm} color={C.warning} style={{ marginLeft: S.sm, flex: 1 }}>
              O modo “processar apenas carregando” está ativo e o aparelho não está na tomada. Você pode
              processar mesmo assim.
            </Txt>
          </View>
        ) : null}

        <View style={{ marginTop: S.xl }}>
          <Button
            title={textLiteral ? "IA desativada (Texto Literal)" : "Processar com IA"}
            icon={textLiteral ? "lock" : "auto-fix"}
            loading={busy}
            disabled={textLiteral || !consent}
            onPress={onProcess}
            testID="process-button"
          />
        </View>
        {busy ? (
          <View style={{ alignItems: "center", marginTop: S.md }}>
            <ActivityIndicator color={C.brand} />
            <Txt size={FS.sm} color={C.onSurface3} style={{ marginTop: S.xs }}>
              Preparando e enviando…
            </Txt>
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  preview: { width: "100%", height: 200, borderRadius: R.lg, backgroundColor: C.surface2 },
  row: { flexDirection: "row", gap: S.md },
  scalePill: { flex: 1, height: 52, borderRadius: R.md, backgroundColor: C.surface3, alignItems: "center", justifyContent: "center" },
  modelRow: { flexDirection: "row", alignItems: "center", marginBottom: S.sm, borderWidth: 1 },
  warn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(245,158,11,0.12)",
    borderRadius: R.md,
    padding: S.md,
    marginTop: S.md,
  },
});
