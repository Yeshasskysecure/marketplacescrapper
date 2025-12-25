const fs = require("fs");

/* ================= CONFIG ================= */

const INPUT_FILES = [
  "products_dom.json",
  "products_dom_partial.json"
];

const OUTPUT_FILE = "products_normalized.json";

/* ================= HELPERS ================= */

function normalizeCategory(cat) {
  if (!cat) return null;
  return cat
    .replace(/-/g, " ")
    .replace(/\b\w/g, c => c.toUpperCase());
}

function cleanText(text) {
  if (!text) return "";

  return text
    .replace(/\s+/g, " ")
    .replace(
      /Buy Now|Add to cart|Wishlist|Share|Quantity|Verified Authentic Product/gi,
      ""
    )
    .replace(/Home\s+Software\s+/gi, "")
    .trim();
}

/**
 * Extract ALL pricing plans without losing raw text
 */
function extractPricing(text) {
  if (!text) return {};

  const clean = text.replace(/,/g, "");
  const pricing = {};

  const yearly = clean.match(/Yearly\s*₹\s*(\d+(\.\d+)?)/i);
  const monthly = clean.match(/Monthly\s*₹\s*(\d+(\.\d+)?)/i);
  const quarterly = clean.match(/Quarterly\s*₹\s*(\d+(\.\d+)?)/i);

  if (yearly) pricing.yearly = Number(yearly[1]);
  if (monthly) pricing.monthly = Number(monthly[1]);
  if (quarterly) pricing.quarterly = Number(quarterly[1]);

  // fallback: first price found
  if (Object.keys(pricing).length === 0) {
    const fallback = clean.match(/₹\s*(\d+(\.\d+)?)/);
    if (fallback) pricing.oneTime = Number(fallback[1]);
  }

  return pricing;
}

function inferDefaultPlan(pricing) {
  if (!pricing) return null;
  if (pricing.yearly) return "yearly";
  if (pricing.monthly) return "monthly";
  if (pricing.quarterly) return "quarterly";
  if (pricing.oneTime) return "oneTime";
  return null;
}

/* ================= MAIN ================= */

const seenUrls = new Set();
const normalized = [];

for (const file of INPUT_FILES) {
  if (!fs.existsSync(file)) continue;

  const rawProducts = JSON.parse(fs.readFileSync(file, "utf8"));

  rawProducts.forEach(p => {
    if (!p?.url || seenUrls.has(p.url)) return;
    seenUrls.add(p.url);

    const pricing = extractPricing(p.price);

    normalized.push({
      id: p.url.split("--").pop(),
      name: p.name?.trim() || null,
      category: normalizeCategory(p.category),

      pricing,
      defaultPlan: inferDefaultPlan(pricing),
      currency: "INR",

      description: {
        clean: cleanText(p.description || p.price),
        raw: p.description || null
      },

      features: Array.isArray(p.features) ? p.features.slice(0, 10) : [],

      raw: {
        priceText: p.price || null,
        descriptionText: p.description || null,
        subscriptionHint: p.subscription || null
      },

      url: p.url
    });
  });
}

fs.writeFileSync(
  OUTPUT_FILE,
  JSON.stringify(normalized, null, 2)
);

console.log(`✅ Normalized ${normalized.length} products (lossless)`);
