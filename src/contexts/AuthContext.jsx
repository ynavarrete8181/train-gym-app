import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import apiClient, { normalizeApiError, onSesionVencida } from "../services/apiClient";
import { clearSession, getStoredSession, saveSession } from "../services/authStorage";
import { registerPushDevice } from "../features/notificaciones/services/pushNotificationService";

const AuthContext = createContext(null);

// Funciones del rol (id_menu), las mismas que arman el menú de la web.
// Se guardan con el usuario para mostrar u ocultar la sección de Gestión.
const conPermisos = (usuario, menuItems) => {
  if (!usuario) return null;
  if (!Array.isArray(menuItems)) return usuario;
  const permisos = menuItems.flatMap((grupo) => (grupo?.subItems || []).map((funcion) => funcion?.id_menu)).filter(Boolean);
  return { ...usuario, permisos };
};

export const tienePermiso = (usuario, idMenu) => Array.isArray(usuario?.permisos) && usuario.permisos.includes(idMenu);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [booting, setBooting] = useState(true);

  const persistSession = useCallback(async (nextToken, nextUser) => {
    await saveSession({ token: nextToken, user: nextUser });
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  useEffect(() => {
    const bootstrap = async () => {
      try {
        const stored = await getStoredSession();
        if (!stored.accessToken) {
          setUser(null);
          setToken(null);
          return;
        }

        setToken(stored.accessToken);

        try {
          const { data: profile } = await apiClient.get("/base/auth/me");
          const normalizedUser = conPermisos(profile?.datos?.usuario || profile?.user || profile?.usuario || null, profile?.datos?.menuItems);
          if (!normalizedUser) throw new Error("La API no devolvió el usuario.");
          await persistSession(stored.accessToken, normalizedUser);
        } catch (_error) {
          await clearSession();
          setUser(null);
          setToken(null);
        }
      } finally {
        setBooting(false);
      }
    };

    bootstrap();
  }, [persistSession]);

  useEffect(() => {
    onSesionVencida(async () => {
      await clearSession();
      setToken(null);
      setUser(null);
    });
    return () => onSesionVencida(null);
  }, []);

  useEffect(() => {
    if (!token || !user) {
      return;
    }

    registerPushDevice().catch(() => {
      // El registro push no debe bloquear el uso normal de la app.
    });
  }, [token, user]);

  const signIn = useCallback(async (credentials) => {
    try {
      const identificador = String(credentials?.identificador || "").trim();
      const { data } = await apiClient.post("/base/auth/login", {
        identificador,
        password: credentials?.password || "",
      });
      const nextToken = data?.datos?.token || data?.token || data?.access_token || null;
      const nextUser = conPermisos(data?.datos?.usuario || data?.user || null, data?.datos?.menuItems);

      if (!nextToken || !nextUser) {
        throw new Error("El backend no devolvió una sesión válida.");
      }

      await persistSession(nextToken, nextUser);
      return nextUser;
    } catch (error) {
      throw new Error(normalizeApiError(error, "No se pudo iniciar sesión."));
    }
  }, [persistSession]);

  const refreshUser = useCallback(async () => {
    if (!token) {
      return null;
    }

    const { data: profile } = await apiClient.get("/base/auth/me");
    const nextUser = conPermisos(profile?.datos?.usuario || profile?.user || profile?.usuario || null, profile?.datos?.menuItems);
    if (!nextUser) throw new Error("La API no devolvió el usuario.");
    await persistSession(token, nextUser);
    return nextUser;
  }, [persistSession, token]);

  const updateUser = useCallback(
    async (nextUser) => {
      if (!token || !nextUser) {
        return;
      }

      await persistSession(token, nextUser);
    },
    [persistSession, token]
  );

  const signOut = useCallback(async () => {
    try {
      if (token) {
        await apiClient.post("/base/auth/logout");
      }
    } catch (_error) {
      // Si el token ya expiró o el backend no responde, igual cerramos la sesión local.
    }

    await clearSession();
    setToken(null);
    setUser(null);
  }, [token]);

  const value = useMemo(
    () => ({
      user,
      token,
      booting,
      isAuthenticated: Boolean(token),
      signIn,
      signOut,
      refreshUser,
      updateUser,
    }),
    [user, token, booting, signIn, signOut, refreshUser, updateUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth debe usarse dentro de AuthProvider.");
  }
  return context;
};
