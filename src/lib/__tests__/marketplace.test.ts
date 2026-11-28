import { describe, expect, it } from "vitest";
import demoCatalog from "../../data/marketplace-demo.json";
import {
  calculatePayoutSplit,
  computeInfrastructureTotals,
  DEFAULT_SEED_POOL_INR,
  INFRASTRUCTURE_PILLARS,
  PAYOUT_SPLIT,
  validatePatrCompliance,
  resolveMarketplaceImage,
} from "../marketplace/helpers";
import type { MarketplaceListing, MarketplaceOrder } from "../model/types";

describe("Marketplace Payout Split", () => {
  it("maintains the exact 80/15/5 ratio configuration", () => {
    expect(PAYOUT_SPLIT.artisan).toBe(0.8);
    expect(PAYOUT_SPLIT.infraFund).toBe(0.15);
    expect(PAYOUT_SPLIT.hubLogistics).toBe(0.05);
    expect(PAYOUT_SPLIT.artisan + PAYOUT_SPLIT.infraFund + PAYOUT_SPLIT.hubLogistics).toBeCloseTo(1.0);
  });

  it("calculates integer payouts that strictly sum to totalInr across diverse prices", () => {
    const testPrices = [0, 50, 950, 1650, 2100, 2400, 3800, 5000, 12345, 99999];

    for (const price of testPrices) {
      const split = calculatePayoutSplit(price);
      const sum = split.artisanPayoutInr + split.infraFundInr + split.hubLogisticsInr;
      expect(sum).toBe(price);
      expect(Number.isInteger(split.artisanPayoutInr)).toBe(true);
      expect(Number.isInteger(split.infraFundInr)).toBe(true);
      expect(Number.isInteger(split.hubLogisticsInr)).toBe(true);
      expect(split.artisanPayoutInr).toBeGreaterThanOrEqual(0);
      expect(split.infraFundInr).toBeGreaterThanOrEqual(0);
      expect(split.hubLogisticsInr).toBeGreaterThanOrEqual(0);
    }
  });

  it("calculates exact expected amounts for demo catalog prices", () => {
    // ₹2,400 (Pandanus Mat): 80% = 1920, 15% = 360, 5% = 120
    const mat = calculatePayoutSplit(2400);
    expect(mat.artisanPayoutInr).toBe(1920);
    expect(mat.infraFundInr).toBe(360);
    expect(mat.hubLogisticsInr).toBe(120);

    // ₹950 (Virgin Coconut Oil): 80% = 760, 15% = 143, 5% = 47 (760+143+47=950)
    const oil = calculatePayoutSplit(950);
    expect(oil.artisanPayoutInr).toBe(760);
    expect(oil.infraFundInr).toBe(143);
    expect(oil.hubLogisticsInr).toBe(47);
    expect(oil.artisanPayoutInr + oil.infraFundInr + oil.hubLogisticsInr).toBe(950);

    // ₹3,800 (Hodi Canoe): 80% = 3040, 15% = 570, 5% = 190
    const canoe = calculatePayoutSplit(3800);
    expect(canoe.artisanPayoutInr).toBe(3040);
    expect(canoe.infraFundInr).toBe(570);
    expect(canoe.hubLogisticsInr).toBe(190);
  });
});

describe("PATR Safeguard Compliance Validation", () => {
  it("accepts valid nicobarese and karen communities with respectful content", () => {
    const resNicobar = validatePatrCompliance(
      "nicobarese",
      "Handwoven Pandanus sleeping mat using coastal leaves and mangrove dye."
    );
    expect(resNicobar.ok).toBe(true);
    expect(resNicobar.reason).toBeUndefined();

    const resKaren = validatePatrCompliance(
      "karen",
      "Traditional Karen backstrap loom shoulder bag woven with organic cotton."
    );
    expect(resKaren.ok).toBe(true);

    // Case-insensitivity check
    const resUpper = validatePatrCompliance("NICOBARESE", "Village craft");
    expect(resUpper.ok).toBe(true);
  });

  it("rejects communities outside the permitted agrarian cooperative scope", () => {
    const resOther = validatePatrCompliance("bengali", "Handmade craft");
    expect(resOther.ok).toBe(false);
    expect(resOther.reason).toContain("strictly limited to integrated agrarian communities");

    const resUnknown = validatePatrCompliance("unknown", "Handmade craft");
    expect(resUnknown.ok).toBe(false);
  });

  it("strictly blocks any listing referencing protected or uncontacted PVTG tribes", () => {
    const pvtgTests = [
      { text: "Collected near Jarawa reserve border", term: "jarawa" },
      { text: "Artifact replica of Sentinelese arrow", term: "sentinelese" },
      { text: "Onge craft traditions from Little Andaman", term: "onge" },
      { text: "Shompen forest foraging materials", term: "shompen" },
      { text: "Great Andamanese storytelling basket", term: "great andamanese" },
    ];

    for (const test of pvtgTests) {
      const result = validatePatrCompliance("nicobarese", test.text);
      expect(result.ok).toBe(false);
      expect(result.reason).toContain(test.term);
      expect(result.reason).toContain("Protection of Aboriginal Tribes Regulation");
    }
  });
});

describe("Infrastructure Totals & Seed Catalog Integrity", () => {
  it("verifies the seed demo catalog contains 9 valid isDemo listings with offline images", () => {
    expect(demoCatalog).toBeInstanceOf(Array);
    expect(demoCatalog.length).toBe(9);

    const validPillars = Object.keys(INFRASTRUCTURE_PILLARS);

    for (const item of demoCatalog as MarketplaceListing[]) {
      expect(item.isDemo).toBe(true);
      expect(item.id).toMatch(/^mkt_/);
      expect(item.imageUrl).toMatch(/^\/images\/marketplace\/.+\.jpg$/);
      expect(item.title.length).toBeGreaterThan(5);
      expect(["nicobarese", "karen"]).toContain(item.community);
      expect(["Car Nicobar Hub", "Port Blair Hub"]).toContain(item.hub);
      expect(["textiles_mats", "food_oils", "woodcraft_boats"]).toContain(item.category);
      expect(item.priceInr).toBeGreaterThan(0);
      expect(item.artisanName.length).toBeGreaterThan(3);
      expect(item.cooperativeName.length).toBeGreaterThan(3);
      expect(item.sustainableMaterials.length).toBeGreaterThan(5);
      expect(item.craftingTechnique.length).toBeGreaterThan(5);
      expect(item.storyEnglish.length).toBeGreaterThan(10);
      expect(validPillars).toContain(item.infrastructurePillar);

      // Verify each seed catalog listing passes PATR compliance
      const compliance = validatePatrCompliance(
        item.community,
        `${item.title} ${item.artisanName} ${item.sustainableMaterials} ${item.storyEnglish}`
      );
      expect(compliance.ok).toBe(true);
    }
  });

  it("correctly computes infrastructure totals with zero orders", () => {
    const totals = computeInfrastructureTotals([]);
    expect(totals.totalPoolInr).toBe(DEFAULT_SEED_POOL_INR);
    expect(totals.orderCount).toBe(0);
    expect(totals.artisanPayoutsTotalInr).toBe(0);
    expect(totals.hubLogisticsTotalInr).toBe(0);

    const sumPillars =
      totals.byPillar.solar_microgrids +
      totals.byPillar.cold_storage +
      totals.byPillar.healthcare_clinics +
      totals.byPillar.digital_education;
    expect(sumPillars).toBe(DEFAULT_SEED_POOL_INR);
  });

  it("correctly aggregates orders and routes funds to dedicated infrastructure pillars", () => {
    const sampleOrders: MarketplaceOrder[] = [
      {
        id: "ord_1",
        createdAt: "2026-11-28T10:00:00Z",
        listingId: "mkt_chatrai_mat",
        listingTitle: "Chatrai Mat",
        quantity: 2,
        totalInr: 4800,
        artisanPayoutInr: 3840,
        infraFundInr: 720,
        hubLogisticsInr: 240,
        infrastructurePillar: "solar_microgrids",
        hub: "Car Nicobar Hub",
        buyerNote: "Test",
      },
      {
        id: "ord_2",
        createdAt: "2026-11-28T11:00:00Z",
        listingId: "mkt_tavi_oil",
        listingTitle: "Tavi Oil",
        quantity: 1,
        totalInr: 950,
        artisanPayoutInr: 760,
        infraFundInr: 143,
        hubLogisticsInr: 47,
        infrastructurePillar: "cold_storage",
        hub: "Car Nicobar Hub",
        buyerNote: "Test 2",
      },
    ];

    const totals = computeInfrastructureTotals(sampleOrders, 100000);
    expect(totals.orderCount).toBe(2);
    expect(totals.artisanPayoutsTotalInr).toBe(3840 + 760);
    expect(totals.hubLogisticsTotalInr).toBe(240 + 47);
    expect(totals.totalPoolInr).toBe(100000 + 720 + 143);
    expect(totals.byPillar.solar_microgrids).toBe(25000 + 720);
    expect(totals.byPillar.cold_storage).toBe(25000 + 143);
  });
});

describe("Marketplace image addresses", () => {
  it("maps a saved .png address to the bundled .jpg", () => {
    expect(resolveMarketplaceImage("/images/marketplace/hodi-canoe.png")).toBe(
      "/images/marketplace/hodi-canoe.jpg"
    );
  });
  it("leaves other addresses alone", () => {
    expect(resolveMarketplaceImage("/images/marketplace/hodi-canoe.jpg")).toBe(
      "/images/marketplace/hodi-canoe.jpg"
    );
    expect(resolveMarketplaceImage("https://example.org/a.png")).toBe("https://example.org/a.png");
    expect(resolveMarketplaceImage(undefined)).toBeUndefined();
  });
});
