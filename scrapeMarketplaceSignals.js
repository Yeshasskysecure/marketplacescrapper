const fs = require("fs");

const PRODUCTS_FILE = "products_normalized.json";

(() => {
  console.log("🚀 Deriving marketplace signals from normalized products…");

  const products = JSON.parse(fs.readFileSync(PRODUCTS_FILE, "utf8"));

  console.log(`📦 Loaded ${products.length} products`);

  const categoryMap = {};
  const oemMap = {};
  const bestSelling = [];
  const featured = [];
  const recentlyAdded = [];

  products.forEach((p, index) => {
    const id = p.id;
    if (!id) return;

    const category = p.category || "Unknown";
    const oem =
      p.vendor ||
      p.oem ||
      (p.name?.split(" ")[0] ?? "Unknown");

    // -------- Category grouping --------
    if (!categoryMap[category]) categoryMap[category] = [];
    categoryMap[category].push(id);

    // -------- OEM grouping --------
    if (!oemMap[oem]) oemMap[oem] = [];
    oemMap[oem].push(id);

    // -------- Heuristics --------

    // ⭐ Featured: high price OR popular vendor
    const yearly =
      p.pricing?.yearly ||
      p.pricing?.oneTime ||
      0;

    if (yearly > 100000) {
      featured.push(id);
    }

    // 🔥 Best selling heuristic:
    // - popular vendors
    // - mid-range pricing
    if (
      yearly > 20000 &&
      yearly < 200000 &&
      /microsoft|aws|azure|google/i.test(oem)
    ) {
      bestSelling.push(id);
    }

    // 🆕 Recently added (fallback: order in file)
    recentlyAdded.push({
      productId: id,
      order: index
    });
  });

  // Sort recently added (latest last in file assumed newest)
  recentlyAdded.reverse();

  fs.writeFileSync(
    "category_rankings.json",
    JSON.stringify(categoryMap, null, 2)
  );

  fs.writeFileSync(
    "oem_rankings.json",
    JSON.stringify(oemMap, null, 2)
  );

  fs.writeFileSync(
    "marketplace_signals.json",
    JSON.stringify(
      {
        bestSelling: bestSelling.slice(0, 20),
        featured: featured.slice(0, 20),
        recentlyAdded: recentlyAdded.slice(0, 20)
      },
      null,
      2
    )
  );

  console.log("🎉 Marketplace signals derived successfully");
})();
