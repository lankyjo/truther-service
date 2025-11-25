import express from "express";
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

const app = express();
app.use(express.json({ limit: "1mb" }));

app.post("/scrape", async (req, res) => {
  const { url } = req.body;

  if (!url) return res.status(400).json({ error: "URL is required" });

  try {
    const browser = await puppeteer.launch({
      executablePath: await chromium.executablePath(),
      args: chromium.args,
      defaultViewport: chromium.defaultViewport,
      headless: chromium.headless,
    });

    const page = await browser.newPage();
    await page.setUserAgent(
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    );

    await page.goto(url, {
      waitUntil: "domcontentloaded",
      timeout: 15000,
    });

    const data = await page.evaluate(() => {
      const getMeta = (prop) =>
        document.querySelector(`meta[property="${prop}"]`)?.content ||
        document.querySelector(`meta[name="${prop}"]`)?.content ||
        "";

      const title =
        getMeta("og:title") ||
        getMeta("twitter:title") ||
        document.title ||
        "";
      const description =
        getMeta("og:description") ||
        getMeta("twitter:description") ||
        getMeta("description") ||
        "";
      const siteName = getMeta("og:site_name") || "";
      const author = getMeta("author") || getMeta("article:author") || siteName;
      const date = getMeta("article:published_time") || getMeta("date") || "";

      const scripts = document.querySelectorAll(
        "script, style, noscript, iframe, svg, nav, footer"
      );
      scripts.forEach((n) => n.remove());

      let bodyText =
        document.body.innerText || document.body.textContent || "";
      bodyText = bodyText.replace(/\s+/g, " ").trim().substring(0, 5000);

      return {
        metadata: { title, description, siteName, author, date },
        text: bodyText,
      };
    });

    await browser.close();
    res.json({ success: true, ...data });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.listen(3000, () => console.log("Scraper running on port 3000"));
