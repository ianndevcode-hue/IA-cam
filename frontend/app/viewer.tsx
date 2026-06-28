import React, { useState } from "react";
import { Dimensions, Modal, Pressable, Share, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as MediaLibrary from "expo-media-library";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Header, KV, Screen, Txt, useToast } from "@/src/components/ui";
import { C, FS, R, S } from "@/src/theme/tokens";
import { useApp } from "@/src/state/AppContext";

const { width } = Dimensions.get("window");

function Action({ icon, label, onPress, color = "#fff", testID }: any) {
  return (
    <Pressable testID={testID} onPress={onPress} style={styles.action}>
      <MaterialCommunityIcons name={icon} size={24} color={color} />
      <Txt size={FS.sm} color={color} style={{ marginTop: 4 }}>
        {label}
      </Txt>
    </Pressable>
  );
}

export default function Viewer() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const { toggleFavorite, isFavorite } = useApp();
  const params = useLocalSearchParams<{
    id: string;
    uri: string;
    mediaType: string;
    width: string;
    height: string;
    duration: string;
    filename: string;
    creationTime: string;
  }>();

  const isVideo = params.mediaType === "video";
  const [showDetails, setShowDetails] = useState(false);
  const fav = isFavorite(params.id);

  const onDelete = async () => {
    try {
      await MediaLibrary.deleteAssetsAsync([params.id]);
      toast("Excluído", "success");
      router.back();
    } catch {
      toast("Falha ao excluir", "error");
    }
  };

  const ms = Number(params.creationTime) * (Number(params.creationTime) < 1e12 ? 1000 : 1);

  return (
    <Screen>
      <Header
        title=""
        right={
          <Pressable testID="favorite-button" hitSlop={10} onPress={() => toggleFavorite(params.id)}>
            <MaterialCommunityIcons name={fav ? "star" : "star-outline"} size={24} color={fav ? C.amber : "#fff"} />
          </Pressable>
        }
      />
      <View style={styles.body}>
        {isVideo ? (
          <View style={styles.videoBox}>
            <Image source={{ uri: params.uri }} style={StyleSheet.absoluteFill} contentFit="contain" />
            <View style={styles.playOverlay}>
              <MaterialCommunityIcons name="play-circle" size={64} color="#fff" />
              <Txt size={FS.sm} color={C.onSurface3} style={{ marginTop: S.sm }}>
                Vídeo · {params.duration ? `${Math.round(Number(params.duration))}s` : ""}
              </Txt>
            </View>
          </View>
        ) : (
          <Image source={{ uri: params.uri }} style={styles.photo} contentFit="contain" transition={150} />
        )}
      </View>

      <View style={[styles.bar, { paddingBottom: insets.bottom + S.md }]}>
        {!isVideo ? (
          <>
            <Action
              icon="image-filter-center-focus-strong"
              label="IA"
              color={C.brand}
              testID="action-upscale"
              onPress={() => router.push({ pathname: "/upscale", params: { uri: params.uri, name: params.filename || "Imagem" } })}
            />
            <Action icon="tune-variant" label="Editar" testID="action-edit" onPress={() => router.push({ pathname: "/editor", params: { uri: params.uri } })} />
          </>
        ) : null}
        <Action icon="information-outline" label="Detalhes" testID="action-details" onPress={() => setShowDetails(true)} />
        <Action icon="share-variant" label="Enviar" testID="action-share" onPress={() => Share.share({ url: params.uri, message: params.filename || "" }).catch(() => {})} />
        <Action icon="trash-can-outline" label="Excluir" color={C.error} testID="action-delete" onPress={onDelete} />
      </View>

      <Modal visible={showDetails} transparent animationType="slide" onRequestClose={() => setShowDetails(false)}>
        <Pressable style={styles.backdrop} onPress={() => setShowDetails(false)} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + S.lg }]}>
          <View style={styles.handle} />
          <Txt mono weight="bold" size={FS.xl} style={{ marginBottom: S.md }}>
            Metadados
          </Txt>
          <KV label="Arquivo" value={params.filename || "—"} />
          <KV label="Tipo" value={isVideo ? "Vídeo" : "Foto"} />
          <KV label="Dimensões" value={`${params.width}×${params.height}`} />
          {isVideo ? <KV label="Duração" value={`${Math.round(Number(params.duration || 0))}s`} /> : null}
          <KV label="Data" value={ms ? new Date(ms).toLocaleString("pt-BR") : "—"} />
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, alignItems: "center", justifyContent: "center" },
  photo: { width, height: "100%" },
  videoBox: { width, height: width, backgroundColor: "#000", justifyContent: "center" },
  playOverlay: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center" },
  bar: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    paddingTop: S.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.border,
    backgroundColor: C.surface,
  },
  action: { alignItems: "center", paddingHorizontal: S.sm },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)" },
  sheet: { backgroundColor: C.surface2, borderTopLeftRadius: R.lg, borderTopRightRadius: R.lg, padding: S.lg },
  handle: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: C.borderStrong, marginBottom: S.md },
});
