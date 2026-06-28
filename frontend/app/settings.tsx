import React from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button, Header, NavRow, Screen, SectionTitle, ToggleRow, Txt, useToast } from "@/src/components/ui";
import { C, FS, S } from "@/src/theme/tokens";
import { useApp } from "@/src/state/AppContext";

export default function Settings() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { settings, updateSettings, resetSettings } = useApp();
  const toast = useToast();

  return (
    <Screen>
      <Header title="Configurações" />
      <ScrollView contentContainerStyle={{ padding: S.lg, paddingBottom: insets.bottom + S.xxl }}>
        <SectionTitle>Câmera</SectionTitle>
        <View style={card}>
          <ToggleRow
            label="Linhas de grade"
            desc="Sobreposição 3×3 no visor"
            value={settings.gridLines}
            onValueChange={(v) => updateSettings({ gridLines: v })}
            testID="setting-grid"
          />
          <ToggleRow
            label="Preservar original"
            desc="Sempre manter o arquivo capturado intacto"
            value={settings.saveOriginal}
            onValueChange={(v) => updateSettings({ saveOriginal: v })}
            testID="setting-save-original"
          />
        </View>

        <SectionTitle>Inteligência Artificial</SectionTitle>
        <View style={card}>
          <NavRow
            icon="brain"
            label="Modelos de IA"
            right={settings.defaultModelId}
            onPress={() => router.push("/models")}
            testID="nav-models"
          />
          <ToggleRow
            label="Consentir upscaling em nuvem"
            desc="Autoriza enviar a imagem ao serviço de IA (fal.ai) para super-resolução"
            value={settings.consentCloudUpscale}
            onValueChange={(v) => updateSettings({ consentCloudUpscale: v })}
            testID="setting-consent"
          />
          <ToggleRow
            label="Processar apenas carregando"
            desc="Evita processar com a bateria na tomada apenas"
            value={settings.processOnlyWhileCharging}
            onValueChange={(v) => updateSettings({ processOnlyWhileCharging: v })}
            testID="setting-charging"
          />
        </View>

        <SectionTitle>Privacidade</SectionTitle>
        <View style={card}>
          <ToggleRow
            label="Remover localização (EXIF)"
            desc="Não embute coordenadas GPS nas imagens processadas"
            value={settings.stripExifLocation}
            onValueChange={(v) => updateSettings({ stripExifLocation: v })}
            testID="setting-exif"
          />
          <Txt size={FS.sm} color={C.onSurface3} style={{ marginTop: S.sm, lineHeight: 18 }}>
            Processamento local por padrão. Nenhuma mídia, rosto ou texto é coletado. O upload só ocorre
            quando você inicia um upscaling com IA e após consentimento.
          </Txt>
        </View>

        <SectionTitle>Ferramentas</SectionTitle>
        <View style={card}>
          <NavRow icon="cellphone-information" label="Diagnóstico do aparelho" onPress={() => router.push("/diagnostics")} testID="nav-diagnostics" />
          <NavRow icon="clipboard-check-outline" label="Relatório de compatibilidade" onPress={() => router.push("/report")} testID="nav-report" />
          <NavRow icon="thermometer" label="Monitor do sistema" onPress={() => router.push("/system")} testID="nav-system" />
          <NavRow icon="layers-triple" label="Fila de processamento" onPress={() => router.push("/queue")} testID="nav-queue" />
          <NavRow icon="image-multiple" label="Galeria" onPress={() => router.push("/gallery")} testID="nav-gallery" />
        </View>

        <SectionTitle>Sobre</SectionTitle>
        <View style={card}>
          <NavRow icon="license" label="Licenças e modelos" onPress={() => router.push("/models")} testID="nav-licenses" />
          <View style={{ paddingVertical: S.md, paddingHorizontal: S.lg }}>
            <Txt size={FS.base} color={C.onSurface2}>
              IACam Edge AI · v1.0.0
            </Txt>
            <Txt size={FS.sm} color={C.onSurface3} style={{ marginTop: 2 }}>
              Super-resolução via Real-ESRGAN (fal.ai). Câmera via Camera2 (expo-camera).
            </Txt>
          </View>
        </View>

        <View style={{ marginTop: S.xl }}>
          <Button
            title="Restaurar padrões"
            variant="secondary"
            icon="restore"
            testID="reset-settings-button"
            onPress={async () => {
              await resetSettings();
              toast("Configurações restauradas", "success");
            }}
          />
        </View>
      </ScrollView>
    </Screen>
  );
}

const card = { backgroundColor: C.surface2, borderRadius: 16, paddingHorizontal: S.lg, paddingVertical: S.xs };
