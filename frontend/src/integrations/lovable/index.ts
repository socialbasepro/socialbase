/**
 * Google OAuth — redirects to backend endpoint or shows message.
 * Can be extended later with Emergent Google Auth.
 */
import { supabase } from "../supabase/client";

type SignInOptions = {
  redirect_uri?: string;
  extraParams?: Record<string, string>;
};

export const lovable = {
  auth: {
    signInWithOAuth: async (_provider: "google" | "apple", _opts?: SignInOptions) => {
      // Google OAuth coming soon — use email/password for now
      return { error: { message: "Google OAuth sarà disponibile a breve. Usa email e password per accedere." } };
    },
  },
};
