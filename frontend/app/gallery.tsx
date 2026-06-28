import React, { useCallback, useState } from "react";
import { ActivityIndicator, Dimensions, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as MediaLibrary from "expo-media-library";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button, EmptyState, Header, IconBtn, Screen, Tabs, Txt } from "@/src/components/ui";
import { C, FS, S } from "@/src/theme/tokens";
import { fetchAssets, GalleryAsset } from "@/src/lib/media";
import { useApp } from "@/src/state/AppContext";

const { width } = Dimensions.get("window");
const COLS = 3;
const GAP = 2;
const TILE = (width - GAP * (COLS - 1)) / COLS;

const TABS = [
  { key: "all", label: "Todas" },
  { key: "photo", label: "Fotos" },
  { key: "video", label: "Vídeos" },
  { key: "fav", label: "Favoritos" },
];

function dateLabel(ms: number) {
  const d = new Date(ms);
  const today = new Date();
  const y = new Date();
  y.setDate(today.getDate() - 1);
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  if (same(d, today)) return "Hoje";
  if (same(d, y)) return "Ontem";
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
}

export default function Gallery() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { isFavorite } = useApp();
  const [perm, requestPerm] = MediaLibrary.usePermissions();
  const [tab, setTab] = useState("all");
  const [assets, setAssets] = useState<GalleryAsset[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!perm?.granted) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const filter = tab === "photo" ? "photo" : tab === "video" ? "video" : "all";
      const { assets: a } = await fetchAssets(filter as any, undefined, 120);
      setAssets(a);
    } catch {
      setAssets([]);
    } finally {
      setLoading(false);
    }
  }, [perm?.granted, tab]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const visible = tab === "fav" ? assets.filter((a) => isFavorite(a.id)) : assets;

  // group by date
  const groups: { label: string; items: GalleryAsset[] }[] = [];
  visible.forEach((a) => {
    const lbl = dateLabel(a.creationTime * (a.creationTime < 1e12 ? 1000 : 1));
    const g = groups.find((x) => x.label === lbl);
    if (g) g.items.push(a);
    else groups.push({ label: lbl, items: [a] });
  });

  if (!perm?.granted) {
    return (
      <Screen>
        <Header title="Galeria" />
        <EmptyState
          icon="folder-lock"
          title="Acesso à galeria"
          desc="Permita o acesso para ver e gerenciar suas fotos e vídeos."
          action={<Button title="Permitir acesso" icon="folder-image" onPress={requestPerm} testID="grant-media-button" />}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <Header
        title="Galeria"
        right={<IconBtn name="layers-triple" bg={false} onPress={() => router.push("/queue")} testID="open-queue-button" />}
      />
      <Tabs tabs={TABS} active={tab} onChange={setTab} />
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={C.brand} />
        </View>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={tab === "fav" ? "star-outline" : "image-off-outline"}
          title={tab === "fav" ? "Sem favoritos" : "Nenhuma mídia"}
          desc={tab === "fav" ? "Marque fotos como favoritas para vê-las aqui." : "Capture fotos e vídeos pela câmera."}
          action={<Button title="Abrir câmera" icon="camera" onPress={() => router.push("/camera")} testID="goto-camera-button" />}
        />
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + S.xxl }}>
          {groups.map((g) => (
            <View key={g.label} style={{ marginBottom: S.md }}>
              <Txt size={FS.base} weight="semi" style={{ paddingHorizontal: S.lg, paddingVertical: S.sm }}>
                {g.label}
              </Txt>
              <View style={styles.grid}>
                {g.items.map((a) => (
                  <Pressable
                    key={a.id}
                    testID={`asset-${a.id}`}
                    onPress={() =>
                      router.push({
                        pathname: "/viewer",
                        params: {
                          id: a.id,
                          uri: a.uri,
                          mediaType: a.mediaType,
                          width: String(a.width),
                          height: String(a.height),
                          duration: String(a.duration),
                          filename: a.filename,
                          creationTime: String(a.creationTime),
                        },
                      })
                    }
                    style={styles.tile}
                  >
                    <Image source={{ uri: a.uri }} style={styles.tileImg} contentFit="cover" transition={120} />
                    {a.mediaType === MediaLibrary.MediaType.video ? (
                      <View style={styles.videoBadge}>
                        <MaterialCommunityIcons name="play" size={12} color="#fff" />
                      </View>
                    ) : null}
                    {isFavorite(a.id) ? (
                      <MaterialCommunityIcons name="star" size={14} color={C.amber} style={styles.favStar} />
                    ) : null}
                  </Pressable>
                ))}
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: GAP, paddingHorizontal: 0 },
  tile: { width: TILE, height: TILE, backgroundColor: C.surface2 },
  tileImg: { width: "100%", height: "100%" },
  videoBadge: {
    position: "absolute",
    bottom: 4,
    right: 4,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "rgba(0,0,0,0.6)",
    alignItems: "center",
    justifyContent: "center",
  },
  favStar: { position: "absolute", top: 4, right: 4 },
});
