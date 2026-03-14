/** Credit costs for every platform service — optimized for Claude API pricing */
export const CREDIT_COSTS = {
  /** Creating a post in PED */
  ped_post: 10,
  /** Extra post beyond plan limit in PED */
  ped_extra_post: 15,
  /** AI Copy generation (Claude Haiku) */
  copy_generation: 10,
  /** Brand Identity AI analysis (Claude Sonnet) */
  brand_identity: 30,
  /** Mockup generation (Lovable AI image gen) */
  mockup_generation: 25,
  /** Builder AI chat suggestion (Claude Sonnet) */
  builder_ai: 10,
  /** AI PED suggestion (Claude Haiku) */
  ped_ai_suggest: 10,
  /** AI Inspiration generation (Claude Haiku) */
  ped_inspiration: 15,
  /** Creating a brand beyond plan limit */
  extra_brand: 20,
  /** Connecting a social account beyond plan limit */
  extra_account: 15,
  /** Inviting a collaborator beyond plan limit */
  extra_collaborator: 10,
  /** Creating a brand identity beyond plan limit (Claude Sonnet) */
  extra_brand_identity: 20,
} as const;

export type CreditAction = keyof typeof CREDIT_COSTS;

/** Labels for credit costs (it/en) */
export const CREDIT_LABELS: Record<CreditAction, { it: string; en: string }> = {
  ped_post: { it: "Creazione post PED", en: "PED post creation" },
  ped_extra_post: { it: "Post extra oltre il limite", en: "Extra post beyond limit" },
  copy_generation: { it: "Generazione Copy AI", en: "AI Copy generation" },
  brand_identity: { it: "Brand Identity AI", en: "Brand Identity AI" },
  mockup_generation: { it: "Generazione mockup", en: "Mockup generation" },
  builder_ai: { it: "Suggerimento AI Builder", en: "Builder AI suggestion" },
  ped_ai_suggest: { it: "Suggerimento AI PED", en: "PED AI suggestion" },
  ped_inspiration: { it: "Ispirazione AI", en: "AI Inspiration" },
  extra_brand: { it: "Brand extra oltre il limite", en: "Extra brand beyond limit" },
  extra_account: { it: "Account social extra", en: "Extra social account" },
  extra_collaborator: { it: "Collaboratore extra", en: "Extra collaborator" },
  extra_brand_identity: { it: "Brand identity extra", en: "Extra brand identity" },
};

/** Credit packs available for purchase */
export const CREDIT_PACKS = [
  { credits: 100, price: "€3,99", price_id: "price_1TAHKCR0yqRTeFGEjLSH6AVD" },
  { credits: 250, price: "€8,99", price_id: "price_1TAHKTR0yqRTeFGEJLrun2Ub" },
  { credits: 500, price: "€15,99", price_id: "price_1TAHKyR0yqRTeFGECCsAIzgo" },
  { credits: 1000, price: "€27,99", price_id: "price_1TAHLDR0yqRTeFGEv15Lxkip" },
  { credits: 5000, price: "€89,99", price_id: "price_1TAHLQR0yqRTeFGEYG0J2U6z" },
] as const;
