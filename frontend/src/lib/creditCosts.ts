/**
 * Credit costs per ogni servizio della piattaforma.
 * 
 * Calcolo prezzo: Costo API × 2.5 (markup)
 * garantendo 60% margine netto dopo tasse SRL italiana (~75% carico fiscale sul profitto).
 * Formula: Prezzo = Costo / (1 - 0.60) × (1 + 0.75×0.60) ≈ Costo × 2.5
 */
export const CREDIT_COSTS = {
  /** Creating a post in PED */
  ped_post: 8,
  /** Extra post beyond plan limit in PED */
  ped_extra_post: 12,
  /** AI Copy generation (Claude) */
  copy_generation: 8,
  /** Mockup generation (AI image gen) */
  mockup_generation: 20,
  /** Builder AI chat suggestion (Claude Opus) */
  builder_ai: 12,
  /** AI PED suggestion (Claude) */
  ped_ai_suggest: 8,
  /** AI Inspiration generation (Claude) */
  ped_inspiration: 12,
  /** Brand ID generation (Claude Opus) */
  brand_id: 25,
  /** Video Analysis — Whisper transcription + Claude structural analysis */
  video_analysis: 45,
  /** Competitor profile refresh via Apify scraping */
  competitor_refresh: 20,
  /** Creating a brand beyond plan limit */
  extra_brand: 15,
  /** Connecting a social account beyond plan limit */
  extra_account: 12,
  /** Inviting a collaborator beyond plan limit */
  extra_collaborator: 8,
} as const;

export type CreditAction = keyof typeof CREDIT_COSTS;

/** Labels for credit costs (it/en) */
export const CREDIT_LABELS: Record<CreditAction, { it: string; en: string }> = {
  ped_post: { it: "Creazione post PED", en: "PED post creation" },
  ped_extra_post: { it: "Post extra oltre il limite", en: "Extra post beyond limit" },
  copy_generation: { it: "Generazione Copy AI", en: "AI Copy generation" },
  mockup_generation: { it: "Generazione mockup", en: "Mockup generation" },
  builder_ai: { it: "Suggerimento AI Builder", en: "Builder AI suggestion" },
  ped_ai_suggest: { it: "Suggerimento AI PED", en: "PED AI suggestion" },
  ped_inspiration: { it: "Ispirazione AI", en: "AI Inspiration" },
  brand_id: { it: "Generazione Brand ID", en: "Brand ID generation" },
  video_analysis: { it: "Analisi Video (Whisper + AI)", en: "Video Analysis (Whisper + AI)" },
  competitor_refresh: { it: "Aggiornamento competitor (Apify)", en: "Competitor refresh (Apify)" },
  extra_brand: { it: "Brand extra oltre il limite", en: "Extra brand beyond limit" },
  extra_account: { it: "Account social extra", en: "Extra social account" },
  extra_collaborator: { it: "Collaboratore extra", en: "Extra collaborator" },
};

/**
 * Credit packs — Prezzo calcolato per 60% margine netto SRL italiana.
 * 
 * Costo medio API per credito: ~€0.015
 * Markup: ×2.5 (copre 60% profitto + 75% carico fiscale sul profitto)
 * Sconto volume sui pack più grandi.
 */
export const CREDIT_PACKS = [
  { credits: 100,  price: "€4,99",   price_id: "price_1TAHKCR0yqRTeFGEjLSH6AVD" },
  { credits: 250,  price: "€10,99",  price_id: "price_1TAHKTR0yqRTeFGEJLrun2Ub" },
  { credits: 500,  price: "€19,99",  price_id: "price_1TAHKyR0yqRTeFGECCsAIzgo" },
  { credits: 1000, price: "€34,99",  price_id: "price_1TAHLDR0yqRTeFGEv15Lxkip" },
  { credits: 5000, price: "€149,99", price_id: "price_1TAHLQR0yqRTeFGEYG0J2U6z" },
] as const;
