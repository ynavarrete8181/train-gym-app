import { useState } from "react";
import { Alert, Image, ImageBackground, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { Redirect, useRouter } from "expo-router";
import { Button, Text, TextInput } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { normalizeApiError } from "../../../services/apiClient";
import { cambiarClaveTemporal } from "../services/claveService";
import AppButton from "../../../components/common/AppButton";
import CampoClave from "../../../components/common/CampoClave";
import LoadingView from "../../../components/common/LoadingView";
import RequisitosClave from "../../../components/common/RequisitosClave";
import { useAuth } from "../../../contexts/AuthContext";
import { colors } from "../../../styles/colors";
import { claveEsSegura } from "../../../utils/claveSegura";

export default function CambiarPasswordTemporalPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { booting, isAuthenticated, user, refreshUser, signOut } = useAuth();
  const [form, setForm] = useState({
    password_actual: "",
    password: "",
    password_confirmation: "",
  });
  const [submitting, setSubmitting] = useState(false);

  if (booting) {
    return <LoadingView message="Validando sesión..." />;
  }

  if (!isAuthenticated) {
    return <Redirect href="/login" />;
  }

  if (!user?.requiere_cambio_password) {
    return <Redirect href="/(tabs)/home" />;
  }

  const puedeGuardar = Boolean(form.password_actual.trim()) && claveEsSegura(form.password.trim())
    && form.password.trim() === form.password_confirmation.trim();

  const setField = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async () => {
    const actual = form.password_actual.trim();
    const nueva = form.password.trim();

    setSubmitting(true);
    try {
      await cambiarClaveTemporal(actual, nueva);
      await refreshUser();
      Alert.alert("Contraseña actualizada", "Ya puedes usar la aplicación normalmente.");
      router.replace("/(tabs)/home");
    } catch (error) {
      Alert.alert(
        "No se pudo cambiar",
        normalizeApiError(error, "Verifica la clave temporal e intenta nuevamente.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  const nombre = String(user?.name || "").trim().split(/\s+/)[0];

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" bounces={false}>
        <ImageBackground source={require("../../../../assets/images/revive-gym-fondo.jpg")} resizeMode="cover"
          style={[styles.hero, { paddingTop: insets.top + 26 }]}>
          <View style={styles.velo} pointerEvents="none" />
          <Image source={require("../../../../assets/images/revive-official-home.png")} style={styles.logo} resizeMode="contain" accessibilityLabel="Revive Sports" />
          <Text style={styles.titulo}>{nombre ? `${nombre}, crea tu` : "Crea tu"}{"\n"}<Text style={styles.tituloOro}>contraseña</Text></Text>
          <Text style={styles.subtitulo}>Entraste con una clave temporal. Cámbiala por una que solo tú conozcas.</Text>
        </ImageBackground>

        <View style={[styles.hoja, { paddingBottom: Math.max(insets.bottom, 16) + 16 }]}>
          <CampoClave label="Clave temporal" value={form.password_actual} disabled={submitting}
            onChangeText={(value) => setField("password_actual", value)}
            left={<TextInput.Icon icon="key-outline" color={colors.goldDark} />} />
          <View style={styles.separador} />
          <CampoClave label="Nueva contraseña" value={form.password} disabled={submitting}
            onChangeText={(value) => setField("password", value)}
            left={<TextInput.Icon icon="lock-outline" color={colors.goldDark} />} />
          <CampoClave label="Repite la nueva contraseña" value={form.password_confirmation} disabled={submitting}
            onChangeText={(value) => setField("password_confirmation", value)}
            left={<TextInput.Icon icon="lock-check-outline" color={colors.goldDark} />} />

          <View style={styles.requisitos}>
            <RequisitosClave valor={form.password.trim()} confirmacion={form.password_confirmation.trim()} />
          </View>

          <AppButton mode="contained" icon="check" onPress={handleSubmit} loading={submitting} disabled={submitting || !puedeGuardar}
            style={styles.guardar} contentStyle={styles.guardarContenido}>
            Guardar y continuar
          </AppButton>
          <Button mode="text" textColor={colors.muted} onPress={signOut} disabled={submitting}>Cerrar sesión</Button>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.black },
  content: { flexGrow: 1 },
  hero: { paddingHorizontal: 26, paddingBottom: 58, backgroundColor: colors.black },
  velo: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(5,5,5,0.62)" },
  logo: { width: 150, height: 57, marginBottom: 28 },
  titulo: { color: colors.white, fontSize: 32, lineHeight: 38, fontWeight: "900" },
  tituloOro: { color: colors.gold, fontSize: 32, lineHeight: 38, fontWeight: "900" },
  subtitulo: { marginTop: 10, color: "rgba(255,255,255,0.8)", fontSize: 14.5, lineHeight: 21 },
  hoja: {
    flexGrow: 1,
    gap: 14,
    marginTop: -30,
    paddingHorizontal: 22,
    paddingTop: 28,
    borderTopWidth: 4,
    borderTopColor: colors.gold,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    backgroundColor: colors.white,
  },
  separador: { height: 1, marginVertical: 4, backgroundColor: colors.border },
  requisitos: { padding: 14, borderRadius: 16, backgroundColor: colors.surfaceSoft },
  guardar: { marginTop: 6, borderRadius: 16 },
  guardarContenido: { minHeight: 54 },
});
