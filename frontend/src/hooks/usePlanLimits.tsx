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
  free:     { maxBrands: 1,  maxAccountsPerBrand: 1,  maxCollaboratorsPerBrand: 0, maxPedMonthly: 1,  maxPedContents: 10, maxBrandIdentities: 1,  maxCredits: 100,  planLabel: "Free",     price: "€0" },
  starter:  { maxBrands: 3,  maxAccountsPerBrand: 2,  maxCollaboratorsPerBrand: 1, maxPedMonthly: 3,  maxPedContents: 30, maxBrandIdentities: 3,  maxCredits: 500,  planLabel: "Starter",  price: "€49/mese" },
  pro:      { maxBrands: 10, maxAccountsPerBrand: 5,  maxCollaboratorsPerBrand: 3, maxPedMonthly: 10, maxPedContents: 30, maxBrandIdentities: 10, maxCredits: 2000, planLabel: "Pro",      price: "€99/mese" },
  business: { maxBrands: 15, maxAccountsPerBrand: 10, maxCollaboratorsPerBrand: 5, maxPedMonthly: 15, maxPedContents: 30, maxBrandIdentities: 15, maxCredits: 6000, planLabel: "Business", price: "€199/mese" },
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
