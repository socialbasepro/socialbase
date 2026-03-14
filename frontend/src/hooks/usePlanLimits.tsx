import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./useAuth";

type PlanType = "free" | "starter" | "pro" | "business";

type PlanLimits = {
  maxBrands: number;
  maxAccountsPerBrand: number;
  maxCollaboratorsPerBrand: number;
  maxPedMonthly: number;
  maxPedContents: number;
  maxBrandIdentities: number;
  maxCredits: number;
  planLabel: string;
  price: string;
};

const PLAN_CONFIG: Record<PlanType, PlanLimits> = {
  free: { maxBrands: 1, maxAccountsPerBrand: 1, maxCollaboratorsPerBrand: 0, maxPedMonthly: 1, maxPedContents: 6, maxBrandIdentities: 1, maxCredits: 200, planLabel: "Free", price: "€0" },
  starter: { maxBrands: 2, maxAccountsPerBrand: 2, maxCollaboratorsPerBrand: 1, maxPedMonthly: 2, maxPedContents: 15, maxBrandIdentities: 2, maxCredits: 200, planLabel: "Starter", price: "€39/mese" },
  pro: { maxBrands: 15, maxAccountsPerBrand: 10, maxCollaboratorsPerBrand: 3, maxPedMonthly: 15, maxPedContents: 30, maxBrandIdentities: 15, maxCredits: 1500, planLabel: "Pro", price: "€89/mese" },
  business: { maxBrands: 30, maxAccountsPerBrand: 20, maxCollaboratorsPerBrand: 5, maxPedMonthly: 30, maxPedContents: 50, maxBrandIdentities: 30, maxCredits: 5000, planLabel: "Business", price: "€189/mese" },
};

export function usePlanLimits() {
  const { user } = useAuth();
  const [planType, setPlanType] = useState<PlanType>("free");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      const { data } = await supabase
        .from("profiles")
        .select("plan_type")
        .eq("user_id", user.id)
        .single();
      if (data?.plan_type && data.plan_type in PLAN_CONFIG) {
        setPlanType(data.plan_type as PlanType);
      }
      setLoading(false);
    };
    load();
  }, [user]);

  return { ...PLAN_CONFIG[planType], planType, loading };
}
