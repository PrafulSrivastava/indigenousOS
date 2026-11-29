import { describe, expect, it } from "vitest";
import { INFRASTRUCTURE_PILLARS } from "../marketplace/helpers";
import type { MarketplaceListing, MarketplaceOrder } from "../model/types";
import {
  checkCooperativeVerify,
  dispatchArtisanVoiceAlert,
  formatArtisanVoiceScript,
  formatHubConsolidationSms,
  formatOrderPayoutSms,
  startCooperativeVerify,
} from "../vonage/marketplace";

const mockListing: MarketplaceListing = {
  id: "list-1",
  createdAt: "2026-11-28T10:00:00Z",
  title: "Hand-woven Pandanus Mat",
  community: "nicobarese",
  island: "car_nicobar",
  hub: "Car Nicobar Hub",
  category: "textiles_mats",
  priceInr: 2400,
  giVerified: true,
  giTag: "GI-IN-NIC-2024-001",
  artisanName: "Maria Nicobari",
  cooperativeName: "Car Nicobar Island Weavers Cooperative",
  sustainableMaterials: "Wild Pandanus Leaves",
  craftingTechnique: "Geometric Herringbone Weave",
  storyEnglish: "Traditional hand-woven mat using sun-dried leaves.",
  infrastructurePillar: "solar_microgrids",
  isDemo: true,
};

const mockOrder: MarketplaceOrder = {
  id: "ord-9821",
  createdAt: "2026-11-28T10:05:00Z",
  listingId: "list-1",
  listingTitle: "Hand-woven Pandanus Mat",
  quantity: 2,
  totalInr: 4800,
  artisanPayoutInr: 3840,
  infraFundInr: 720,
  hubLogisticsInr: 240,
  infrastructurePillar: "solar_microgrids",
  hub: "Car Nicobar Hub",
  buyerNote: "Please pack securely.",
};

describe("Marketplace Vonage Integration", () => {
  describe("formatOrderPayoutSms", () => {
    it("contains all required components: tag, order ID, quantity, title, hub, payouts, and co-op", () => {
      const sms = formatOrderPayoutSms(mockOrder, mockListing);

      expect(sms).toContain("[INDIGENOUS-OS ORDER]");
      expect(sms).toContain(mockOrder.id);
      expect(sms).toContain(`${mockOrder.quantity}x ${mockListing.title}`);
      expect(sms).toContain(`Hub: ${mockOrder.hub}`);
      expect(sms).toContain(`Artisan (80%): Rs.${mockOrder.artisanPayoutInr}`);
      expect(sms).toContain(
        `Infra (15%): Rs.${mockOrder.infraFundInr} (${INFRASTRUCTURE_PILLARS[mockOrder.infrastructurePillar].label})`
      );
      expect(sms).toContain(`Co-op: ${mockListing.cooperativeName}`);
      expect(sms.length).toBeLessThanOrEqual(360);
    });

    it("strictly limits length to <= 360 chars even with extraordinarily long titles and co-op names", () => {
      const longListing: MarketplaceListing = {
        ...mockListing,
        title: "Very Long Handcrafted Traditional Ceremonial Pandanus Leaf Floor Mat With Intricate Sacred Symbols ".repeat(5),
        cooperativeName: "Extended All-Island Artisans & Craftspeople Cooperative Federation of the Nicobar Archipelago",
      };

      const sms = formatOrderPayoutSms(mockOrder, longListing);
      expect(sms.length).toBeLessThanOrEqual(360);
      expect(sms).toContain("[INDIGENOUS-OS ORDER]");
      expect(sms).toContain(mockOrder.id);
      expect(sms.endsWith("…")).toBe(true);
    });
  });

  describe("formatHubConsolidationSms", () => {
    const orders: MarketplaceOrder[] = [
      mockOrder,
      {
        ...mockOrder,
        id: "ord-9822",
        artisanPayoutInr: 1600,
        hub: "Car Nicobar Hub",
      },
      {
        ...mockOrder,
        id: "ord-9823",
        artisanPayoutInr: 2400,
        hub: "Port Blair Hub",
      },
    ];

    it("filters orders by matching hub and formats cooperative alert with ship ETA and payout totals", () => {
      const coopSms = formatHubConsolidationSms("Car Nicobar Hub", orders, "cooperative", 36);

      expect(coopSms).toContain("[INDIGENOUS-OS HUB ALERT: Car Nicobar Hub]");
      expect(coopSms).toContain("36h");
      // 2 orders for Car Nicobar Hub, total payout: 3840 + 1600 = 5440
      expect(coopSms).toContain("Pending orders: 2");
      expect(coopSms).toContain("Rs.5440");
      expect(coopSms).toContain("Car Nicobar Hub");
      expect(coopSms.length).toBeLessThanOrEqual(360);
    });

    it("formats buyer update informing that orders cleared hub for consolidated mainland dispatch", () => {
      const buyerSms = formatHubConsolidationSms("Car Nicobar Hub", orders, "buyer", 48);

      expect(buyerSms).toContain("[INDIGENOUS-OS DISPATCH UPDATE]");
      expect(buyerSms).toContain("cleared Car Nicobar Hub");
      expect(buyerSms).toContain("consolidated mainland dispatch");
      expect(buyerSms).toContain("48h");
      expect(buyerSms.length).toBeLessThanOrEqual(360);
    });

    it("falls back gracefully to all orders if no orders match the specified hub", () => {
      const fallbackSms = formatHubConsolidationSms("Unknown Island Hub", orders, "cooperative", 24);

      expect(fallbackSms).toContain("[INDIGENOUS-OS HUB ALERT: Unknown Island Hub]");
      // Falls back to all 3 orders: 3840 + 1600 + 2400 = 7840
      expect(fallbackSms).toContain("Pending orders: 3");
      expect(fallbackSms).toContain("Rs.7840");
      expect(fallbackSms.length).toBeLessThanOrEqual(360);
    });

    it("enforces <= 360 character cap when hub alert text is very long", () => {
      const longHubName = "Very Long Isolated Southeastern Outpost Deepwater Maritime Logistics Hub Station";
      const sms = formatHubConsolidationSms(longHubName, orders, "cooperative", 72);
      expect(sms.length).toBeLessThanOrEqual(360);
    });
  });

  describe("startCooperativeVerify & checkCooperativeVerify", () => {
    it("throws a clear error on invalid phone numbers", async () => {
      await expect(
        startCooperativeVerify({ to: "invalid-phone" })
      ).rejects.toThrow("valid E.164 phone number");

      await expect(
        startCooperativeVerify({ to: "123" })
      ).rejects.toThrow("valid E.164 phone number");
    });

    it("returns dry_run mock code when offline in startCooperativeVerify", async () => {
      const res = await startCooperativeVerify({
        to: "+919876543210",
        isOffline: true,
      });

      expect(res.ok).toBe(true);
      expect(res.mode).toBe("dry_run");
      expect(res.requestId).toMatch(/^dryverify_offline_\d+$/);
      expect(res.demoCode).toBe("482910");
      expect(res.note).toContain("Offline demo verification");
    });

    it("validates offline code 482910 in checkCooperativeVerify", async () => {
      const successRes = await checkCooperativeVerify({
        requestId: "dryverify_offline_123",
        code: " 482910 ",
        isOffline: true,
      });
      expect(successRes.ok).toBe(true);
      expect(successRes.verified).toBe(true);
      expect(successRes.mode).toBe("dry_run");

      const failRes = await checkCooperativeVerify({
        requestId: "dryverify_offline_123",
        code: "000000",
        isOffline: true,
      });
      expect(failRes.ok).toBe(false);
      expect(failRes.verified).toBe(false);
      expect(failRes.error).toBe("Invalid verification code");
    });

    it("POSTs to /api/vonage/verify/start and parses relay response", async () => {
      let requestedUrl = "";
      let requestBody: Record<string, unknown> = {};

      const mockFetch = (async (url: string, init?: RequestInit) => {
        requestedUrl = url;
        requestBody = JSON.parse((init?.body as string) || "{}");
        return {
          ok: true,
          json: async () => ({
            ok: true,
            mode: "dry_run",
            requestId: "req-vonage-888",
            demoCode: "482910",
            note: "Verify challenge issued",
          }),
        };
      }) as unknown as typeof fetch;

      const res = await startCooperativeVerify(
        { to: "+919876543210", brand: "indigenous OS Craft" },
        "http://test-relay:8787",
        mockFetch
      );

      expect(requestedUrl).toBe("http://test-relay:8787/api/vonage/verify/start");
      expect(requestBody).toEqual({
        to: "+919876543210",
        brand: "indigenous OS Craft",
      });
      expect(res.ok).toBe(true);
      expect(res.requestId).toBe("req-vonage-888");
      expect(res.demoCode).toBe("482910");
    });

    it("POSTs to /api/vonage/verify/check and parses relay verification result", async () => {
      let requestedUrl = "";
      let requestBody: Record<string, unknown> = {};

      const mockFetch = (async (url: string, init?: RequestInit) => {
        requestedUrl = url;
        requestBody = JSON.parse((init?.body as string) || "{}");
        return {
          ok: true,
          json: async () => ({
            ok: true,
            mode: "live",
            verified: true,
          }),
        };
      }) as unknown as typeof fetch;

      const res = await checkCooperativeVerify(
        { requestId: "req-vonage-888", code: "482910" },
        "http://test-relay:8787",
        mockFetch
      );

      expect(requestedUrl).toBe("http://test-relay:8787/api/vonage/verify/check");
      expect(requestBody).toEqual({
        requestId: "req-vonage-888",
        code: "482910",
      });
      expect(res.ok).toBe(true);
      expect(res.verified).toBe(true);
      expect(res.mode).toBe("live");
    });

    it("gracefully catches network failures and aborts in start and check", async () => {
      const mockFailingFetch = (async () => {
        throw new Error("Connection refused");
      }) as unknown as typeof fetch;

      const startRes = await startCooperativeVerify(
        { to: "+919876543210" },
        "http://test-relay:8787",
        mockFailingFetch
      );
      expect(startRes.ok).toBe(false);
      expect(startRes.error).toContain("Connection refused");

      const checkRes = await checkCooperativeVerify(
        { requestId: "req-1", code: "123456" },
        "http://test-relay:8787",
        mockFailingFetch
      );
      expect(checkRes.ok).toBe(false);
      expect(checkRes.error).toContain("Connection refused");
    });
  });

  describe("formatArtisanVoiceScript & dispatchArtisanVoiceAlert", () => {
    it("formats artisan voice script with co-op, item, quantity, hub, and exact ₹ payouts", () => {
      const script = formatArtisanVoiceScript(mockOrder, mockListing);

      expect(script).toContain("indigenous OS");
      expect(script).toContain(mockListing.cooperativeName);
      expect(script).toContain(`${mockOrder.quantity} units of ${mockListing.title}`);
      expect(script).toContain(mockOrder.hub);
      expect(script).toContain(`₹${mockOrder.artisanPayoutInr}`);
      expect(script).toContain(`₹${mockOrder.infraFundInr}`);
      expect(script).toContain(INFRASTRUCTURE_PILLARS[mockOrder.infrastructurePillar].label);
    });

    it("throws clear error on invalid phone numbers in dispatchArtisanVoiceAlert", async () => {
      await expect(
        dispatchArtisanVoiceAlert({
          to: "not-a-phone",
          order: mockOrder,
          listing: mockListing,
        })
      ).rejects.toThrow("valid E.164 phone number");
    });

    it("returns offline_queued mode without network calls when isOffline is true", async () => {
      let fetchCalled = false;
      const mockFetch = (async () => {
        fetchCalled = true;
        return { ok: true, json: async () => ({}) };
      }) as unknown as typeof fetch;

      const res = await dispatchArtisanVoiceAlert(
        {
          to: "+919876543210",
          order: mockOrder,
          listing: mockListing,
          isOffline: true,
        },
        "http://test-relay:8787",
        mockFetch
      );

      expect(fetchCalled).toBe(false);
      expect(res.ok).toBe(true);
      expect(res.mode).toBe("offline_queued");
      expect(res.script).toBeDefined();
      expect(res.note).toContain("Device offline");
    });

    it("POSTs to /api/vonage/voice and returns call outcome", async () => {
      let requestedUrl = "";
      let requestBody: Record<string, unknown> = {};

      const mockFetch = (async (url: string, init?: RequestInit) => {
        requestedUrl = url;
        requestBody = JSON.parse((init?.body as string) || "{}");
        return {
          ok: true,
          json: async () => ({
            ok: true,
            mode: "dry_run",
            callId: "call-uuid-999",
            note: "Voice synthetic dispatch complete",
          }),
        };
      }) as unknown as typeof fetch;

      const res = await dispatchArtisanVoiceAlert(
        {
          to: "+919876543210",
          order: mockOrder,
          listing: mockListing,
          language: "hi-IN",
        },
        "http://test-relay:8787",
        mockFetch
      );

      expect(requestedUrl).toBe("http://test-relay:8787/api/vonage/voice");
      expect(requestBody.to).toBe("+919876543210");
      expect(requestBody.language).toBe("hi-IN");
      expect(requestBody.text).toBeDefined();
      expect(res.ok).toBe(true);
      expect(res.mode).toBe("dry_run");
      expect(res.callId).toBe("call-uuid-999");
      expect(res.script).toBeDefined();
    });

    it("handles relay error responses gracefully", async () => {
      const mockFailFetch = (async () => ({
        ok: false,
        status: 500,
        json: async () => ({ ok: false, error: "TTS provider unavailable" }),
      })) as unknown as typeof fetch;

      const res = await dispatchArtisanVoiceAlert(
        {
          to: "+919876543210",
          order: mockOrder,
          listing: mockListing,
        },
        "http://test-relay:8787",
        mockFailFetch
      );

      expect(res.ok).toBe(false);
      expect(res.error).toBe("TTS provider unavailable");
      expect(res.script).toBeDefined();
    });
  });
});
