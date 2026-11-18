// Suggestions intelligentes par type d'activité : blocs recommandés + préréglage de design.
import type { BlockType, CardCustom } from "./types";

export interface BizType {
  id: string;
  name: string;
  emoji: string;
  /** Blocs conseillés pour cette activité (dans un ordre pertinent). */
  blocks: BlockType[];
  /** Préréglage de design appliqué en un clic. */
  themeIndex: number;
  font: NonNullable<CardCustom["font"]>;
  custom?: Partial<CardCustom>;
  tip?: string;
}

// Libellés courts des blocs (pour l'affichage dans les suggestions).
export const BLOCK_SHORT: Partial<Record<BlockType, string>> = {
  product: "Produits & services",
  gallery: "Galerie photos",
  carousel: "Carrousel",
  hours: "Horaires",
  reviews: "Demander un avis",
  testimonial: "Témoignages",
  offers: "Offres spéciales",
  appointment: "Prise de RDV",
  reservation: "Réservation",
  social: "Réseaux sociaux",
  maps: "Google Maps",
  menu: "Menu / Carte",
  wifi: "Wifi",
  faq: "FAQ",
  form: "Formulaire",
  equipment: "Équipements",
  rules: "Règles",
  welcome: "Livret d'accueil",
  around: "Aux alentours",
  events: "Événements",
  video: "Vidéo",
  button: "Bouton / Lien",
  loyalty: "Carte de fidélité",
  subscribe: "Inscription (leads)",
  splitter: "Séparateur",
  payment: "Paiement",
};

export const BIZ_TYPES: BizType[] = [
  {
    id: "coiffure", name: "Salon de coiffure / beauté", emoji: "💇",
    themeIndex: 6, font: "chic",
    custom: { heroContactStyle: "buttons", qrStyle: "badge", imgShape: "portrait" },
    blocks: ["product", "gallery", "offers", "hours", "reservation", "reviews", "social", "maps", "splitter"],
    tip: "Mettez vos prestations (avec prix) et des photos avant/après en avant, puis un bouton de réservation.",
  },
  {
    id: "restaurant", name: "Restaurant / snack / food-truck", emoji: "🍽️",
    themeIndex: 4, font: "display",
    custom: { heroContactStyle: "bar", qrStyle: "gradient" },
    blocks: ["menu", "gallery", "hours", "reservation", "offers", "reviews", "wifi", "maps", "social"],
    tip: "Le Menu et les Horaires sont essentiels ; ajoutez la réservation et le lien Google Maps.",
  },
  {
    id: "auto", name: "Garage / automobile", emoji: "🔧",
    themeIndex: 5, font: "impact",
    custom: { heroContactStyle: "buttons", qrStyle: "dark" },
    blocks: ["product", "appointment", "hours", "gallery", "reviews", "faq", "maps", "social"],
    tip: "Listez vos services avec tarifs, proposez une prise de RDV et affichez vos avis Google.",
  },
  {
    id: "hebergement", name: "Hôtel / gîte / location", emoji: "🏡",
    themeIndex: 3, font: "serif",
    custom: { heroContactStyle: "cards", qrStyle: "ticket" },
    blocks: ["gallery", "equipment", "welcome", "rules", "around", "reviews", "reservation", "wifi", "maps"],
    tip: "La galerie, les équipements et le livret d'accueil rassurent et donnent envie de réserver.",
  },
  {
    id: "boutique", name: "Boutique / commerce", emoji: "🛍️",
    themeIndex: 0, font: "sans",
    custom: { heroContactStyle: "buttons", qrStyle: "badge" },
    blocks: ["product", "offers", "gallery", "hours", "reviews", "loyalty", "maps", "social"],
    tip: "Vitrine produits + offres du moment + carte de fidélité pour faire revenir vos clients.",
  },
  {
    id: "artisan", name: "Artisan / BTP / dépannage", emoji: "🛠️",
    themeIndex: 4, font: "impact",
    custom: { heroContactStyle: "buttons", qrStyle: "dark" },
    blocks: ["product", "gallery", "testimonial", "faq", "form", "reviews", "maps", "social"],
    tip: "Montrez vos réalisations (galerie), vos services, et un formulaire de devis bien visible.",
  },
  {
    id: "bienetre", name: "Coach / bien-être / thérapeute", emoji: "🧘",
    themeIndex: 3, font: "chic",
    custom: { heroContactStyle: "icons", qrStyle: "minimal" },
    blocks: ["product", "appointment", "testimonial", "gallery", "faq", "subscribe", "social", "maps"],
    tip: "Présentez vos offres, un bouton de prise de RDV et des témoignages pour instaurer la confiance.",
  },
  {
    id: "event", name: "Événementiel / DJ / photographe", emoji: "🎤",
    themeIndex: 7, font: "display",
    custom: { heroContactStyle: "icons", qrStyle: "gradient" },
    blocks: ["gallery", "video", "events", "testimonial", "reservation", "social", "button"],
    tip: "Mettez une vidéo et un portfolio photo en avant, puis un bouton de réservation / devis.",
  },
  {
    id: "immo", name: "Immobilier / agent", emoji: "🏢",
    themeIndex: 1, font: "sans",
    custom: { heroContactStyle: "buttons", qrStyle: "classic" },
    blocks: ["product", "gallery", "appointment", "form", "testimonial", "maps", "social"],
    tip: "Présentez vos biens (produits + photos), un formulaire de contact et la prise de RDV.",
  },
  {
    id: "sante", name: "Santé / paramédical", emoji: "⚕️",
    themeIndex: 1, font: "sans",
    custom: { heroContactStyle: "cards", qrStyle: "minimal" },
    blocks: ["appointment", "hours", "faq", "form", "maps", "social"],
    tip: "Prise de RDV, horaires et accès (Maps) avant tout ; une FAQ répond aux questions courantes.",
  },
];
