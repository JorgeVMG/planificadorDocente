import { Stack } from "expo-router";

export default function LayoutDocente() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "fade",
      }}
    />
  );
}
