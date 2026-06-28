import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { useApp } from "@/src/state/AppContext";
import { C } from "@/src/theme/tokens";

export default function Index() {
  const { hydrated, onboardingDone } = useApp();

  if (!hydrated) {
    return (
      <View style={{ flex: 1, backgroundColor: C.surface, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={C.brand} size="large" />
      </View>
    );
  }

  return <Redirect href={onboardingDone ? "/camera" : "/onboarding"} />;
}
