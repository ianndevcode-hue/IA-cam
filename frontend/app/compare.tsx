import React, { useRef, useState } from "react";
import { Dimensions, PanResponder, Pressable, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Header, Screen, Txt, useToast } from "@/src/components/ui";
import { C, FS, R, S } from "@/src/theme/tokens";
import { downloadAndSave } from "@/src/lib/media";

const { width } = Dimensions.get("window");
const H = Math.round(width * 1.1);

export default function Compare() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const params = useLocalSearchParams<{ before: string; after: string; model: string }>();
  const [frac, setFrac] = useState(0.5);
  const [saving, setSaving] = useState(false);
  const fracRef = useRef(0.5);

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderMove: (_, g) => {
        const x = Math.min(width, Math.max(0, g.moveX));
        const f = Math.min(0.98, Math.max(0.02, x / width));
        fracRef.current = f;
        setFrac(f);
      },
    }),
  ).current;

  const hasBoth = !!params.before && !!params.after;

  const onSave = async () => {
    if (!params.after) return;
    setSaving(true);
    try {
      await downloadAndSave(params.after, "iacam_ai");
      toast("Imagem AI salva na galeria", "success");
    } catch {
      toast("Falha ao salvar", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <Header title="Antes / Depois" subtitle={params.model ? `Modelo: ${params.model}` : undefined} />
      <View style={styles.body}>
        <View style={styles.canvas} {...pan.panHandlers}>
          {/* before (full, underneath) */}
          {params.before ? (
            <Image source={{ uri: params.before }} style={StyleSheet.absoluteFill} contentFit="cover" />
          ) : (
            <View style={[StyleSheet.absoluteFill, styles.ph]} />
          )}
          {/* after (clipped to right side) */}
          {params.after ? (
            <View style={[styles.afterClip, { width: width * (1 - frac) }]}>
              <Image source={{ uri: params.after }} style={{ width, height: H, position: "absolute", right: 0 }} contentFit="cover" />
            </View>
          ) : null}

          {/* labels */}
          <View style={[styles.tag, { left: S.md }]}>
            <Txt mono size={FS.sm} weight="semi" color="#fff">
              ANTES
            </Txt>
          </View>
          <View style={[styles.tag, { right: S.md }]}>
            <Txt mono size={FS.sm} weight="semi" color={C.brand}>
              DEPOIS · IA
            </Txt>
          </View>

          {/* divider */}
          <View style={[styles.divider, { left: width * frac - 1 }]} pointerEvents="none">
            <View style={styles.handle}>
              <MaterialCommunityIcons name="arrow-left-right" size={18} color="#000" />
            </View>
          </View>
        </View>

        {!hasBoth ? (
          <Txt size={FS.sm} color={C.onSurface3} style={{ textAlign: "center", marginTop: S.md, paddingHorizontal: S.lg }}>
            Comparação disponível quando o processamento terminar.
          </Txt>
        ) : null}

        <View style={[styles.actions, { paddingBottom: insets.bottom + S.md }]}>
          <Pressable testID="compare-save" onPress={onSave} disabled={saving || !params.after} style={[styles.actBtn, { backgroundColor: C.brand, opacity: saving || !params.after ? 0.5 : 1 }]}>
            <MaterialCommunityIcons name="download" size={20} color={C.onBrand} />
            <Txt weight="semi" color={C.onBrand} style={{ marginLeft: S.sm }}>
              Salvar imagem AI
            </Txt>
          </Pressable>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1 },
  canvas: { width, height: H, backgroundColor: "#000", overflow: "hidden", marginTop: S.md },
  ph: { backgroundColor: C.surface2 },
  afterClip: { position: "absolute", right: 0, top: 0, bottom: 0, overflow: "hidden" },
  tag: { position: "absolute", top: S.md, backgroundColor: "rgba(0,0,0,0.55)", borderRadius: R.sm, paddingHorizontal: S.sm, paddingVertical: 4 },
  divider: { position: "absolute", top: 0, bottom: 0, width: 2, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" },
  handle: { width: 36, height: 36, borderRadius: 18, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" },
  actions: { flex: 1, justifyContent: "flex-end", paddingHorizontal: S.lg },
  actBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", height: 52, borderRadius: R.md },
});
