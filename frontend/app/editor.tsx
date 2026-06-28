import React, { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { ImageManipulator, SaveFormat, FlipType } from "expo-image-manipulator";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Header, Screen, Txt, useToast } from "@/src/components/ui";
import { C, FS, R, S } from "@/src/theme/tokens";
import { saveToGallery } from "@/src/lib/media";

type ImgState = { uri: string; w: number; h: number };

const TOOLS: { key: string; icon: any; label: string }[] = [
  { key: "rot", icon: "rotate-right", label: "Girar" },
  { key: "fh", icon: "flip-horizontal", label: "Espelhar" },
  { key: "fv", icon: "flip-vertical", label: "Inverter" },
  { key: "crop:1:1", icon: "crop-square", label: "1:1" },
  { key: "crop:4:3", icon: "crop-landscape", label: "4:3" },
  { key: "crop:16:9", icon: "crop-landscape", label: "16:9" },
  { key: "crop:3:4", icon: "crop-portrait", label: "3:4" },
];

export default function Editor() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const params = useLocalSearchParams<{ uri: string }>();
  const [state, setState] = useState<ImgState | null>(null);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);

  const init = async () => {
    try {
      const ctx = ImageManipulator.manipulate(params.uri);
      const img = await ctx.renderAsync();
      const r = await img.saveAsync({ format: SaveFormat.JPEG, compress: 1 });
      setState({ uri: r.uri, w: r.width, h: r.height });
    } catch {
      setState({ uri: params.uri, w: 0, h: 0 });
    }
  };

  useEffect(() => {
    init();
  }, [params.uri]);

  const apply = async (key: string) => {
    if (!state || busy) return;
    setBusy(true);
    try {
      const ctx = ImageManipulator.manipulate(state.uri);
      if (key === "rot") ctx.rotate(90);
      else if (key === "fh") ctx.flip(FlipType.Horizontal);
      else if (key === "fv") ctx.flip(FlipType.Vertical);
      else if (key.startsWith("crop:")) {
        const [, rw, rh] = key.split(":").map(Number) as unknown as [string, number, number];
        const ratio = rw / rh;
        if (state.w > 0 && state.h > 0) {
          let cw = state.w;
          let ch = state.w / ratio;
          if (ch > state.h) {
            ch = state.h;
            cw = state.h * ratio;
          }
          ctx.crop({
            originX: (state.w - cw) / 2,
            originY: (state.h - ch) / 2,
            width: cw,
            height: ch,
          });
        }
      }
      const img = await ctx.renderAsync();
      const r = await img.saveAsync({ format: SaveFormat.JPEG, compress: 0.92 });
      setState({ uri: r.uri, w: r.width, h: r.height });
      setDirty(true);
    } catch {
      toast("Falha ao aplicar edição", "error");
    } finally {
      setBusy(false);
    }
  };

  const onSave = async () => {
    if (!state) return;
    setBusy(true);
    try {
      await saveToGallery(state.uri);
      toast("Imagem editada salva", "success");
      router.back();
    } catch {
      toast("Falha ao salvar", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Header
        title="Editor"
        right={
          dirty ? (
            <Pressable testID="editor-save" hitSlop={10} onPress={onSave}>
              <Txt weight="semi" color={C.brand} size={FS.base}>
                Salvar
              </Txt>
            </Pressable>
          ) : null
        }
      />
      <View style={styles.preview}>
        {state ? (
          <Image source={{ uri: state.uri }} style={styles.img} contentFit="contain" transition={120} />
        ) : (
          <ActivityIndicator color={C.brand} />
        )}
        {busy ? (
          <View style={styles.busy}>
            <ActivityIndicator color={C.brand} />
          </View>
        ) : null}
      </View>

      <View style={[styles.toolbar, { paddingBottom: insets.bottom + S.md }]}>
        <Txt mono size={FS.sm} color={C.onSurface3} style={{ marginBottom: S.sm, paddingHorizontal: S.lg }}>
          EDIÇÕES (aplicadas de verdade · giro, espelho, recorte)
        </Txt>
        <View style={styles.tools}>
          {TOOLS.map((t) => (
            <Pressable key={t.key} testID={`tool-${t.key}`} onPress={() => apply(t.key)} style={styles.tool}>
              <View style={styles.toolIcon}>
                <MaterialCommunityIcons name={t.icon} size={22} color="#fff" />
              </View>
              <Txt size={FS.sm} color={C.onSurface3} style={{ marginTop: 4 }}>
                {t.label}
              </Txt>
            </Pressable>
          ))}
          <Pressable testID="tool-reset" onPress={init} style={styles.tool}>
            <View style={styles.toolIcon}>
              <MaterialCommunityIcons name="restore" size={22} color={C.warning} />
            </View>
            <Txt size={FS.sm} color={C.onSurface3} style={{ marginTop: 4 }}>
              Resetar
            </Txt>
          </Pressable>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  preview: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#000" },
  img: { width: "100%", height: "100%" },
  busy: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.3)" },
  toolbar: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.border, paddingTop: S.md, backgroundColor: C.surface },
  tools: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: S.md, gap: S.md },
  tool: { alignItems: "center", width: 64 },
  toolIcon: { width: 52, height: 52, borderRadius: R.md, backgroundColor: C.surface3, alignItems: "center", justifyContent: "center" },
});
