import { supabase } from "@/integrations/supabase/client";
import { CREDIT_COSTS, type CreditAction } from "@/lib/creditCosts";

/**
 * Deduct credits for a given action. Returns true if successful, false if insufficient credits.
 */
export async function deductCredits(userId: string, action: CreditAction): Promise<boolean> {
  const cost = CREDIT_COSTS[action];

  // Get current credits
  const { data: profile } = await supabase
    .from("profiles")
    .select("credits")
    .eq("user_id", userId)
    .single();

  if (!profile || profile.credits < cost) return false;

  // Deduct
  const { error: updateErr } = await supabase
    .from("profiles")
    .update({ credits: profile.credits - cost })
    .eq("user_id", userId);

  if (updateErr) return false;

  // Log transaction
  await supabase.from("credit_transactions").insert({
    user_id: userId,
    action,
    amount: -cost,
  });

  return true;
}
