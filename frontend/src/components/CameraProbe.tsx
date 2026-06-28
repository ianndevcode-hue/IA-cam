import React, { useEffect, useState } from "react";
import { Platform, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";

// Mounts an offscreen CameraView purely to read the real supported photo
// resolutions from the hardware via getAvailablePictureSizesAsync().
// Web has no such API, so it no-ops there.
export function CameraProbe({ onSizes }: { onSizes: (sizes: string[]) => void }) {
  const [perm] = useCameraPermissions();
  const [ready, setReady] = useState(false);
  const ref = React.useRef<CameraView>(null);

  useEffect(() => {
    if (!ready || Platform.OS === "web") return;
    (async () => {
      try {
        const sizes = await ref.current?.getAvailablePictureSizesAsync();
        if (sizes && sizes.length) onSizes(sizes);
      } catch {
        // unsupported on this device/platform
      }
    })();
  }, [ready, onSizes]);

  if (Platform.OS === "web" || !perm?.granted) return null;

  return (
    <View style={{ width: 1, height: 1, opacity: 0, position: "absolute" }} pointerEvents="none">
      <CameraView ref={ref} style={{ width: 1, height: 1 }} onCameraReady={() => setReady(true)} />
    </View>
  );
}
