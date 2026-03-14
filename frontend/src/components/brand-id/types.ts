export type BrandColor = {
  hex: string;
  name: string;
  usage: string;
};

export type BrandData = {
  brand_name: string;
  // Overview
  mission: string;
  vision: string;
  tagline: string;
  values: { name: string; description: string }[];
  brand_voice: string;
  // Legacy / strategy
  tone_of_voice: string;
  target_audience: string;
  positioning: string;
  value_proposition: string;
  content_pillars: string[];
  // Colors
  brand_colors: {
    primary: BrandColor;
    secondary: BrandColor;
    accent: BrandColor;
    neutral: BrandColor;
  };
  secondary_colors?: BrandColor[];
  // Typography
  typography: {
    font_family: string;
    font_url: string;
    heading_style: string;
    subheading_style: string;
    body_style: string;
    button_style: string;
  };
  // Brand statements
  brand_statements: {
    who_we_are: string;
    what_we_do: string;
    what_we_offer: string;
  };
  summary: string;
};

export const questions = [
  { key: "brandName", label: "Nome del brand/business", placeholder: "Es: Socialbase, Nike, ecc.", icon: "Target" as const },
  { key: "industry", label: "Settore o industria", placeholder: "Es: Fashion, Food & Beverage, Tech, Coaching...", icon: "Layers" as const },
  { key: "offering", label: "Cosa offri (prodotti/servizi)?", placeholder: "Es: Consulenza marketing per PMI, abbigliamento streetwear...", icon: "Gem" as const },
  { key: "idealClient", label: "Chi è il tuo cliente ideale?", placeholder: "Es: Donne 25-40, professioniste, attente al benessere...", icon: "Users" as const },
  { key: "differentiator", label: "Cosa ti differenzia dalla concorrenza?", placeholder: "Es: Approccio data-driven, materiali sostenibili, prezzo accessibile...", icon: "Sparkles" as const },
  { key: "values", label: "Quali valori rappresenta il tuo brand?", placeholder: "Es: Autenticità, innovazione, sostenibilità, qualità...", icon: "MessageSquare" as const },
  { key: "feeling", label: "Come vuoi che i clienti si sentano?", placeholder: "Es: Ispirati, sicuri, parte di una community esclusiva...", icon: "Target" as const },
  { key: "socialGoal", label: "Obiettivo principale sui social?", placeholder: "Es: Aumentare vendite, brand awareness, lead generation...", icon: "Layers" as const },
];
