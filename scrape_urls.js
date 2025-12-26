const axios = require("axios");
const fs = require("fs");

(async () => {
  try {
    console.log("🚀 Fetching sitemap…");

    const sitemapUrl = "https://shop.skysecure.ai/api/sitemap";
    const response = await axios.get(sitemapUrl, {
      timeout: 30000
    });

    const text = response.data;

    // Extract ONLY product URLs
    const matches = text.match(
      /https:\/\/shop\.skysecure\.ai\/products\/[^\s"<]+/g
    ) || [];

    // Remove duplicates
    const uniqueUrls = [...new Set(matches)];

    console.log(`🔗 Found ${uniqueUrls.length} product URLs`);

    // Convert to required JSON format
    const output = uniqueUrls.map(url => ({ url }));

    fs.writeFileSync(
      "urls.json",
      JSON.stringify(output, null, 2),
      "utf8"
    );

    console.log("✅ urls.json created successfully");

  } catch (err) {
    console.error("❌ Failed to fetch sitemap:", err.message);
  }
})();
