import { createContext, useContext, useEffect, useState, useRef, useCallback, ReactNode } from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

type AuthContextType = {
  session: Session | null;
  user: User | null;
  loading: boolean;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType>({
  session: null,
  user: null,
  loading: true,
  signOut: async () => {},
});

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const lastTokenRef = useRef<string | null>(null);

  const updateSession = useCallback((newSession: Session | null) => {
    const newToken = newSession?.access_token ?? null;
    // Only update state if the token actually changed – prevents re-render loops
    // on every Supabase token refresh (every ~30-60min)
    if (newToken !== lastTokenRef.current) {
      lastTokenRef.current = newToken;
      setSession(newSession);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    // Set up listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      updateSession(session);
    });

    // Then get current session
    supabase.auth.getSession().then(({ data: { session } }) => {
      updateSession(session);
    });

    return () => subscription.unsubscribe();
  }, [updateSession]);

  const signOut = useCallback(async () => {
    lastTokenRef.current = null;
    await supabase.auth.signOut();
    setSession(null);
  }, []);

  return (
    <AuthContext.Provider value={{ session, user: session?.user ?? null, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}
