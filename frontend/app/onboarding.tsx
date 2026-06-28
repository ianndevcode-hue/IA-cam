import React, { useState } from "react";
import { Dimensions, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCameraPermissions, useMicrophonePermissions } from "expo-camera";
import * as MediaLibrary from "expo-media-library";

import { Button, Screen, Txt } from "@/src/components/ui";
import { C, FS, R, S } from "@/src/theme/tokens";
import { useApp } from "@/src/state/AppContext";
import { openAppSettings } from "@/src/lib/permissions";

const { width } = Dimensions.get("window");

const SLIDES = [
  {
    icon: "camera-iris" as const,
    title: "Bem-vindo ao\nIACam Edge AI",
    desc: "Câmera profissional com aprimoramento por IA real — foto, vídeo e super-resolução.",
    bullets: [
      ["image-filter-center-focus", "Super-resolução Real-ESRGAN"],
      ["magnify-scan", "Zoom digital com ampliação"],
      ["image-multiple", "Galeria, editor e fila de IA"],
      ["shield-check", "Processamento com consentimento"],
    ],
    image: "https://images.unsplash.com/photo-1611416457332-946853cc75d6?crop=entropy&cs=srgb&fm=jpg&q=80&w=900",
  },
  {
    icon: "image-filter-center-focus" as const,
    title: "Imagens mais nítidas\ncom IA",
    desc: "Amplie e recupere detalhes com modelos Real-ESRGAN — a mesma família do Upscayl, sem reconstrução inventada.",
    bullets: [
      ["arrow-expand-all", "Ampliação 2× e 4×"],
      ["face-recognition", "Preservação de rostos"],
      ["compare", "Comparador antes/depois"],
    ],
    image: "https://images.unsplash.com/photo-1506863530036-1efeddceb993?crop=entropy&cs=srgb&fm=jpg&q=80&w=900",
  },
  {
    icon: "text-recognition" as const,
    title: "Seus textos sempre\npreservados",
    desc: "O modo Texto Literal desativa qualquer processamento de IA, mantendo 100% do original — nada de adivinhar números ou placas.",
    bullets: [
      ["lock-check", "Original sempre preservado"],
      ["cloud-off-outline", "Local por padrão, sem upload automático"],
      ["map-marker-off", "Remoção opcional de localização EXIF"],
    ],
    image: "https://images.unsplash.com/photo-1513061379709-ef0cd1695189?crop=entropy&cs=srgb&fm=jpg&q=80&w=900",
  },
];

export default function Onboarding() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { completeOnboarding } = useApp();
  const [step, setStep] = useState(0);

  const [camPerm, requestCam] = useCameraPermissions();
  const [micPerm, requestMic] = useMicrophonePermissions();
  const [mediaPerm, requestMedia] = MediaLibrary.usePermissions();

  const isPermStep = step === SLIDES.length;

  const finish = async () => {
    await completeOnboarding();
    router.replace("/camera");
  };

  const requestAll = async () => {
    await requestCam();
    await requestMic();
    await requestMedia();
  };

  const permItems = [
    {
      icon: "camera" as const,
      label: "Câmera",
      desc: "Capturar fotos e vídeos",
      granted: camPerm?.granted,
      blocked: camPerm && !camPerm.granted && !camPerm.canAskAgain,
    },
    {
      icon: "microphone" as const,
      label: "Microfone",
      desc: "Áudio dos vídeos",
      granted: micPerm?.granted,
      blocked: micPerm && !micPerm.granted && !micPerm.canAskAgain,
    },
    {
      icon: "folder-image" as const,
      label: "Galeria",
      desc: "Salvar e ver suas mídias",
      granted: mediaPerm?.granted,
      blocked: mediaPerm && !mediaPerm.granted && !mediaPerm.canAskAgain,
    },
  ];

  const anyBlocked = permItems.some((p) => p.blocked);

  return (
    <Screen>
      <View style={{ flex: 1, paddingTop: insets.top + S.lg, paddingBottom: insets.bottom + S.lg }}>
        {!isPermStep ? (
          <ScrollView contentContainerStyle={styles.slide} showsVerticalScrollIndicator={false}>
            <View style={styles.iconBubble}>
              <MaterialCommunityIcons name={SLIDES[step].icon} size={34} color={C.brand} />
            </View>
            <Txt mono weight="bold" size={FS.xxxl} style={styles.title}>
              {SLIDES[step].title}
            </Txt>
            <Txt size={FS.lg} color={C.onSurface3} style={styles.desc}>
              {SLIDES[step].desc}
            </Txt>
            <Image
              source={{ uri: SLIDES[step].image }}
              style={styles.hero}
              contentFit="cover"
              transition={250}
            />
            <View style={{ width: "100%", marginTop: S.lg }}>
              {SLIDES[step].bullets.map(([ic, tx]) => (
                <View key={tx} style={styles.bullet}>
                  <MaterialCommunityIcons name={ic as any} size={20} color={C.brand} />
                  <Txt size={FS.base} style={{ marginLeft: S.md }}>
                    {tx}
                  </Txt>
                </View>
              ))}
            </View>
          </ScrollView>
        ) : (
          <ScrollView contentContainerStyle={styles.slide} showsVerticalScrollIndicator={false}>
            <View style={styles.iconBubble}>
              <MaterialCommunityIcons name="shield-key" size={34} color={C.brand} />
            </View>
            <Txt mono weight="bold" size={FS.xxl} style={styles.title}>
              Permissões necessárias
            </Txt>
            <Txt size={FS.base} color={C.onSurface3} style={styles.desc}>
              Para oferecer todos os recursos, o app precisa do seguinte. A localização é opcional.
            </Txt>
            <View style={{ width: "100%", marginTop: S.md }}>
              {permItems.map((p) => (
                <View key={p.label} style={styles.permRow}>
                  <View style={styles.permIcon}>
                    <MaterialCommunityIcons name={p.icon} size={22} color={C.onSurface2} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Txt size={FS.base} weight="medium">
                      {p.label}
                    </Txt>
                    <Txt size={FS.sm} color={C.onSurface3}>
                      {p.desc}
                    </Txt>
                  </View>
                  <MaterialCommunityIcons
                    name={p.granted ? "check-circle" : p.blocked ? "alert-circle" : "circle-outline"}
                    size={22}
                    color={p.granted ? C.success : p.blocked ? C.warning : C.onSurface3}
                  />
                </View>
              ))}
            </View>
            {anyBlocked ? (
              <Pressable onPress={openAppSettings} style={styles.settingsLink}>
                <MaterialCommunityIcons name="cog" size={16} color={C.brand} />
                <Txt size={FS.sm} color={C.brand} style={{ marginLeft: S.xs }}>
                  Abrir configurações do sistema
                </Txt>
              </Pressable>
            ) : null}
          </ScrollView>
        )}

        {/* dots */}
        <View style={styles.dots}>
          {[...SLIDES, "perm"].map((_, i) => (
            <View key={i} style={[styles.dot, i === step && styles.dotActive]} />
          ))}
        </View>

        <View style={{ paddingHorizontal: S.xl, gap: S.sm }}>
          {!isPermStep ? (
            <Button title="Próximo" testID="onboarding-next-button" onPress={() => setStep(step + 1)} />
          ) : (
            <>
              <Button
                title="Conceder permissões"
                icon="shield-check"
                testID="onboarding-grant-button"
                onPress={requestAll}
              />
              <Button
                title="Começar"
                variant="ghost"
                testID="onboarding-start-button"
                onPress={finish}
              />
            </>
          )}
          {!isPermStep ? (
            <Pressable onPress={() => setStep(SLIDES.length)} style={{ alignItems: "center", paddingVertical: S.sm }}>
              <Txt size={FS.sm} color={C.onSurface3}>
                Pular
              </Txt>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  slide: { alignItems: "center", paddingHorizontal: S.xl, paddingBottom: S.lg },
  iconBubble: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: C.brandSoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: S.lg,
  },
  title: { textAlign: "center", lineHeight: 38 },
  desc: { textAlign: "center", marginTop: S.md, lineHeight: 22 },
  hero: {
    width: width - S.xl * 2,
    height: 200,
    borderRadius: R.lg,
    marginTop: S.xl,
    backgroundColor: C.surface2,
  },
  bullet: { flexDirection: "row", alignItems: "center", paddingVertical: S.sm },
  permRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.surface2,
    borderRadius: R.md,
    padding: S.md,
    marginBottom: S.sm,
  },
  permIcon: {
    width: 40,
    height: 40,
    borderRadius: R.md,
    backgroundColor: C.surface3,
    alignItems: "center",
    justifyContent: "center",
    marginRight: S.md,
  },
  settingsLink: { flexDirection: "row", alignItems: "center", marginTop: S.md },
  dots: { flexDirection: "row", justifyContent: "center", gap: 6, paddingVertical: S.lg },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.surface3 },
  dotActive: { backgroundColor: C.brand, width: 20 },
});
