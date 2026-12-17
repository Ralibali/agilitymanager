/**
 * Prepared catalogue for a future FirstVet partnership. No public route imports
 * this staged data. `npm run affiliate:check` validates it before `npm run build`.
 * Account-wide approval for another site is never AgilityManager approval.
 */
export interface PlannedEquipmentProduct {
  id: string;
  sku: string;
  feedId: number;
  name: string;
  description: string;
  productUrl: string;
  trackingUrl: null;
  placementArticleSlugs: readonly string[];
}

export interface ApprovalRequiredEquipmentCatalogue {
  schemaVersion: 1;
  merchant: string;
  programId: string;
  channelId: "2103592373";
  status: "approval-required";
  approved: false;
  applicationStatus: "not-applied";
  catalogueVerifiedAt: string;
  approvalVerifiedAt: null;
  publicPlacementEnabled: false;
  plannedMaxProductsPerArticle: number;
  products: readonly PlannedEquipmentProduct[];
}

export const FIRSTVET_EQUIPMENT_CATALOGUE = {
  "schemaVersion": 1,
  "merchant": "FirstVet e-handel",
  "programId": "1615741776",
  "channelId": "2103592373",
  "status": "approval-required",
  "approved": false,
  "applicationStatus": "not-applied",
  "catalogueVerifiedAt": "2026-12-10",
  "approvalVerifiedAt": null,
  "publicPlacementEnabled": false,
  "plannedMaxProductsPerArticle": 3,
  "products": [
    {
      "id": "firstvet-24310",
      "sku": "24310",
      "feedId": 374,
      "name": "Agility Hopphinder till Hund - 123 x 115 cm",
      "description": "Hopphinder för hemmaträning. Kontrollera mått, underlag och uppställning innan användning.",
      "productUrl": "https://firstvet.com/sv/butik/produkt/agility-hopphinder-till-hund?options=7242&values=15412",
      "trackingUrl": null,
      "placementArticleSlugs": [
        "bygga-saker-traningsbana-agility"
      ]
    },
    {
      "id": "firstvet-24316",
      "sku": "24316",
      "feedId": 374,
      "name": "Agility Hoppring för Hundar - 78 x 65 x 115 cm",
      "description": "Hoppring för hundträning. Läs produktens mått och monteringsanvisningar hos butiken.",
      "productUrl": "https://firstvet.com/sv/butik/produkt/agility-hoppring-for-hundar?options=7245&values=15415",
      "trackingUrl": null,
      "placementArticleSlugs": [
        "bygga-saker-traningsbana-agility"
      ]
    },
    {
      "id": "firstvet-24308",
      "sku": "24308",
      "feedId": 374,
      "name": "Agility Slalompinnar 12-pack till Hund - 12 st  x 115 cm",
      "description": "Set med tolv slalompinnar. Kontrollera förankring och anpassa övningen efter hunden.",
      "productUrl": "https://firstvet.com/sv/butik/produkt/agility-slalompinnar-12-pack-till-hund?options=7241&values=15411",
      "trackingUrl": null,
      "placementArticleSlugs": [
        "bygga-saker-traningsbana-agility"
      ]
    },
    {
      "id": "firstvet-17159",
      "sku": "17159",
      "feedId": 374,
      "name": "Agilitytunnel för Hund - 40 x 200 cm",
      "description": "Agilitytunnel med angivna mått 40 × 200 cm. Kontrollera att storleken passar din hund och uppställning.",
      "productUrl": "https://firstvet.com/sv/butik/produkt/agilitytunnel-for-hund?options=5200&values=10596",
      "trackingUrl": null,
      "placementArticleSlugs": [
        "bygga-saker-traningsbana-agility"
      ]
    },
    {
      "id": "firstvet-17157",
      "sku": "17157",
      "feedId": 374,
      "name": "Aktivitetsträning Hund Hinderset med Koner - 3 pinnar x 6 koner",
      "description": "Hinderset med tre pinnar och sex koner för variationsrik träning.",
      "productUrl": "https://firstvet.com/sv/butik/produkt/aktivitetstraning-hund-hinderset-med-koner?options=5199&values=10595",
      "trackingUrl": null,
      "placementArticleSlugs": [
        "bygga-saker-traningsbana-agility"
      ]
    },
    {
      "id": "firstvet-30415",
      "sku": "30415",
      "feedId": 374,
      "name": "Bungee Repleksak till Hund - 34 cm",
      "description": "Repleksak med bungee, 34 cm, för lek och belöning vid träningspass.",
      "productUrl": "https://firstvet.com/sv/butik/produkt/bungee-repleksak-till-hund?options=8992&values=19040",
      "trackingUrl": null,
      "placementArticleSlugs": [
        "fran-banide-till-traningspass"
      ]
    },
    {
      "id": "firstvet-30416",
      "sku": "30416",
      "feedId": 374,
      "name": "Bungee Repleksak till Hund - 66 cm",
      "description": "Repleksak med bungee, 66 cm, för lek och belöning vid träningspass.",
      "productUrl": "https://firstvet.com/sv/butik/produkt/bungee-repleksak-till-hund?options=8992&values=19041",
      "trackingUrl": null,
      "placementArticleSlugs": [
        "fran-banide-till-traningspass"
      ]
    }
  ]
} as const satisfies ApprovalRequiredEquipmentCatalogue;
