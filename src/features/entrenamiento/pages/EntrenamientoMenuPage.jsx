import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppAviso from "../../../components/common/AppAviso";
import AppHeader from "../../../components/common/AppHeader";
import AppOpcion from "../../../components/common/AppOpcion";
import { tienePermiso, useAuth } from "../../../contexts/AuthContext";
import { getScreenBottomPadding } from "../../../styles/layout";
import { planificacionStyles as styles } from "../components/planificacionStyles";
import { PERMISOS_ENTRENAMIENTO as P } from "../services/planificacionService";

const OPCIONES = [
  { permiso: P.planificacion, icon: "calendar-account-outline", titulo: "Deportistas", detalle: "Plan, RM, pretemporada y quién lo ejecuta", route: "/(tabs)/explore/planificacion" },
  { permiso: P.rutinas, icon: "view-week-outline", titulo: "Rutinas", detalle: "Rutinas modelo por mes, semana y día", route: "/(tabs)/explore/rutinas-modelo" },
  { permiso: P.planificacion, icon: "television", titulo: "Pizarra", detalle: "Qué rutinas se ven hoy en cada sede", route: "/(tabs)/explore/pizarra" },
  { permiso: P.ejercicios, icon: "dumbbell", titulo: "Ejercicios", detalle: "Catálogo, videos y a cuáles se les toma RM", route: "/(tabs)/explore/ejercicios" },
];

/** Menú de Entrenamiento de quien planifica: cada opción aparece según el rol, como en la web. */
export default function EntrenamientoMenuPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const visibles = OPCIONES.filter((o) => tienePermiso(user, o.permiso));

  return <View style={styles.root}>
    <AppHeader showBack title="Entrenamiento" subtitle="Planificación de las rutinas" />
    <ScrollView contentContainerStyle={[styles.content, { paddingBottom: getScreenBottomPadding(insets.bottom, 24) }]}>
      {visibles.map(({ permiso, route, ...opcion }) => <AppOpcion key={route} {...opcion} onPress={() => router.push(route)} />)}
      {visibles.length ? null : <AppAviso tipo="warning">Tu rol no tiene funciones de planificación.</AppAviso>}
    </ScrollView>
  </View>;
}
