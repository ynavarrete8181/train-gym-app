import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppModal from "../../../components/common/AppModal";
import SmartVideoPlayer from "../../../components/common/SmartVideoPlayer";
import { useAuth } from "../../../contexts/AuthContext";
import { useDashboard } from "../hooks/useDashboard";
import HomeHero from "../components/HomeHero";
import MembershipSummary from "../components/MembershipSummary";
import ProductsShowcase from "../../ventas/components/ProductsShowcase";
import ComunicadosCarousel from "../../notificaciones/components/ComunicadosCarousel";
import HomeShortcuts from "../components/HomeShortcuts";
import GestionShortcuts from "../components/GestionShortcuts";
import NextWorkoutCard from "../components/NextWorkoutCard";
import AppWatermarkBackground from "../../../components/common/AppWatermarkBackground";
import { colors } from "../../../styles/colors";
import { getScreenBottomPadding } from "../../../styles/layout";
import { useRefreshOnFocus } from "../../../hooks/useRefreshOnFocus";

const HELP_VIDEO_SOURCE = process.env.EXPO_PUBLIC_HELP_VIDEO_URL || require("../../../../assets/videos/revive-app-demo.mp4");

export default function HomePage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef(null);
  const { user, refreshUser } = useAuth();
  const { data, loading, reload: recargarDashboard, productos, comunicados } = useDashboard();
  // Al recargar Inicio también se piden de nuevo los permisos: si en la web le asignan
  // una función al usuario (p. ej. Resumen del día), el acceso aparece sin cerrar sesión.
  const reload = useCallback(() => {
    recargarDashboard();
    refreshUser().catch(() => {});
  }, [recargarDashboard, refreshUser]);
  const [helpVisible, setHelpVisible] = useState(false);
  const { membresia, plan, usuario, proxima_reserva } = data || {};

  useRefreshOnFocus(scrollRef, reload, { skipInitial: true });

  if (loading && !data) return <View style={styles.loading}>
    <ActivityIndicator size="large" color={colors.accent} />
    <Text style={styles.loadingText}>Preparando tu experiencia REVIVE...</Text>
  </View>;

  return (
    <AppWatermarkBackground imageOpacity={0.18} style={styles.root}>
      <ScrollView ref={scrollRef} showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} tintColor={colors.accent} />}
        contentContainerStyle={{ paddingBottom: getScreenBottomPadding(insets.bottom, 35) }}>
        <HomeHero
          name={usuario || user?.name}
          plan={plan}
          topInset={insets.top}
          onHelp={() => setHelpVisible(true)}
          onNotifications={() => router.push("/(tabs)/explore/notificaciones")}
        />
        <View style={styles.membershipWrap}>
          <MembershipSummary membership={membresia} onPress={() => router.push("/(tabs)/explore/mis-membresias")} />
        </View>
        <View style={styles.sections}>
          <ComunicadosCarousel items={comunicados} />
          <ProductsShowcase products={productos} />
          <HomeShortcuts onNavigate={(path) => router.push(path)} />
          <GestionShortcuts user={user} onNavigate={(path) => router.push(path)} />
          <NextWorkoutCard booking={proxima_reserva} plan={plan}
            onBooking={() => router.push("/(tabs)/explore/reservas")}
            onRoutine={() => router.push("/(tabs)/routine")} />
        </View>
      </ScrollView>
      <AppModal visible={helpVisible} title="Cómo usar la app"
        subtitle="Descubre las funciones de REVIVE SPORTS"
        icon="play-circle-outline" onClose={() => setHelpVisible(false)}>
        <View style={styles.video}><SmartVideoPlayer url={HELP_VIDEO_SOURCE} /></View>
        <Text style={styles.help}>Consulta tus entrenamientos, reservas, membresías y servicios desde los accesos rápidos.</Text>
      </AppModal>
    </AppWatermarkBackground>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  loading: { flex: 1, backgroundColor: colors.background, alignItems: "center", justifyContent: "center" },
  loadingText: { marginTop: 12, color: colors.textSoft, fontWeight: "700" },
  membershipWrap: { marginTop: 16, marginHorizontal: 20 },
  sections: { paddingHorizontal: 20, gap: 25, paddingTop: 24 },
  video: { height: 220, borderRadius: 14, overflow: "hidden" },
  help: { marginTop: 12, color: colors.textSoft, fontSize: 13, lineHeight: 20 },
});