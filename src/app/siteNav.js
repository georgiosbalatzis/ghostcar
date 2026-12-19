// The canonical f1stories.gr site nav, copied from f1StoriesPage/partials/nav.html.
// `npm run check:site` compares it with the live partial.
export const AGGREGATED = import.meta.env?.VITE_F1STORIES_BUILD === "true";
export const SITE = AGGREGATED ? "" : "https://f1-stories.gr";
export const BETCAST_URL = AGGREGATED ? "/betcast/" : "https://georgiosbalatzis.github.io/BetCastVisualisation/";
export const PUBLIC_APP_URL = AGGREGATED ? "/ghostcar/" : "https://georgiosbalatzis.github.io/ghostcar/";
export const NAV_LINKS = [
  { label: "Αρχική", href: `${SITE}/` },
  { label: "Άρθρα", href: `${SITE}/blog-module/blog/index.html` },
  { label: "YouTube", href: "https://www.youtube.com/@f1_stories_original", external: true },
  { label: "Βαθμολογία", href: `${SITE}/standings/` },
  { label: "Δεδομένα", href: `${SITE}/standings/?tab=tyre-pace`, current: true },
  { label: "Συντάκτες", href: `${SITE}/authors/` },
  { label: "BetCast", href: BETCAST_URL, external: !AGGREGATED },
];

// The Race Desk order and links follow f1StoriesPage/docs/race-desk-architecture.md. See docs/race-desk.md.
// DeskHero uses the app's own base for GHOST CAR so development and preview links stay local.
export const RACE_DESK_LINKS = [
  { label: "THE GRID", href: `${SITE}/standings/` },
  {
    label: "TELEMETRY",
    href: AGGREGATED ? "/telemetry/" : "https://georgiosbalatzis.github.io/f1-telemetry-dashboard/",
  },
  { label: "GHOST CAR", current: true },
  { label: "TYRES", href: AGGREGATED ? "/tyres/" : "https://georgiosbalatzis.github.io/Tyres/" },
];
