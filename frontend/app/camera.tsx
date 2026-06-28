import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { CameraView, useCameraPermissions, useMicrophonePermissions } from "expo-camera";
import * as MediaLibrary from "expo-media-library";
import { Image } from "expo-image";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { runOnJS } from "react-native-reanimated";
import { Accelerometer } from "expo-sensors";
import * as Haptics from "expo-haptics";

import { Button, Txt, useToast, ToggleRow } from "@/src/components/ui";
import { C, FS, R, S } from "@/src/theme/tokens";
import { useApp } from "@/src/state/AppContext";
import { saveToGallery } from "@/src/lib/media";
import { describeSize } from "@/src/lib/capabilities";
import { openAppSettings } from "@/src/lib/permissions";

const ZOOM_STOPS = [
  { label: "1x", z: 0 },
  { label: "2x", z: 0.2 },
  { label: "3x", z: 0.4 },
  { label: "5x", z: 0.7 },
  { label: "Máx", z: 1 },
];

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export default function Camera() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const { settings, updateSettings } = useApp();

  const [camPerm, requestCam] = useCameraPermissions();
  const [micPerm, requestMic] = useMicrophonePermissions();

  const cameraRef = useRef<CameraView>(null);
  const [facing, setFacing] = useState<"back" | "front">("back");
  const [mode, setMode] = useState<"picture" | "video">("picture");
  const [flash, setFlash] = useState<"off" | "auto" | "on">("off");
  const [torch, setTorch] = useState(false);
  const [zoom, setZoom] = useState(0);
  const zoomRef = useRef(0);
  const pinchBase = useRef(0);
  const [timerSel, setTimerSel] = useState(0);
  const [levelOn, setLevelOn] = useState(false);
  const [roll, setRoll] = useState(0);
  const [panel, setPanel] = useState<null | "pro" | "ai">(null);
  const [camReady, setCamReady] = useState(false);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [lastThumb, setLastThumb] = useState<string | null>(null);
  const [sizes, setSizes] = useState<string[]>([]);
  const [pictureSize, setPictureSize] = useState<string | undefined>(undefined);
  const [textLiteral, setTextLiteral] = useState(false);

  const elapsedTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const cdTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const setZoomBoth = useCallback((v: number) => {
    zoomRef.current = v;
    setZoom(v);
  }, []);

  // Level (electronic horizon) via accelerometer
  useEffect(() => {
    if (!levelOn) return;
    Accelerometer.setUpdateInterval(120);
    const sub = Accelerometer.addListener(({ x, y }) => setRoll(Math.atan2(x, y)));
    return () => sub.remove();
  }, [levelOn]);

  const fetchLatest = useCallback(async () => {
    try {
      const { assets } = await MediaLibrary.getAssetsAsync({
        first: 1,
        sortBy: [MediaLibrary.SortBy.creationTime],
        mediaType: [MediaLibrary.MediaType.photo, MediaLibrary.MediaType.video],
      });
      if (assets[0]) setLastThumb(assets[0].uri);
    } catch {
      /* no media permission yet */
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchLatest();
    }, [fetchLatest]),
  );

  const onReady = async () => {
    setCamReady(true);
    if (Platform.OS !== "web") {
      try {
        const s = await cameraRef.current?.getAvailablePictureSizesAsync();
        if (s?.length) setSizes(s);
      } catch {
        /* ignore */
      }
    }
  };

  const runCountdown = (then: () => void) => {
    setCountdown(timerSel);
    let n = timerSel;
    cdTimer.current = setInterval(() => {
      n -= 1;
      if (n <= 0) {
        if (cdTimer.current) clearInterval(cdTimer.current);
        setCountdown(null);
        then();
      } else {
        setCountdown(n);
        Haptics.selectionAsync().catch(() => {});
      }
    }, 1000);
  };

  const takePhoto = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
      const pic = await cameraRef.current?.takePictureAsync({ quality: 0.95 });
      if (pic?.uri) {
        setLastThumb(pic.uri);
        try {
          await saveToGallery(pic.uri);
          toast("Foto salva na galeria", "success");
        } catch {
          toast("Foto capturada — conceda acesso à galeria para salvar", "info");
        }
      }
    } catch {
      toast("Falha ao capturar foto", "error");
    }
  };

  const startElapsed = () => {
    setElapsed(0);
    elapsedTimer.current = setInterval(() => setElapsed((e) => e + 1), 1000);
  };
  const stopElapsed = () => {
    if (elapsedTimer.current) clearInterval(elapsedTimer.current);
  };

  const toggleRecord = async () => {
    if (recording) {
      cameraRef.current?.stopRecording();
      return;
    }
    if (!micPerm?.granted) await requestMic();
    setRecording(true);
    startElapsed();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    try {
      const v = await cameraRef.current?.recordAsync({ maxDuration: 120 });
      if (v?.uri) {
        setLastThumb(v.uri);
        try {
          await saveToGallery(v.uri);
          toast("Vídeo salvo na galeria", "success");
        } catch {
          toast("Vídeo gravado — conceda acesso à galeria", "info");
        }
      }
    } catch {
      toast("Falha na gravação", "error");
    } finally {
      setRecording(false);
      stopElapsed();
    }
  };

  const onShutter = () => {
    if (!camReady) return;
    if (mode === "video") return toggleRecord();
    if (timerSel > 0) runCountdown(takePhoto);
    else takePhoto();
  };

  const cycleFlash = () => setFlash((f) => (f === "off" ? "auto" : f === "auto" ? "on" : "off"));
  const flashIcon = flash === "off" ? "flash-off" : flash === "auto" ? "flash-auto" : "flash";

  const pinch = Gesture.Pinch()
    .onBegin(() => {
      pinchBase.current = zoomRef.current;
    })
    .onUpdate((e) => {
      const n = clamp(pinchBase.current + (e.scale - 1) * 0.4, 0, 1);
      runOnJS(setZoomBoth)(n);
    });

  const granted = camPerm?.granted;
  const blocked = camPerm && !camPerm.granted && !camPerm.canAskAgain;

  const currentResLabel = (() => {
    if (!sizes.length) return mode === "video" ? "VÍDEO" : "FOTO";
    const top = [...sizes].map((s) => ({ s, ...describeSize(s) })).sort((a, b) => b.mp - a.mp)[0];
    return `${top.mp.toFixed(0)} MP`;
  })();

  return (
    <View style={styles.root}>
      {/* Camera preview */}
      {granted ? (
        <GestureDetector gesture={pinch}>
          <CameraView
            ref={cameraRef}
            style={StyleSheet.absoluteFill}
            facing={facing}
            mode={mode}
            flash={flash}
            enableTorch={mode === "video" ? torch : false}
            zoom={zoom}
            pictureSize={pictureSize}
            onCameraReady={onReady}
          />
        </GestureDetector>
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.permWrap]}>
          <MaterialCommunityIcons name="camera-off" size={48} color={C.onSurface3} />
          <Txt weight="semi" size={FS.lg} style={{ marginTop: S.md }}>
            Câmera bloqueada
          </Txt>
          <Txt size={FS.base} color={C.onSurface3} style={{ textAlign: "center", marginTop: S.xs, paddingHorizontal: S.xl }}>
            Permita o acesso à câmera para capturar fotos e vídeos.
          </Txt>
          <View style={{ marginTop: S.lg, width: 240 }}>
            <Button
              title={blocked ? "Abrir configurações" : "Permitir câmera"}
              icon="camera"
              testID="grant-camera-button"
              onPress={() => (blocked ? openAppSettings() : requestCam())}
            />
          </View>
        </View>
      )}

      {/* Grid overlay */}
      {settings.gridLines ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <View style={[styles.gridLineV, { left: "33.33%" }]} />
          <View style={[styles.gridLineV, { left: "66.66%" }]} />
          <View style={[styles.gridLineH, { top: "33.33%" }]} />
          <View style={[styles.gridLineH, { top: "66.66%" }]} />
        </View>
      ) : null}

      {/* Electronic level */}
      {levelOn ? (
        <View pointerEvents="none" style={styles.levelWrap}>
          <View style={[styles.levelLine, { transform: [{ rotate: `${roll * 57.2958}deg` }] }]} />
          <View style={styles.levelCenter} />
        </View>
      ) : null}

      {/* Countdown */}
      {countdown != null ? (
        <View pointerEvents="none" style={styles.countdown}>
          <Txt mono weight="bold" size={96} color="#fff">
            {countdown}
          </Txt>
        </View>
      ) : null}

      {/* Top bar */}
      <View style={[styles.topBar, { paddingTop: insets.top + S.sm }]}>
        <View style={styles.row}>
          <View style={styles.chip}>
            <Txt mono size={FS.sm} weight="semi" color="#fff">
              {currentResLabel}
            </Txt>
          </View>
          <Pressable testID="flash-chip" onPress={mode === "video" ? () => setTorch((t) => !t) : cycleFlash} style={styles.chipIcon}>
            <MaterialCommunityIcons
              name={mode === "video" ? (torch ? "flashlight" : "flashlight-off") : (flashIcon as any)}
              size={16}
              color={(mode === "video" ? torch : flash !== "off") ? C.amber : "#fff"}
            />
          </Pressable>
          <View style={[styles.chip, { backgroundColor: textLiteral ? C.brandSoft : C.glass }]}>
            <MaterialCommunityIcons name={textLiteral ? "text-recognition" : "auto-fix"} size={14} color={textLiteral ? C.onBrandSoft : C.brand} />
            <Txt mono size={FS.sm} weight="semi" color={textLiteral ? C.onBrandSoft : C.brand} style={{ marginLeft: 4 }}>
              {textLiteral ? "TEXTO" : "IA"}
            </Txt>
          </View>
        </View>
        <Pressable testID="open-settings-button" onPress={() => router.push("/settings")} style={styles.chipIcon}>
          <MaterialCommunityIcons name="cog" size={20} color="#fff" />
        </Pressable>
      </View>

      {/* Left vertical strip */}
      <View style={[styles.leftStrip, { top: insets.top + 64 }]}>
        <StripBtn icon={flashIcon as any} active={flash !== "off"} onPress={cycleFlash} testID="strip-flash" disabled={mode === "video"} />
        <StripBtn icon="grid" active={settings.gridLines} onPress={() => updateSettings({ gridLines: !settings.gridLines })} testID="strip-grid" />
        <StripBtn
          icon="timer-outline"
          active={timerSel > 0}
          label={timerSel > 0 ? `${timerSel}s` : undefined}
          onPress={() => setTimerSel((t) => (t === 0 ? 3 : t === 3 ? 10 : 0))}
          testID="strip-timer"
        />
        <StripBtn icon="spirit-level" active={levelOn} onPress={() => setLevelOn((l) => !l)} testID="strip-level" />
      </View>

      {/* Recording indicator */}
      {recording ? (
        <View style={[styles.recBadge, { top: insets.top + 8 }]} pointerEvents="none">
          <View style={styles.recDot} />
          <Txt mono weight="semi" size={FS.base} color="#fff">
            {String(Math.floor(elapsed / 60)).padStart(2, "0")}:{String(elapsed % 60).padStart(2, "0")}
          </Txt>
        </View>
      ) : null}

      {/* Bottom controls */}
      <View style={[styles.bottom, { paddingBottom: insets.bottom + S.md }]}>
        {/* Zoom pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.zoomRow}
        >
          {ZOOM_STOPS.map((s) => {
            const active = Math.abs(zoom - s.z) < 0.08;
            const accent = s.label === "Máx" ? C.amber : C.brand;
            return (
              <Pressable
                key={s.label}
                testID={`zoom-${s.label}`}
                onPress={() => {
                  setZoomBoth(s.z);
                  Haptics.selectionAsync().catch(() => {});
                }}
                style={[styles.zoomPill, active && { backgroundColor: accent + "26", borderColor: accent }]}
              >
                <Txt mono size={FS.sm} weight={active ? "semi" : "regular"} color={active ? accent : "#fff"}>
                  {s.label}
                </Txt>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Mode row */}
        <View style={styles.modeRow}>
          <ModeTab label="FOTO" active={mode === "picture"} onPress={() => setMode("picture")} testID="mode-photo" />
          <ModeTab label="VÍDEO" active={mode === "video"} onPress={() => setMode("video")} testID="mode-video" />
          <ModeTab label="PRO" onPress={() => setPanel("pro")} testID="mode-pro" />
          <ModeTab label="IA" accent={C.brand} onPress={() => setPanel("ai")} testID="mode-ai" />
        </View>

        {/* Shutter row */}
        <View style={styles.shutterRow}>
          <Pressable testID="gallery-button" onPress={() => router.push("/gallery")} style={styles.thumbBtn}>
            {lastThumb ? (
              <Image source={{ uri: lastThumb }} style={styles.thumbImg} contentFit="cover" />
            ) : (
              <MaterialCommunityIcons name="image-multiple" size={22} color="#fff" />
            )}
          </Pressable>

          <Pressable testID="shutter-button" onPress={onShutter} style={styles.shutterOuter}>
            <View
              style={[
                styles.shutterInner,
                mode === "video" && (recording ? styles.shutterRecActive : styles.shutterRec),
              ]}
            />
          </Pressable>

          <Pressable testID="flip-button" onPress={() => setFacing((f) => (f === "back" ? "front" : "back"))} style={styles.thumbBtn}>
            <MaterialCommunityIcons name="camera-flip" size={24} color="#fff" />
          </Pressable>
        </View>
      </View>

      {/* PRO / AI panel */}
      <Modal visible={panel !== null} transparent animationType="slide" onRequestClose={() => setPanel(null)}>
        <Pressable style={styles.sheetBackdrop} onPress={() => setPanel(null)} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + S.lg }]}>
          <View style={styles.sheetHandle} />
          {panel === "pro" ? (
            <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
              <Txt mono weight="bold" size={FS.xl} style={{ marginBottom: S.md }}>
                Controles Pro
              </Txt>
              <Txt mono size={FS.sm} weight="semi" color={C.brand} style={{ marginBottom: S.sm }}>
                RESOLUÇÃO DE FOTO
              </Txt>
              {sizes.length ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.sm, paddingBottom: S.sm }}>
                  {[...sizes]
                    .map((s) => ({ s, ...describeSize(s) }))
                    .sort((a, b) => b.mp - a.mp)
                    .map((it) => {
                      const active = (pictureSize ?? sizes[0]) === it.s;
                      return (
                        <Pressable
                          key={it.s}
                          testID={`res-${it.s}`}
                          onPress={() => setPictureSize(it.s)}
                          style={[styles.resPill, active && { borderColor: C.brand, backgroundColor: C.brandSoft }]}
                        >
                          <Txt mono size={FS.sm} color={active ? C.onBrandSoft : "#fff"}>
                            {it.mp.toFixed(0)} MP
                          </Txt>
                          <Txt mono size={10} color={C.onSurface3}>
                            {it.s}
                          </Txt>
                        </Pressable>
                      );
                    })}
                </ScrollView>
              ) : (
                <Txt size={FS.sm} color={C.onSurface3} style={{ marginBottom: S.sm }}>
                  Disponível em aparelho real (lido via Camera2).
                </Txt>
              )}

              <View style={styles.proDivider} />
              <ToggleRow label="Linhas de grade" value={settings.gridLines} onValueChange={(v) => updateSettings({ gridLines: v })} testID="pro-grid" />
              <ToggleRow label="Nível eletrônico" desc="Horizonte por acelerômetro" value={levelOn} onValueChange={setLevelOn} testID="pro-level" />
              <View style={styles.kvRow}>
                <Txt size={FS.base} color={C.onSurface3}>
                  Temporizador
                </Txt>
                <View style={styles.row}>
                  {[0, 3, 10].map((t) => (
                    <Pressable key={t} testID={`timer-${t}`} onPress={() => setTimerSel(t)} style={[styles.miniPill, timerSel === t && { backgroundColor: C.brand }]}>
                      <Txt mono size={FS.sm} color={timerSel === t ? C.onBrand : "#fff"}>
                        {t === 0 ? "Off" : `${t}s`}
                      </Txt>
                    </Pressable>
                  ))}
                </View>
              </View>
              <Txt size={FS.sm} color={C.onSurface3} style={{ marginTop: S.md, lineHeight: 18 }}>
                ISO, obturador e balanço de branco manuais não são expostos pela API da câmera neste
                aparelho — por isso ficam ocultos em vez de inoperantes.
              </Txt>
            </ScrollView>
          ) : (
            <View>
              <Txt mono weight="bold" size={FS.xl} style={{ marginBottom: S.md }}>
                Inteligência Artificial
              </Txt>
              <Pressable
                testID="ai-superres"
                style={styles.aiCard}
                onPress={() => {
                  setPanel(null);
                  if (lastThumb && !lastThumb.startsWith("ph")) {
                    router.push({ pathname: "/upscale", params: { uri: lastThumb, name: "Captura" } });
                  } else {
                    router.push("/gallery");
                  }
                }}
              >
                <View style={[styles.aiIcon, { backgroundColor: C.brandSoft }]}>
                  <MaterialCommunityIcons name="image-filter-center-focus-strong" size={22} color={C.brand} />
                </View>
                <View style={{ flex: 1 }}>
                  <Txt weight="semi" size={FS.base}>
                    Super-resolução
                  </Txt>
                  <Txt size={FS.sm} color={C.onSurface3}>
                    Amplie a última foto com Real-ESRGAN
                  </Txt>
                </View>
                <MaterialCommunityIcons name="chevron-right" size={22} color={C.onSurface3} />
              </Pressable>

              <View style={styles.aiCard}>
                <View style={[styles.aiIcon, { backgroundColor: "#1E1B3A" }]}>
                  <MaterialCommunityIcons name="text-recognition" size={22} color="#A78BFA" />
                </View>
                <View style={{ flex: 1 }}>
                  <Txt weight="semi" size={FS.base}>
                    Texto Literal
                  </Txt>
                  <Txt size={FS.sm} color={C.onSurface3}>
                    Desativa a IA e preserva 100% do original
                  </Txt>
                </View>
                <ToggleRowInline value={textLiteral} onChange={setTextLiteral} />
              </View>

              <Txt size={FS.sm} color={C.onSurface3} style={{ marginTop: S.sm, lineHeight: 18 }}>
                A super-resolução envia a imagem ao serviço de IA (com consentimento). Modos como HDR
                multiframe e Night exigem APIs nativas e aparecem aqui assim que o aparelho os expõe.
              </Txt>
            </View>
          )}
          <Button title="Fechar" variant="secondary" onPress={() => setPanel(null)} style={{ marginTop: S.lg }} testID="close-panel-button" />
        </View>
      </Modal>

      {!granted && !camReady ? null : !camReady && granted ? (
        <View pointerEvents="none" style={styles.loading}>
          <ActivityIndicator color={C.brand} />
        </View>
      ) : null}
    </View>
  );
}

function ToggleRowInline({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable
      testID="ai-text-literal-toggle"
      onPress={() => onChange(!value)}
      style={[styles.inlineToggle, value && { backgroundColor: C.brand, borderColor: C.brand }]}
    >
      <View style={[styles.inlineKnob, value && { alignSelf: "flex-end" }]} />
    </Pressable>
  );
}

function StripBtn({
  icon,
  active,
  onPress,
  label,
  testID,
  disabled,
}: {
  icon: any;
  active?: boolean;
  onPress: () => void;
  label?: string;
  testID?: string;
  disabled?: boolean;
}) {
  return (
    <Pressable testID={testID} disabled={disabled} onPress={onPress} style={[styles.stripBtn, disabled && { opacity: 0.35 }]}>
      <MaterialCommunityIcons name={icon} size={20} color={active ? C.amber : "#fff"} />
      {label ? (
        <Txt mono size={9} color={C.amber} style={{ marginTop: 1 }}>
          {label}
        </Txt>
      ) : null}
    </Pressable>
  );
}

function ModeTab({
  label,
  active,
  onPress,
  accent = "#fff",
  testID,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
  accent?: string;
  testID?: string;
}) {
  return (
    <Pressable testID={testID} onPress={onPress} style={styles.modeTab}>
      <Txt mono size={FS.base} weight={active ? "bold" : "medium"} color={active ? C.amber : accent} style={{ opacity: active ? 1 : 0.7 }}>
        {label}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000" },
  row: { flexDirection: "row", alignItems: "center", gap: S.sm },
  permWrap: { alignItems: "center", justifyContent: "center", backgroundColor: "#0A0A0A" },
  topBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: S.md,
    paddingBottom: S.sm,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.glass,
    borderRadius: R.pill,
    paddingHorizontal: S.md,
    height: 30,
  },
  chipIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.glass,
    alignItems: "center",
    justifyContent: "center",
  },
  leftStrip: { position: "absolute", left: S.sm, gap: S.sm },
  stripBtn: {
    width: 40,
    height: 40,
    borderRadius: R.md,
    backgroundColor: C.glass,
    alignItems: "center",
    justifyContent: "center",
  },
  gridLineV: { position: "absolute", top: 0, bottom: 0, width: StyleSheet.hairlineWidth, backgroundColor: "rgba(255,255,255,0.3)" },
  gridLineH: { position: "absolute", left: 0, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: "rgba(255,255,255,0.3)" },
  levelWrap: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center" },
  levelLine: { width: 160, height: 2, backgroundColor: C.amber, borderRadius: 2 },
  levelCenter: { position: "absolute", width: 8, height: 8, borderRadius: 4, borderWidth: 1, borderColor: "#fff" },
  countdown: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.35)" },
  recBadge: {
    position: "absolute",
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.5)",
    borderRadius: R.pill,
    paddingHorizontal: S.md,
    paddingVertical: 4,
    gap: 6,
  },
  recDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.error },
  bottom: { position: "absolute", left: 0, right: 0, bottom: 0, paddingTop: S.sm },
  zoomRow: { gap: S.sm, paddingHorizontal: S.lg, alignSelf: "center", flexGrow: 1, justifyContent: "center" },
  zoomPill: {
    minWidth: 40,
    height: 34,
    borderRadius: R.pill,
    borderWidth: 1,
    borderColor: "transparent",
    backgroundColor: "rgba(0,0,0,0.4)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: S.sm,
    flexShrink: 0,
  },
  modeRow: { flexDirection: "row", justifyContent: "center", gap: S.xl, marginTop: S.md, marginBottom: S.sm },
  modeTab: { paddingVertical: S.xs, paddingHorizontal: S.sm },
  shutterRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: S.xl, marginTop: S.xs },
  thumbBtn: {
    width: 52,
    height: 52,
    borderRadius: R.md,
    backgroundColor: C.glass,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: C.borderStrong,
  },
  thumbImg: { width: "100%", height: "100%" },
  shutterOuter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 4,
    borderColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  shutterInner: { width: 60, height: 60, borderRadius: 30, backgroundColor: "#fff" },
  shutterRec: { backgroundColor: C.error, borderRadius: 30 },
  shutterRecActive: { backgroundColor: C.error, width: 30, height: 30, borderRadius: 8 },
  sheetBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)" },
  sheet: {
    backgroundColor: C.surface2,
    borderTopLeftRadius: R.lg,
    borderTopRightRadius: R.lg,
    padding: S.lg,
    borderTopWidth: 1,
    borderColor: C.border,
  },
  sheetHandle: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: C.borderStrong, marginBottom: S.md },
  proDivider: { height: StyleSheet.hairlineWidth, backgroundColor: C.border, marginVertical: S.md },
  kvRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: S.md },
  miniPill: {
    minWidth: 40,
    height: 32,
    borderRadius: R.pill,
    backgroundColor: C.surface3,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: S.sm,
    paddingHorizontal: S.sm,
  },
  resPill: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: R.md,
    paddingHorizontal: S.md,
    paddingVertical: S.sm,
    alignItems: "center",
    backgroundColor: C.surface3,
  },
  aiCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.surface3,
    borderRadius: R.md,
    padding: S.md,
    marginBottom: S.sm,
  },
  aiIcon: { width: 44, height: 44, borderRadius: R.md, alignItems: "center", justifyContent: "center", marginRight: S.md },
  inlineToggle: { width: 44, height: 26, borderRadius: 13, backgroundColor: C.surface, borderWidth: 1, borderColor: C.borderStrong, padding: 3, justifyContent: "center" },
  inlineKnob: { width: 18, height: 18, borderRadius: 9, backgroundColor: "#fff" },
  loading: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center" },
});
