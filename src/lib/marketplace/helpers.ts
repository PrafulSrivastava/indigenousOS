import type {
  InfrastructurePillar,
  MarketplaceCommunity,
  MarketplaceOrder,
} from "../model/types";

export const PAYOUT_SPLIT = {
  artisan: 0.8,
  infraFund: 0.15,
  hubLogistics: 0.05,
} as const;

export interface PayoutSplitResult {
  artisanPayoutInr: number;
  infraFundInr: number;
  hubLogisticsInr: number;
}

export function calculatePayoutSplit(totalInr: number): PayoutSplitResult {
  const safeTotal = Math.max(0, Math.round(totalInr));
  const artisanPayoutInr = Math.round(safeTotal * PAYOUT_SPLIT.artisan);
  const infraFundInr = Math.round(safeTotal * PAYOUT_SPLIT.infraFund);
  // Ensure the exact integer sum equals safeTotal
  const hubLogisticsInr = safeTotal - artisanPayoutInr - infraFundInr;

  return {
    artisanPayoutInr,
    infraFundInr,
    hubLogisticsInr,
  };
}

export interface InfrastructurePillarMeta {
  id: InfrastructurePillar;
  label: string;
  shortLabel: string;
  description: string;
  iconName: string;
}

export const INFRASTRUCTURE_PILLARS: Record<
  InfrastructurePillar,
  InfrastructurePillarMeta
> = {
  solar_microgrids: {
    id: "solar_microgrids",
    label: "Solar Microgrids",
    shortLabel: "Solar Power",
    description: "Decentralized clean solar generation for remote island hamlets & night lighting.",
    iconName: "Sun",
  },
  cold_storage: {
    id: "cold_storage",
    label: "Cold-Storage Logistics",
    shortLabel: "Cold Storage",
    description: "Solar-battery cold-chain pods preserving coconut oil, copra & farm harvest.",
    iconName: "ThermometerSnowflake",
  },
  healthcare_clinics: {
    id: "healthcare_clinics",
    label: "Healthcare Clinics",
    shortLabel: "Island Clinics",
    description: "Diagnostic kits, emergency boat fuel & clinic stock for sub-centre care.",
    iconName: "HeartPulse",
  },
  digital_education: {
    id: "digital_education",
    label: "Digital Education Centers",
    shortLabel: "Digital Hubs",
    description: "Low-power offline tablets and satellite-linked learning hubs for island youth.",
    iconName: "GraduationCap",
  },
};

const PROTECTED_PVTG_TERMS = [
  "jarawa",
  "sentinel",
  "sentinelese",
  "onge",
  "onges",
  "shompen",
  "shompens",
  "great andamanese",
  "andamanese",
];

export interface PatrValidationResult {
  ok: boolean;
  reason?: string;
}

export function validatePatrCompliance(
  community: string,
  text: string
): PatrValidationResult {
  const normalizedCommunity = community.trim().toLowerCase();
  if (
    normalizedCommunity !== ("nicobarese" as MarketplaceCommunity) &&
    normalizedCommunity !== ("karen" as MarketplaceCommunity)
  ) {
    return {
      ok: false,
      reason: `Cooperative onboarding is strictly limited to integrated agrarian communities ('nicobarese' or 'karen'). Protected PVTG tribes are protected from commercialization under PATR.`,
    };
  }

  const normalizedText = text.toLowerCase();
  for (const term of PROTECTED_PVTG_TERMS) {
    const regex = new RegExp(`\\b${term}\\b`, "i");
    if (regex.test(normalizedText)) {
      return {
        ok: false,
        reason: `Content mentions protected PVTG community '${term}'. Under India's Protection of Aboriginal Tribes Regulation (PATR), commercialization and contact are strictly prohibited.`,
      };
    }
  }

  return { ok: true };
}

export interface InfrastructureTotals {
  totalPoolInr: number;
  artisanPayoutsTotalInr: number;
  hubLogisticsTotalInr: number;
  orderCount: number;
  byPillar: Record<InfrastructurePillar, number>;
}

export const DEFAULT_SEED_POOL_INR = 185000;

export function computeInfrastructureTotals(
  orders: MarketplaceOrder[],
  seedPoolInr: number = DEFAULT_SEED_POOL_INR
): InfrastructureTotals {
  // Base seed distribution across the 4 pillars (approx 25% each, summing to seedPoolInr)
  const quarter = Math.floor(seedPoolInr / 4);
  const remainder = seedPoolInr - quarter * 4;

  const byPillar: Record<InfrastructurePillar, number> = {
    solar_microgrids: quarter + remainder,
    cold_storage: quarter,
    healthcare_clinics: quarter,
    digital_education: quarter,
  };

  let artisanPayoutsTotalInr = 0;
  let hubLogisticsTotalInr = 0;
  let orderInfraSum = 0;

  for (const order of orders) {
    artisanPayoutsTotalInr += order.artisanPayoutInr;
    hubLogisticsTotalInr += order.hubLogisticsInr;
    orderInfraSum += order.infraFundInr;
    if (byPillar[order.infrastructurePillar] !== undefined) {
      byPillar[order.infrastructurePillar] += order.infraFundInr;
    } else {
      byPillar.solar_microgrids += order.infraFundInr;
    }
  }

  return {
    totalPoolInr: seedPoolInr + orderInfraSum,
    artisanPayoutsTotalInr,
    hubLogisticsTotalInr,
    orderCount: orders.length,
    byPillar,
  };
}

/**
 * Bundled marketplace pictures were converted from PNG to compressed JPEG.
 * Listings saved on a device before that change still store the old .png
 * address, so resolve it here instead of rewriting people's saved data.
 */
export function resolveMarketplaceImage(url: string | undefined | null): string | undefined {
  if (!url) return undefined;
  return url.replace(/^(\/images\/marketplace\/[^/]+)\.png$/, "$1.jpg");
}
