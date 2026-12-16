"use client";
import { useState, createContext, useCallback, useEffect } from "react";
import { useRouter } from "next/router";
import { useToast } from "@chakra-ui/react";

import { AuthInterface } from "@/types/Auth";
import { ProviderProps } from "@/types/Context";

const AuthContext = createContext<AuthInterface>({
  isAuthenticated: false,
  setAuthenticated: () => null,
  refreshAuthContext: () => null,
  logout: () => null,
});

function AuthProvider(props: ProviderProps) {
  const { children } = props;

  const [isAuthenticated, setAuthenticated] = useState<boolean>(false);
  const router = useRouter();
  const toast = useToast();

  useEffect(() => {
    setAuthenticated(!!window.localStorage.getItem("token"));
  }, []);

  const refreshAuthContext = useCallback(
    () => setAuthenticated(!!window.localStorage.getItem("token")),
    []
  );

  const logout = useCallback(() => {
    localStorage.removeItem("token");
    localStorage.removeItem("login");
    localStorage.removeItem("type");

    refreshAuthContext();
    if (router.pathname !== "/") {
      router.replace("/");
    }
  }, [refreshAuthContext, router]);

  useEffect(() => {
    const handleUnauthorized = () => {
      if (!window.localStorage.getItem("token")) return;
      logout();
      toast({
        id: "session-expired",
        title: "Sesión expirada",
        description: "Vuelve a iniciar sesión para continuar.",
        status: "warning",
        duration: 5000,
        isClosable: true,
      });
    };

    window.addEventListener("auth:unauthorized", handleUnauthorized);
    return () => {
      window.removeEventListener("auth:unauthorized", handleUnauthorized);
    };
  }, [logout, toast]);

  return (
    <AuthContext.Provider
      value={{ isAuthenticated, setAuthenticated, refreshAuthContext, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export { AuthProvider, AuthContext };
