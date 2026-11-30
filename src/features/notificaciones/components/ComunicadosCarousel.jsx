import { Image, Linking, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { Text } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { colors } from "../../../styles/colors";
import { normalizeAssetUrl } from "../../../services/apiClient";

// Comunicados que la administración publica en "Carrusel app" (Notificaciones → Comunicados).
// Sin comunicados no se muestra nada.
export default function ComunicadosCarousel({ items = [] }) {
  const { width } = useWindowDimensions();
  const cardWidth = Math.max(280, width - 40);
  const comunicados = (Array.isArray(items) ? items : []).filter(item => item && item.titulo);
  if (!comunicados.length) return null;

  return (
    <View>
      <View style={styles.sectionHeader}>
        <Text style={styles.heading}>Novedades REVIVE</Text>
        {comunicados.length > 1 ? <Text style={styles.sectionMeta}>Desliza para ver más →</Text> : null}
      </View>
      <View style={styles.viewport}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast"
          snapToInterval={cardWidth + 12} snapToAlignment="start" contentContainerStyle={styles.carouselContent}>
          {comunicados.map(item => (
            <View key={String(item.id)} style={[styles.card, { width: cardWidth }]}>
              {item.imagen_url
                ? <Image source={{ uri: normalizeAssetUrl(item.imagen_url) }} style={styles.image} resizeMode="cover" />
                : <View style={[styles.image, styles.imageEmpty]}><MaterialCommunityIcons name="bullhorn-outline" size={40} color={colors.accentDark} /></View>}
              <View style={styles.copy}>
                <Text style={styles.title} numberOfLines={2}>{item.titulo}</Text>
                {item.descripcion ? <Text style={styles.description} numberOfLines={3}>{item.descripcion}</Text> : null}
                {item.accion_url ? (
                  <Pressable style={styles.action} accessibilityRole="link" onPress={() => Linking.openURL(item.accion_url).catch(() => {})}>
                    <Text style={styles.actionText}>{item.accion_etiqueta || "Ver más"}</Text>
                    <MaterialCommunityIcons name="arrow-right" size={16} color={colors.accentDark} />
                  </Pressable>
                ) : null}
              </View>
            </View>
          ))}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  heading: { fontSize: 18, fontWeight: "900", color: colors.text },
  sectionMeta: { fontSize: 10, fontWeight: "800", color: colors.primaryStrong },
  viewport: { marginHorizontal: -20 },
  carouselContent: { paddingHorizontal: 20, paddingBottom: 4, gap: 12 },
  card: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 18, overflow: "hidden", shadowColor: colors.shadow, shadowOffset: { width: 0, height: 5 }, shadowOpacity: 1, shadowRadius: 12, elevation: 3 },
  image: { width: "100%", height: 140, backgroundColor: "#F8FAFC" },
  imageEmpty: { alignItems: "center", justifyContent: "center" },
  copy: { paddingHorizontal: 15, paddingVertical: 13, gap: 5 },
  title: { fontSize: 16, lineHeight: 20, fontWeight: "900", color: colors.text },
  description: { fontSize: 12, lineHeight: 17, color: colors.textSoft },
  action: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  actionText: { fontSize: 13, fontWeight: "900", color: colors.accentDark },
});
