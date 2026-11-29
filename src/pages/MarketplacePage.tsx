import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Globe,
  GraduationCap,
  HeartPulse,
  Layers,
  Leaf,
  Loader2,
  PackageCheck,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Sun,
  ThermometerSnowflake,
  X,
  type LucideIcon,
} from "lucide-react";
import type {
  InfrastructurePillar,
  Island,
  Locale,
  MarketplaceCategory,
  MarketplaceCommunity,
  MarketplaceListing,
  MarketplaceOrder,
} from "../lib/model/types";
import demoListingsJson from "../data/marketplace-demo.json";
import {
  ISLAND_LABELS,
  listMarketplaceListings,
  listMarketplaceOrders,
  saveMarketplaceListing,
  saveMarketplaceOrder,
} from "../lib/db";
import {
  calculatePayoutSplit,
  computeInfrastructureTotals,
  INFRASTRUCTURE_PILLARS,
  validatePatrCompliance,
  resolveMarketplaceImage,
} from "../lib/marketplace/helpers";
import { getTranslatorClient } from "../lib/model/client";
import { DictionaryGapError } from "../lib/dictionary/gate";
import { useSettings } from "../components/SettingsContext";
import { MarketplaceVonageOrderActions } from "../components/MarketplaceVonageOrderActions";
import { MarketplaceHubDispatchPanel } from "../components/MarketplaceHubDispatchPanel";
import { MarketplaceVerifyWidget } from "../components/MarketplaceVerifyWidget";

const CATEGORY_LABELS: Record<MarketplaceCategory, string> = {
  textiles_mats: "Textiles & Mats",
  food_oils: "Food & Oils",
  woodcraft_boats: "Woodcraft & Boats",
};

const COMMUNITY_LABELS: Record<MarketplaceCommunity, string> = {
  nicobarese: "Nicobarese Tuhets",
  karen: "Karen Craft Guild",
};

const PILLAR_ICONS: Record<InfrastructurePillar, LucideIcon> = {
  solar_microgrids: Sun,
  cold_storage: ThermometerSnowflake,
  healthcare_clinics: HeartPulse,
  digital_education: GraduationCap,
};

export function MarketplacePage() {
  const { settings, isOffline } = useSettings();
  const [listings, setListings] = useState<MarketplaceListing[]>(
    () => demoListingsJson as MarketplaceListing[]
  );
  const [orders, setOrders] = useState<MarketplaceOrder[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [communityFilter, setCommunityFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [giOnly, setGiOnly] = useState(false);

  // Modals state
  const [selectedListing, setSelectedListing] = useState<MarketplaceListing | null>(null);
  const [orderQuantity, setOrderQuantity] = useState(1);
  const [buyerNote, setBuyerNote] = useState("");
  const [orderSuccessMsg, setOrderSuccessMsg] = useState<string | null>(null);
  const [lastPlacedOrder, setLastPlacedOrder] = useState<MarketplaceOrder | null>(null);
  const [formVerifiedPhone, setFormVerifiedPhone] = useState<string | null>(null);

  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [onboardingSubmitting, setOnboardingSubmitting] = useState(false);
  const [translatingStory, setTranslatingStory] = useState(false);
  const [onboardingError, setOnboardingError] = useState<string | null>(null);
  const [onboardingSuccessToast, setOnboardingSuccessToast] = useState<string | null>(null);

  // Onboarding Form fields
  const [formTitle, setFormTitle] = useState("");
  const [formLocalName, setFormLocalName] = useState("");
  const [formCommunity, setFormCommunity] = useState<MarketplaceCommunity>("nicobarese");
  const [formIsland, setFormIsland] = useState<Island>(settings.island || "car_nicobar");
  const [formHub, setFormHub] = useState<"Car Nicobar Hub" | "Port Blair Hub">("Car Nicobar Hub");
  const [formCategory, setFormCategory] = useState<MarketplaceCategory>("textiles_mats");
  const [formPriceInr, setFormPriceInr] = useState<number>(1500);
  const [formGiVerified, setFormGiVerified] = useState(true);
  const [formGiTag, setFormGiTag] = useState("GI-Tagged Heritage Craft");
  const [formArtisanName, setFormArtisanName] = useState("");
  const [formCooperativeName, setFormCooperativeName] = useState("");
  const [formSustainableMaterials, setFormSustainableMaterials] = useState("");
  const [formCraftingTechnique, setFormCraftingTechnique] = useState("");
  const [formInfrastructurePillar, setFormInfrastructurePillar] = useState<InfrastructurePillar>("solar_microgrids");
  const [formVernacularLocale, setFormVernacularLocale] = useState<Locale>("ncb");
  const [formStoryVernacular, setFormStoryVernacular] = useState("");
  const [formStoryEnglish, setFormStoryEnglish] = useState("");

  useEffect(() => {
    async function loadData() {
      try {
        const [loadedListings, loadedOrders] = await Promise.all([
          listMarketplaceListings(),
          listMarketplaceOrders(),
        ]);
        if (loadedListings.length > 0) {
          setListings(loadedListings);
        }
        setOrders(loadedOrders);
      } catch (err) {
        console.error("Failed to load marketplace data:", err);
      } finally {
        setIsLoading(false);
      }
    }
    void loadData();
  }, []);

  // Compute live Infrastructure Totals
  const infraTotals = useMemo(() => {
    return computeInfrastructureTotals(orders);
  }, [orders]);

  // Filter listings
  const filteredListings = useMemo(() => {
    return listings.filter((item) => {
      if (communityFilter !== "all" && item.community !== communityFilter) {
        return false;
      }
      if (categoryFilter !== "all" && item.category !== categoryFilter) {
        return false;
      }
      if (giOnly && !item.giVerified) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = item.title.toLowerCase().includes(q);
        const matchesLocal = item.localName?.toLowerCase().includes(q);
        const matchesArtisan = item.artisanName.toLowerCase().includes(q);
        const matchesCoop = item.cooperativeName.toLowerCase().includes(q);
        const matchesMaterials = item.sustainableMaterials.toLowerCase().includes(q);
        if (!matchesTitle && !matchesLocal && !matchesArtisan && !matchesCoop && !matchesMaterials) {
          return false;
        }
      }
      return true;
    });
  }, [listings, communityFilter, categoryFilter, giOnly, searchQuery]);

  // Payout calculation for the active item in modal
  const orderSplit = useMemo(() => {
    if (!selectedListing) return null;
    const total = selectedListing.priceInr * orderQuantity;
    return calculatePayoutSplit(total);
  }, [selectedListing, orderQuantity]);

  // Handle Demo Order submission
  async function handlePlaceOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedListing || !orderSplit) return;

    const newOrder: MarketplaceOrder = {
      id: `ord_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
      listingId: selectedListing.id,
      listingTitle: selectedListing.title,
      quantity: orderQuantity,
      totalInr: selectedListing.priceInr * orderQuantity,
      artisanPayoutInr: orderSplit.artisanPayoutInr,
      infraFundInr: orderSplit.infraFundInr,
      hubLogisticsInr: orderSplit.hubLogisticsInr,
      infrastructurePillar: selectedListing.infrastructurePillar,
      hub: selectedListing.hub,
      buyerNote: buyerNote.trim() || "Consolidated island dispatch",
    };

    try {
      await saveMarketplaceOrder(newOrder);
      setOrders((prev) => [newOrder, ...prev]);
      setLastPlacedOrder(newOrder);
      setOrderSuccessMsg(
        `Order confirmed! ID: ${newOrder.id}. ₹${newOrder.infraFundInr.toLocaleString("en-IN")} allocated to ${
          INFRASTRUCTURE_PILLARS[newOrder.infrastructurePillar].label
        }. Direct artisan payout of ₹${newOrder.artisanPayoutInr.toLocaleString("en-IN")} routed to ${selectedListing.cooperativeName}.`
      );
    } catch (err) {
      console.error("Failed to save order:", err);
    }
  }

  // Handle AI vernacular story translation
  async function handleTranslateStory() {
    if (!formStoryVernacular.trim()) return;
    setTranslatingStory(true);
    setOnboardingError(null);
    try {
      const translator = getTranslatorClient();
      const res = await translator.translate(formStoryVernacular, "ncb_to_en");
      setFormStoryEnglish(res.translatedText);
    } catch (err) {
      if (!(err instanceof DictionaryGapError)) console.error("Story translation failed:", err);
      setOnboardingError(
        err instanceof DictionaryGapError
          ? `${err.message} You can enter the English story manually.`
          : "Translation service unavailable. You can enter the English story manually."
      );
    } finally {
      setTranslatingStory(false);
    }
  }

  // Handle Onboarding form submit
  async function handleOnboardSubmit(e: React.FormEvent) {
    e.preventDefault();
    setOnboardingError(null);

    // Form validation
    if (!formTitle.trim() || !formArtisanName.trim() || !formCooperativeName.trim() || !formStoryEnglish.trim()) {
      setOnboardingError("Please complete all required fields (Title, Artisan, Cooperative, and English Story).");
      return;
    }

    const fullContentText = `${formTitle} ${formLocalName} ${formArtisanName} ${formCooperativeName} ${formSustainableMaterials} ${formCraftingTechnique} ${formStoryVernacular} ${formStoryEnglish}`;
    
    // Validate PATR Compliance
    const patrResult = validatePatrCompliance(formCommunity, fullContentText);
    if (!patrResult.ok) {
      setOnboardingError(patrResult.reason || "Listing violates PATR ethical regulations.");
      return;
    }

    setOnboardingSubmitting(true);
    try {
      const newListing: MarketplaceListing = {
        id: `mkt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        createdAt: new Date().toISOString(),
        title: formTitle.trim(),
        localName: formLocalName.trim() || undefined,
        community: formCommunity,
        island: formIsland,
        hub: formHub,
        category: formCategory,
        priceInr: Number(formPriceInr) || 1000,
        giVerified: formGiVerified,
        giTag: formGiVerified ? formGiTag.trim() || "GI-Tagged Heritage Craft" : undefined,
        artisanName: formArtisanName.trim(),
        cooperativeName: formCooperativeName.trim(),
        sustainableMaterials: formSustainableMaterials.trim() || "Naturally collected island materials",
        craftingTechnique: formCraftingTechnique.trim() || "Traditional customary handcraft",
        storyEnglish: formStoryEnglish.trim(),
        storyVernacular: formStoryVernacular.trim() || undefined,
        vernacularLocale: formStoryVernacular.trim() ? formVernacularLocale : undefined,
        infrastructurePillar: formInfrastructurePillar,
        ...(formVerifiedPhone ? { verifiedByPhone: formVerifiedPhone } : {}),
        isDemo: true,
      };

      await saveMarketplaceListing(newListing);
      setListings((prev) => [newListing, ...prev]);
      setIsOnboardingOpen(false);
      setFormVerifiedPhone(null);
      setOnboardingSuccessToast(`Successfully onboarded "${newListing.title}" to the Indigenous Marketplace catalog!`);
      setTimeout(() => setOnboardingSuccessToast(null), 6000);

      // Reset form
      setFormTitle("");
      setFormLocalName("");
      setFormArtisanName("");
      setFormCooperativeName("");
      setFormSustainableMaterials("");
      setFormCraftingTechnique("");
      setFormStoryVernacular("");
      setFormStoryEnglish("");
    } catch (err) {
      console.error("Failed to save artisan listing:", err);
      setOnboardingError("Failed to save listing offline. Please try again.");
    } finally {
      setOnboardingSubmitting(false);
    }
  }

  return (
    <div className="page-container">
      {/* Toast */}
      {onboardingSuccessToast && (
        <div
          className="marketplace-patr-banner"
          style={{ backgroundColor: "var(--status-low-bg)", marginBottom: "calc(var(--spacing) * 4)" }}
        >
          <CheckCircle2 size={20} className="marketplace-patr-banner-icon" />
          <div style={{ flex: 1 }}>
            <strong className="t-display-14m">{onboardingSuccessToast}</strong>
          </div>
          <button
            type="button"
            className="btn btn-xs btn-secondary"
            onClick={() => setOnboardingSuccessToast(null)}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Header & PATR Safeguard Banner */}
      <div className="page-header">
        <div style={{ display: "flex", alignItems: "center", gap: "calc(var(--spacing) * 2.5)" }}>
          <Store size={28} strokeWidth={1.5} className="brand-icon" style={{ width: "2rem", height: "2rem" }} />
          <div>
            <h1 className="page-title t-display-32">Sell island goods to the mainland</h1>
            <p className="page-lead">
              Island-to-mainland fair trade bridging Nicobar &amp; Karen artisan cooperatives directly with patrons.
              80% direct-to-artisan payouts, with 15% dedicated to island clean infrastructure.
            </p>
          </div>
        </div>
      </div>

      {/* PATR Safeguards Banner */}
      <div className="marketplace-patr-banner" role="region" aria-label="PATR Regulatory Safeguards">
        <ShieldCheck size={24} className="marketplace-patr-banner-icon" aria-hidden="true" />
        <div style={{ display: "flex", flexDirection: "column", gap: "calc(var(--spacing) * 1)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "calc(var(--spacing) * 2)", flexWrap: "wrap" }}>
            <span className="t-display-14m" style={{ color: "var(--chart-2)" }}>
              PATR (Protection of Aboriginal Tribes Regulation) Strict Ethical Boundary
            </span>
            <span className="chip chip-neutral" style={{ fontSize: "var(--text-xs)" }}>
              1956 / 2012 Law Compliant
            </span>
          </div>
          <p className="t-sans-12" style={{ margin: 0, lineHeight: 1.55 }}>
            This cooperative exchange trades <strong>exclusively</strong> with integrated agrarian island communities
            (Nicobarese Tuhets &amp; Karen Craft Guilds). In accordance with India&apos;s Andaman &amp; Nicobar PATR
            mandates, commercial exploitation, uninvited contact, and tourist intrusion regarding Particularly
            Vulnerable Tribal Groups (PVTGs) — including the <em>Jarawa, Sentinelese, Onge, Shompen, and Great Andamanese</em>
            — are strictly prohibited. All listings feature verified lineage provenance, non-destructive harvest, and direct cooperative benefit-sharing.
          </p>
        </div>
      </div>

      {/* Community Infrastructure Fund KPI Strip */}
      <div style={{ display: "flex", flexDirection: "column", gap: "calc(var(--spacing) * 3)" }}>
        <div className="kpi-grid">
          <div className="kpi-card">
            <span className="t-mono-12uc" style={{ color: "var(--text-muted)" }}>
              Total Fund Pooled
            </span>
            <span className="t-display-24" style={{ fontWeight: 600 }}>
              ₹{infraTotals.totalPoolInr.toLocaleString("en-IN")}
            </span>
            <span className="t-sans-12" style={{ color: "var(--text-muted)" }}>
              15% infrastructure dividend from {infraTotals.orderCount} cooperative orders + seed pool
            </span>
          </div>

          <div className="kpi-card">
            <span className="t-mono-12uc" style={{ color: "var(--text-muted)" }}>
              Direct Artisan Payouts
            </span>
            <span className="t-display-24" style={{ fontWeight: 600, color: "var(--chart-2)" }}>
              ₹{infraTotals.artisanPayoutsTotalInr.toLocaleString("en-IN")}
            </span>
            <span className="t-sans-12" style={{ color: "var(--text-muted)" }}>
              80% gross proceeds delivered to village Tuhets &amp; weavers without middlemen
            </span>
          </div>

          <div className="kpi-card">
            <span className="t-mono-12uc" style={{ color: "var(--text-muted)" }}>
              Consolidated Hub Orders
            </span>
            <span className="t-display-24" style={{ fontWeight: 600 }}>
              {orders.length} orders
            </span>
            <span className="t-sans-12" style={{ color: "var(--text-muted)" }}>
              5% hub logistics (₹{infraTotals.hubLogisticsTotalInr.toLocaleString("en-IN")}) backing maritime dispatch
            </span>
          </div>

          <div className="kpi-card">
            <span className="t-mono-12uc" style={{ color: "var(--text-muted)" }}>
              Impact Allocation
            </span>
            <span className="t-display-24" style={{ fontWeight: 600 }}>
              4 Pillars
            </span>
            <span className="t-sans-12" style={{ color: "var(--text-muted)" }}>
              Solar microgrids, cold-chains, island clinics &amp; digital hubs
            </span>
          </div>
        </div>

        {/* 4 Infrastructure Pillars Breakdown */}
        <div className="marketplace-pillar-grid">
          {(Object.keys(INFRASTRUCTURE_PILLARS) as InfrastructurePillar[]).map((pKey) => {
            const pillar = INFRASTRUCTURE_PILLARS[pKey];
            const Icon = PILLAR_ICONS[pKey] || Layers;
            const amount = infraTotals.byPillar[pKey] || 0;
            const percentage = Math.min(100, Math.round((amount / infraTotals.totalPoolInr) * 100));

            return (
              <div key={pKey} className="marketplace-pillar-card">
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "calc(var(--spacing) * 1.5)" }}>
                    <Icon size={16} strokeWidth={1.75} style={{ color: "var(--chart-2)" }} />
                    <span className="t-display-14m">{pillar.shortLabel}</span>
                  </div>
                  <span className="t-mono-12uc" style={{ fontWeight: 600 }}>
                    ₹{amount.toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="stat-bar-track" style={{ height: "6px" }}>
                  <div className="stat-bar-fill" style={{ width: `${percentage}%`, backgroundColor: "var(--chart-2)" }} />
                </div>
                <span className="t-sans-12" style={{ color: "var(--text-muted)", fontSize: "0.75rem", lineHeight: 1.35 }}>
                  {pillar.description}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Maritime Hub Consolidation Alerts (Vonage SMS) */}
      <div style={{ marginBottom: "calc(var(--spacing) * 5)" }}>
        <MarketplaceHubDispatchPanel orders={orders} isOffline={isOffline} />
      </div>

      {/* Toolbar: Search, Filters, GI Toggle & Onboard Button */}
      <div className="marketplace-toolbar">
        <div className="marketplace-filters">
          <div style={{ position: "relative", minWidth: "220px" }}>
            <Search
              size={14}
              style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)" }}
            />
            <input
              type="text"
              className="input input-sm"
              style={{ paddingLeft: "32px", width: "100%" }}
              placeholder="Search crafts, materials, artisans..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <label style={{ display: "flex", alignItems: "center", gap: "calc(var(--spacing) * 1.5)", fontSize: "var(--text-sm)" }}>
            <span className="field-label" style={{ margin: 0 }}>Community:</span>
            <select
              className="select select-sm"
              value={communityFilter}
              onChange={(e) => setCommunityFilter(e.target.value)}
            >
              <option value="all">All Communities</option>
              <option value="nicobarese">Nicobarese Tuhets</option>
              <option value="karen">Karen Craft Guild</option>
            </select>
          </label>

          <label style={{ display: "flex", alignItems: "center", gap: "calc(var(--spacing) * 1.5)", fontSize: "var(--text-sm)" }}>
            <span className="field-label" style={{ margin: 0 }}>Category:</span>
            <select
              className="select select-sm"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">All Categories</option>
              <option value="textiles_mats">Textiles &amp; Mats</option>
              <option value="food_oils">Food &amp; Oils</option>
              <option value="woodcraft_boats">Woodcraft &amp; Boats</option>
            </select>
          </label>

          <label className="checkbox-row" style={{ userSelect: "none" }}>
            <input
              type="checkbox"
              checked={giOnly}
              onChange={(e) => setGiOnly(e.target.checked)}
            />
            <span style={{ fontSize: "var(--text-sm)" }}>GI-Verified Only</span>
          </label>
        </div>

        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => {
            setOnboardingError(null);
            setIsOnboardingOpen(true);
          }}
        >
          <Plus size={14} strokeWidth={2} />
          Onboard Artisan Listing
        </button>
      </div>

      {/* Catalog Grid */}
      {isLoading ? (
        <div style={{ textAlign: "center", padding: "calc(var(--spacing) * 12) 0" }}>
          <Loader2 size={32} className="spin" style={{ margin: "0 auto", color: "var(--text-muted)" }} />
          <p className="t-sans-12" style={{ marginTop: "calc(var(--spacing) * 2)" }}>Loading artisan cooperative catalog...</p>
        </div>
      ) : filteredListings.length === 0 ? (
        <div className="card" style={{ padding: "calc(var(--spacing) * 8)", textAlign: "center" }}>
          <ShoppingBag size={40} style={{ margin: "0 auto", color: "var(--text-muted)", strokeWidth: 1.25 }} />
          <h3 className="t-display-18" style={{ marginTop: "calc(var(--spacing) * 2)" }}>No artisan listings match your search</h3>
          <p className="t-sans-12" style={{ color: "var(--text-muted)" }}>
            Try adjusting your search terms or clearing the community &amp; GI filters.
          </p>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ alignSelf: "center", marginTop: "calc(var(--spacing) * 2)" }}
            onClick={() => {
              setSearchQuery("");
              setCommunityFilter("all");
              setCategoryFilter("all");
              setGiOnly(false);
            }}
          >
            Clear all filters
          </button>
        </div>
      ) : (
        <div className="marketplace-catalog-grid">
          {filteredListings.map((item) => {
            const split = calculatePayoutSplit(item.priceInr);
            const PillarIcon = PILLAR_ICONS[item.infrastructurePillar] || Sun;

            return (
              <div key={item.id} className="marketplace-product-card">
                <div style={{ display: "flex", flexDirection: "column", gap: "calc(var(--spacing) * 2.5)" }}>
                  {/* Product Photography */}
                  {item.imageUrl && (
                    <div
                      style={{
                        width: "100%",
                        aspectRatio: "4 / 3",
                        borderRadius: "var(--radius-lg)",
                        overflow: "hidden",
                        backgroundColor: "var(--background-secondary)",
                        border: "1px solid var(--divider)",
                      }}
                    >
                      <img
                        src={resolveMarketplaceImage(item.imageUrl)}
                        alt={item.title}
                        loading="lazy"
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                          display: "block",
                        }}
                      />
                    </div>
                  )}

                  {/* Badge & Chips */}
                  <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "calc(var(--spacing) * 2)" }}>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "calc(var(--spacing) * 1.5)" }}>
                      <span className="chip chip-neutral" style={{ fontSize: "var(--text-xs)" }}>
                        {COMMUNITY_LABELS[item.community] || item.community}
                      </span>
                      <span className="chip chip-neutral" style={{ fontSize: "var(--text-xs)" }}>
                        {ISLAND_LABELS[item.island]}
                      </span>
                    </div>

                    {item.giVerified && (
                      <span
                        className="badge"
                        style={{
                          backgroundColor: "var(--status-low-bg)",
                          color: "var(--chart-2)",
                          borderColor: "var(--status-low-border)",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          fontSize: "0.75rem",
                          fontWeight: 600,
                          padding: "2px 8px",
                          borderRadius: "9999px",
                        }}
                        title={item.giTag || "GI-Tagged Heritage Craft"}
                      >
                        <ShieldCheck size={12} strokeWidth={2} />
                        GI Certified
                      </span>
                    )}
                  </div>

                  {/* Title & Local Name */}
                  <div>
                    <h3 className="t-display-18" style={{ margin: 0, fontWeight: 600 }}>
                      {item.title}
                    </h3>
                    {item.localName && (
                      <span className="t-sans-12" style={{ color: "var(--text-muted)", fontStyle: "italic" }}>
                        Vernacular: &ldquo;{item.localName}&rdquo;
                      </span>
                    )}
                  </div>

                  {/* Artisan & Cooperative */}
                  <div style={{ fontSize: "var(--text-xs)", color: "var(--text-muted)", lineHeight: 1.4 }}>
                    <div><strong>Artisan:</strong> {item.artisanName}</div>
                    <div><strong>Cooperative:</strong> {item.cooperativeName}</div>
                  </div>

                  {/* Sustainable Material Note */}
                  <div style={{ display: "flex", alignItems: "flex-start", gap: "6px", fontSize: "var(--text-xs)", color: "var(--text-default)" }}>
                    <Leaf size={14} style={{ color: "var(--chart-2)", flexShrink: 0, marginTop: "2px" }} />
                    <span style={{ lineHeight: 1.35 }}>{item.sustainableMaterials}</span>
                  </div>

                  {/* Pillar Beneficiary Pill */}
                  <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "var(--text-xs)", color: "var(--text-muted)" }}>
                    <PillarIcon size={13} style={{ color: "var(--chart-2)" }} />
                    <span>Funds: {INFRASTRUCTURE_PILLARS[item.infrastructurePillar].shortLabel}</span>
                  </div>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "calc(var(--spacing) * 3)" }}>
                  {/* Transparent Payout Strip */}
                  <div className="marketplace-payout-strip">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                      <span className="t-display-20" style={{ fontWeight: 600 }}>
                        ₹{item.priceInr.toLocaleString("en-IN")}
                      </span>
                      <span style={{ fontSize: "0.7rem", color: "var(--text-muted)" }}>Fixed Fair-Trade Price</span>
                    </div>
                    <div style={{ borderTop: "1px dashed var(--divider)", marginTop: "4px", paddingTop: "4px", fontSize: "0.7rem", color: "var(--text-muted)" }}>
                      <span style={{ color: "var(--chart-2)", fontWeight: 600 }}>₹{split.artisanPayoutInr} Artisan (80%)</span>
                      {" · "}
                      <span>₹{split.infraFundInr} Fund (15%)</span>
                      {" · "}
                      <span>₹{split.hubLogisticsInr} Hub (5%)</span>
                    </div>
                  </div>

                  {/* Order Button */}
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ width: "100%", justifyContent: "center" }}
                    onClick={() => {
                      setSelectedListing(item);
                      setOrderQuantity(1);
                      setBuyerNote("");
                      setOrderSuccessMsg(null);
                    }}
                  >
                    <ShoppingBag size={14} />
                    View provenance &amp; order
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Provenance & Demo Order Modal */}
      {selectedListing && (
        <div className="modal-backdrop" onClick={() => setSelectedListing(null)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "calc(var(--spacing) * 3)" }}>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "calc(var(--spacing) * 2)", marginBottom: "4px" }}>
                  <span className="chip chip-neutral" style={{ fontSize: "var(--text-xs)" }}>
                    {CATEGORY_LABELS[selectedListing.category]}
                  </span>
                  {selectedListing.giVerified && (
                    <span
                      className="badge"
                      style={{
                        backgroundColor: "var(--status-low-bg)",
                        color: "var(--chart-2)",
                        borderColor: "var(--status-low-border)",
                        fontSize: "0.75rem",
                        padding: "2px 8px",
                      }}
                    >
                      <ShieldCheck size={12} style={{ display: "inline", marginRight: "4px" }} />
                      {selectedListing.giTag || "GI Digital Authenticity Verified"}
                    </span>
                  )}
                </div>
                <h2 className="t-display-24" style={{ margin: 0 }}>
                  {selectedListing.title}
                </h2>
                {selectedListing.localName && (
                  <span className="t-sans-12" style={{ color: "var(--text-muted)", fontStyle: "italic" }}>
                    Vernacular designation: &ldquo;{selectedListing.localName}&rdquo;
                  </span>
                )}
              </div>

              <button
                type="button"
                className="btn btn-xs btn-secondary"
                onClick={() => setSelectedListing(null)}
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>

            <div className="marketplace-modal-details">
              {selectedListing.imageUrl && (
                <div
                  style={{
                    width: "100%",
                    maxHeight: "260px",
                    borderRadius: "var(--radius-lg)",
                    overflow: "hidden",
                    backgroundColor: "var(--background-secondary)",
                    border: "1px solid var(--divider)",
                  }}
                >
                  <img
                    src={resolveMarketplaceImage(selectedListing.imageUrl)}
                    alt={selectedListing.title}
                    style={{
                      width: "100%",
                      height: "100%",
                      maxHeight: "260px",
                      objectFit: "cover",
                      display: "block",
                    }}
                  />
                </div>
              )}

              {/* Artisan Profile & Cooperative Guild */}
              <div className="marketplace-section-box">
                <span className="t-mono-12uc" style={{ color: "var(--text-muted)" }}>Artisan &amp; Guild Lineage</span>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "calc(var(--spacing) * 2)", fontSize: "var(--text-sm)" }}>
                  <div>
                    <strong>Master Artisan:</strong> {selectedListing.artisanName}
                  </div>
                  <div>
                    <strong>Cooperative:</strong> {selectedListing.cooperativeName}
                  </div>
                  <div>
                    <strong>Community:</strong> {COMMUNITY_LABELS[selectedListing.community]}
                  </div>
                  <div>
                    <strong>Origin &amp; Logistics Hub:</strong> {ISLAND_LABELS[selectedListing.island]} ({selectedListing.hub})
                  </div>
                </div>
              </div>

              {/* Sustainable Materials & Crafting Technique */}
              <div className="marketplace-section-box">
                <span className="t-mono-12uc" style={{ color: "var(--text-muted)" }}>Regenerative Materials &amp; Customary Craft</span>
                <div style={{ fontSize: "var(--text-sm)", display: "flex", flexDirection: "column", gap: "calc(var(--spacing) * 1.5)" }}>
                  <div>
                    <strong>Harvesting Ethics:</strong> {selectedListing.sustainableMaterials}
                  </div>
                  <div>
                    <strong>Crafting Technique:</strong> {selectedListing.craftingTechnique}
                  </div>
                </div>
              </div>

              {/* Vernacular & English Stories */}
              <div className="marketplace-section-box">
                <span className="t-mono-12uc" style={{ color: "var(--text-muted)" }}>Cultural Context &amp; Story</span>
                <p className="t-sans-14" style={{ margin: 0 }}>
                  {selectedListing.storyEnglish}
                </p>
                {selectedListing.storyVernacular && (
                  <div style={{ marginTop: "calc(var(--spacing) * 2)", padding: "calc(var(--spacing) * 2)", backgroundColor: "var(--background)", borderRadius: "var(--radius-md)", border: "1px solid var(--divider)" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "4px" }}>
                      <Globe size={13} style={{ color: "var(--chart-2)" }} />
                      <span className="t-mono-12uc" style={{ fontSize: "0.6875rem", color: "var(--text-muted)" }}>
                        Recorded in {selectedListing.vernacularLocale === "ncb" ? "Nicobarese" : "Vernacular"}
                      </span>
                    </div>
                    <span className="t-sans-12" style={{ fontStyle: "italic" }}>
                      &ldquo;{selectedListing.storyVernacular}&rdquo;
                    </span>
                  </div>
                )}
              </div>

              {/* Order Form or Success State */}
              {orderSuccessMsg ? (
                <div className="stack-sm">
                  <div
                    className="marketplace-patr-banner"
                    style={{ backgroundColor: "var(--status-low-bg)" }}
                  >
                    <PackageCheck size={24} className="marketplace-patr-banner-icon" />
                    <div style={{ display: "flex", flexDirection: "column", gap: "calc(var(--spacing) * 1)" }}>
                      <span className="t-display-14m" style={{ color: "var(--chart-2)" }}>Order Placed Successfully</span>
                      <p className="t-sans-12" style={{ margin: 0 }}>{orderSuccessMsg}</p>
                      <button
                        type="button"
                        className="btn btn-secondary btn-xs"
                        style={{ alignSelf: "flex-start", marginTop: "calc(var(--spacing) * 1.5)" }}
                        onClick={() => {
                          setSelectedListing(null);
                          setLastPlacedOrder(null);
                        }}
                      >
                        Return to catalog
                      </button>
                    </div>
                  </div>
                  {lastPlacedOrder && (
                    <MarketplaceVonageOrderActions
                      order={lastPlacedOrder}
                      listing={selectedListing}
                      isOffline={isOffline}
                    />
                  )}
                </div>
              ) : (
                <form onSubmit={handlePlaceOrder} style={{ display: "flex", flexDirection: "column", gap: "calc(var(--spacing) * 3)" }}>
                  <div className="marketplace-section-box" style={{ backgroundColor: "var(--background-highlight)" }}>
                    <span className="t-mono-12uc" style={{ color: "var(--text-static-dark)" }}>
                      Transparent Payout Breakdown (Qty: {orderQuantity})
                    </span>

                    <div style={{ display: "flex", alignItems: "center", gap: "calc(var(--spacing) * 4)", marginTop: "calc(var(--spacing) * 1)" }}>
                      <label style={{ display: "flex", alignItems: "center", gap: "calc(var(--spacing) * 2)" }}>
                        <span className="field-label" style={{ margin: 0, color: "var(--text-static-dark)" }}>Quantity:</span>
                        <select
                          className="select select-sm"
                          value={orderQuantity}
                          onChange={(e) => setOrderQuantity(Number(e.target.value))}
                        >
                          {[1, 2, 3, 4, 5, 8, 10].map((num) => (
                            <option key={num} value={num}>
                              {num}
                            </option>
                          ))}
                        </select>
                      </label>

                      <div style={{ flex: 1, display: "flex", justifyContent: "flex-end" }}>
                        <span className="t-display-24" style={{ fontWeight: 600, color: "var(--text-static-dark)" }}>
                          ₹{(selectedListing.priceInr * orderQuantity).toLocaleString("en-IN")}
                        </span>
                      </div>
                    </div>

                    {orderSplit && (
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                          gap: "calc(var(--spacing) * 2)",
                          marginTop: "calc(var(--spacing) * 2)",
                          paddingTop: "calc(var(--spacing) * 2)",
                          borderTop: "1px dashed var(--divider)",
                          fontSize: "var(--text-xs)",
                        }}
                      >
                        <div>
                          <strong style={{ color: "var(--chart-2)" }}>80% Artisan Direct</strong>
                          <div>₹{orderSplit.artisanPayoutInr.toLocaleString("en-IN")}</div>
                        </div>
                        <div>
                          <strong>15% Infrastructure</strong>
                          <div>₹{orderSplit.infraFundInr.toLocaleString("en-IN")}</div>
                        </div>
                        <div>
                          <strong>5% Maritime Hub</strong>
                          <div>₹{orderSplit.hubLogisticsInr.toLocaleString("en-IN")}</div>
                        </div>
                      </div>
                    )}
                  </div>

                  <label className="field">
                    <span className="field-label">Delivery Note / Mainland Harbor Pickup Instructions</span>
                    <input
                      type="text"
                      className="input input-sm"
                      placeholder="e.g. Consolidated shipment to Haddo Wharf, Port Blair or parcel dispatch"
                      value={buyerNote}
                      onChange={(e) => setBuyerNote(e.target.value)}
                    />
                  </label>

                  <div style={{ display: "flex", justifyContent: "flex-end", gap: "calc(var(--spacing) * 2)" }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setSelectedListing(null)}
                    >
                      Cancel
                    </button>
                    <button type="submit" className="btn btn-primary btn-sm">
                      <ShoppingBag size={14} />
                      Place Demo Order (Offline)
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* AI-Assisted Vernacular Onboarding Modal */}
      {isOnboardingOpen && (
        <div className="modal-backdrop" onClick={() => setIsOnboardingOpen(false)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "52rem" }}>
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
              <div>
                <span className="chip chip-neutral" style={{ fontSize: "var(--text-xs)", marginBottom: "4px" }}>
                  <Sparkles size={12} style={{ color: "var(--chart-2)" }} /> AI-Assisted Vernacular Onboarding
                </span>
                <h2 className="t-display-24" style={{ margin: 0 }}>
                  Onboard Artisan Cooperative Listing
                </h2>
                <p className="t-sans-12" style={{ color: "var(--text-muted)", margin: "4px 0 0 0" }}>
                  Add a verified artisan craft to the offline catalog. Vernacular narratives are translated automatically with PATR safety checks.
                </p>
              </div>

              <button
                type="button"
                className="btn btn-xs btn-secondary"
                onClick={() => setIsOnboardingOpen(false)}
              >
                <X size={16} />
              </button>
            </div>

            {onboardingError && (
              <div className="marketplace-patr-banner" style={{ backgroundColor: "var(--status-critical-bg)", borderColor: "var(--status-critical-border)" }}>
                <ShieldAlert size={20} style={{ color: "var(--destructive)", flexShrink: 0 }} />
                <div style={{ fontSize: "var(--text-sm)", color: "var(--destructive)" }}>
                  <strong>Safeguard Check Failed:</strong> {onboardingError}
                </div>
              </div>
            )}

            <form onSubmit={handleOnboardSubmit} style={{ display: "flex", flexDirection: "column", gap: "calc(var(--spacing) * 3)" }}>
              <div className="form-grid-2">
                <label className="field">
                  <span className="field-label">Craft Title *</span>
                  <input
                    type="text"
                    required
                    className="input input-sm"
                    placeholder="e.g. Chatrai-Hileuoi Pandanus Mat"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                  />
                </label>

                <label className="field">
                  <span className="field-label">Local Vernacular Name</span>
                  <input
                    type="text"
                    className="input input-sm"
                    placeholder="e.g. Chatrai-Hileuoi"
                    value={formLocalName}
                    onChange={(e) => setFormLocalName(e.target.value)}
                  />
                </label>
              </div>

              <div className="form-grid-2">
                <label className="field">
                  <span className="field-label">Community * (PATR Safeguard Restricted)</span>
                  <select
                    className="select select-sm"
                    value={formCommunity}
                    onChange={(e) => setFormCommunity(e.target.value as MarketplaceCommunity)}
                  >
                    <option value="nicobarese">Nicobarese Tuhets (Permitted)</option>
                    <option value="karen">Karen Craft Guild (Permitted)</option>
                  </select>
                  <span className="t-sans-12" style={{ color: "var(--text-muted)", fontSize: "0.75rem" }}>
                    PVTG tribes are strictly excluded from commercialization under PATR regulations.
                  </span>
                </label>

                <label className="field">
                  <span className="field-label">Island</span>
                  <select
                    className="select select-sm"
                    value={formIsland}
                    onChange={(e) => setFormIsland(e.target.value as Island)}
                  >
                    <option value="car_nicobar">Car Nicobar</option>
                    <option value="nancowry">Nancowry</option>
                    <option value="katchal">Katchal</option>
                    <option value="teressa">Teressa</option>
                    <option value="great_nicobar">Great Nicobar</option>
                    <option value="unknown">Unknown / All Islands</option>
                  </select>
                </label>
              </div>

              <div className="form-grid-2">
                <label className="field">
                  <span className="field-label">Consolidated Maritime Hub</span>
                  <select
                    className="select select-sm"
                    value={formHub}
                    onChange={(e) => setFormHub(e.target.value as "Car Nicobar Hub" | "Port Blair Hub")}
                  >
                    <option value="Car Nicobar Hub">Car Nicobar Hub</option>
                    <option value="Port Blair Hub">Port Blair Hub</option>
                  </select>
                </label>

                <label className="field">
                  <span className="field-label">Category</span>
                  <select
                    className="select select-sm"
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as MarketplaceCategory)}
                  >
                    <option value="textiles_mats">Textiles &amp; Mats</option>
                    <option value="food_oils">Food &amp; Oils</option>
                    <option value="woodcraft_boats">Woodcraft &amp; Boats</option>
                  </select>
                </label>
              </div>

              <div className="form-grid-2">
                <label className="field">
                  <span className="field-label">Fair Trade Price (₹ INR) *</span>
                  <input
                    type="number"
                    min={100}
                    step={50}
                    required
                    className="input input-sm"
                    value={formPriceInr}
                    onChange={(e) => setFormPriceInr(Number(e.target.value))}
                  />
                </label>

                <label className="field">
                  <span className="field-label">Target Infrastructure Fund Pillar</span>
                  <select
                    className="select select-sm"
                    value={formInfrastructurePillar}
                    onChange={(e) => setFormInfrastructurePillar(e.target.value as InfrastructurePillar)}
                  >
                    <option value="solar_microgrids">Solar Microgrids (Clean Energy)</option>
                    <option value="cold_storage">Cold-Storage Logistics (Food/Oil Preservation)</option>
                    <option value="healthcare_clinics">Healthcare Clinics (Diagnostic Gear)</option>
                    <option value="digital_education">Digital Education Centers (Offline Tablets)</option>
                  </select>
                </label>
              </div>

              <div className="form-grid-2">
                <label className="field">
                  <span className="field-label">Artisan Name / Elders Guild *</span>
                  <input
                    type="text"
                    required
                    className="input input-sm"
                    placeholder="e.g. Ruth Martha &amp; Elders Guild"
                    value={formArtisanName}
                    onChange={(e) => setFormArtisanName(e.target.value)}
                  />
                </label>

                <label className="field">
                  <span className="field-label">Cooperative / Tuhet Name *</span>
                  <input
                    type="text"
                    required
                    className="input input-sm"
                    placeholder="e.g. Car Nicobar Tuhet Weavers Cooperative"
                    value={formCooperativeName}
                    onChange={(e) => setFormCooperativeName(e.target.value)}
                  />
                </label>
              </div>

              <div className="form-grid-2">
                <label className="field">
                  <span className="field-label">Sustainable Materials &amp; Harvest Ethics</span>
                  <input
                    type="text"
                    className="input input-sm"
                    placeholder="e.g. Coastal Pandanus leaves, deadwood cedar, mangrove dyes"
                    value={formSustainableMaterials}
                    onChange={(e) => setFormSustainableMaterials(e.target.value)}
                  />
                </label>

                <label className="field">
                  <span className="field-label">Traditional Crafting Technique</span>
                  <input
                    type="text"
                    className="input input-sm"
                    placeholder="e.g. Herringbone plaiting, cold expeller pressing"
                    value={formCraftingTechnique}
                    onChange={(e) => setFormCraftingTechnique(e.target.value)}
                  />
                </label>
              </div>

              {/* GI Tag Row */}
              <div style={{ display: "flex", alignItems: "center", gap: "calc(var(--spacing) * 4)", flexWrap: "wrap" }}>
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={formGiVerified}
                    onChange={(e) => setFormGiVerified(e.target.checked)}
                  />
                  <span>Geographical Indication (GI) Verified</span>
                </label>

                {formGiVerified && (
                  <input
                    type="text"
                    className="input input-sm"
                    style={{ flex: 1, minWidth: "220px" }}
                    placeholder="GI Tag Description (e.g. GI-Tagged Heritage Craft)"
                    value={formGiTag}
                    onChange={(e) => setFormGiTag(e.target.value)}
                  />
                )}
              </div>

              {/* Vernacular Story with AI Translator */}
              <div className="marketplace-section-box">
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "calc(var(--spacing) * 2)" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "calc(var(--spacing) * 2)" }}>
                    <span className="t-mono-12uc">Vernacular Provenance Story</span>
                    <select
                      className="select select-xs"
                      value={formVernacularLocale}
                      onChange={(e) => setFormVernacularLocale(e.target.value as Locale)}
                    >
                      <option value="ncb">Nicobarese (ncb)</option>
                      <option value="hi">Hindi (hi)</option>
                      <option value="en">English (en)</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    className="btn btn-secondary btn-xs"
                    disabled={translatingStory || !formStoryVernacular.trim()}
                    onClick={handleTranslateStory}
                  >
                    {translatingStory ? (
                      <>
                        <Loader2 size={12} className="spin" />
                        Translating...
                      </>
                    ) : (
                      <>
                        <Sparkles size={12} style={{ color: "var(--chart-2)" }} />
                        Translate Vernacular Story to English
                      </>
                    )}
                  </button>
                </div>

                <textarea
                  className="textarea"
                  rows={2}
                  placeholder="Enter provenance story in local vernacular (e.g. Nicobarese oral tradition)..."
                  value={formStoryVernacular}
                  onChange={(e) => setFormStoryVernacular(e.target.value)}
                />

                <label className="field" style={{ marginTop: "calc(var(--spacing) * 1.5)" }}>
                  <span className="field-label">English Story / Catalog Description *</span>
                  <textarea
                    className="textarea"
                    rows={3}
                    required
                    placeholder="English description describing cultural lineage, usage, and community benefit..."
                    value={formStoryEnglish}
                    onChange={(e) => setFormStoryEnglish(e.target.value)}
                  />
                </label>
              </div>

              {/* Cooperative Lead Verification (Vonage Verify OTP) */}
              <MarketplaceVerifyWidget
                isOffline={isOffline}
                verifiedPhone={formVerifiedPhone}
                onVerified={(phone) => setFormVerifiedPhone(phone || null)}
              />

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "calc(var(--spacing) * 2)" }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setIsOnboardingOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={onboardingSubmitting}
                  className="btn btn-primary btn-sm"
                >
                  {onboardingSubmitting ? (
                    <>
                      <Loader2 size={14} className="spin" />
                      Validating &amp; Onboarding...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={14} />
                      Publish to Marketplace
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
