const fs = require("fs");
const { chromium } = require("playwright");

const SAVE_EVERY = 25;
const RESET_EVERY = 80;
const MAX_RETRIES = 3;

(async () => {
  console.log("🚀 Launching crash-safe hardened browser…");

  let browser, context, page;

  const urls = JSON.parse(fs.readFileSync("urls.json", "utf8"));
  const results = [];
  let processed = 0;

  const launch = async () => {
    if (browser) await browser.close().catch(() => {});
    browser = await chromium.launch({
      headless: false,
      slowMo: 150
    });
    context = await browser.newContext({
      viewport: { width: 1400, height: 900 },
      userAgent:
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
        "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    });
    page = await context.newPage();
  };

  await launch();

  for (let i = 0; i < urls.length; i++) {
    const { url } = urls[i];
    console.log(`🔍 (${i + 1}/${urls.length}) ${url}`);

    let success = false;

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      try {
        // Page may have died — recreate safely
        if (!page || page.isClosed()) {
          console.warn("   🔄 Page was closed, recreating…");
          page = await context.newPage();
        }

        await page.goto(url, {
          timeout: 60000,
          waitUntil: "domcontentloaded"
        });

        await page.waitForTimeout(5000);

        const data = await page.evaluate(() => {
          const txt = (el) => el?.innerText?.trim() || null;
          const name = txt(document.querySelector("h1"));
          if (!name) return null;

          let price = null;
          for (const el of document.querySelectorAll("span, div")) {
            if (/₹|\$|\/year|\/month|INR|USD/i.test(el.innerText)) {
              price = el.innerText.trim();
              break;
            }
          }

          let description = null;
          const desc =
            document.querySelector('[class*="description"]') ||
            document.querySelector("article") ||
            document.querySelector("section");
          if (desc) description = desc.innerText.trim();

          let features = [];
          document.querySelectorAll("ul li").forEach(li => {
            const t = li.innerText.trim();
            if (t.length > 10 && t.length < 200) features.push(t);
          });

          return { name, price, description, features };
        });

        if (!data) throw new Error("No DOM data");

        const category = url.split("/products/")[1]?.split("--")[0];

        let subscription = null;
        if (/1-year/i.test(url)) subscription = "1 Year";
        if (/3-year/i.test(url)) subscription = "3 Year";
        if (/monthly/i.test(url)) subscription = "Monthly";

        results.push({
          url,
          category,
          name: data.name,
          price: data.price,
          subscription,
          description: data.description,
          features: data.features
        });

        console.log(`   ✅ ${data.name}`);
        processed++;
        success = true;
        break;

      } catch (err) {
        console.warn(`   ⚠ Retry ${attempt}/${MAX_RETRIES}`);
        await new Promise(r => setTimeout(r, 5000 + Math.random() * 5000));
      }
    }

    if (!success) {
      console.warn("   ❌ Skipped after retries");
    }

    // Save progress
    if (processed % SAVE_EVERY === 0 && processed > 0) {
      fs.writeFileSync(
        "products_dom_partial.json",
        JSON.stringify(results, null, 2)
      );
      console.log("💾 Progress saved");
    }

    // Reset browser session
    if ((i + 1) % RESET_EVERY === 0) {
      console.log("🔄 Resetting browser session…");
      await launch();
      await new Promise(r => setTimeout(r, 15000));
    }

    await new Promise(r => setTimeout(r, 4000 + Math.random() * 3000));
  }

  fs.writeFileSync(
    "products_dom.json",
    JSON.stringify(results, null, 2)
  );

  console.log(`🎉 DONE — saved ${results.length} products`);
  await browser.close();
})();
