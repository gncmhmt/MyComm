import puppeteer from "puppeteer";

// --- Singleton browser (reused across requests) ---
let _browser: puppeteer.Browser | null = null;
async function getBrowser() {
  if (_browser && _browser.isConnected()) return _browser;
  _browser = await puppeteer.launch({
    headless: "new",
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",     // less /dev/shm memory
      "--no-zygote",                 // fewer processes
      "--no-first-run",
      "--disable-gpu",
      "--mute-audio",
      "--disable-features=Translate,site-per-process",
    ],
  });
  return _browser;
}

const UA = [
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
];
const getUA = () => UA[Math.floor(Math.random() * UA.length)];

export default defineEventHandler(async (event) => {
  const { url } = await readBody(event);
  if (!url || typeof url !== "string") {
    throw createError({ statusCode: 400, statusMessage: "Missing url" });
  }

  const browser = await getBrowser();
  const context = await browser.createIncognitoBrowserContext(); // isolates cookies/cache
  const page = await context.newPage();

  try {
    // Lightweight page settings
    await page.setUserAgent(getUA());
    await page.setJavaScriptEnabled(true);
    await page.setCacheEnabled(false);

    // Remove webdriver flag before scripts run
    await page.evaluateOnNewDocument(() => {
      // @ts-ignore
      delete Object.getPrototypeOf(navigator).webdriver;
    });

    // Block heavy/irrelevant resources (biggest saver)
    await page.setRequestInterception(true);
    const blockedResourceTypes = new Set([
      "image",
      "media",
      "font",
      "stylesheet",
      "websocket",
      "manifest",
      "other", // prefetch, ping, etc.
    ]);
    const blockedHosts = [
      "googletagmanager.com",
      "google-analytics.com",
      "facebook.net",
      "doubleclick.net",
      "hotjar.com",
      "optimizely.com",
      "segment.com",
      "fullstory.com",
      "app.launchdarkly.com",
    ];
    const blockedHostSet = new Set(blockedHosts);
    page.on("request", (req) => {
      const type = req.resourceType();
      const host = new URL(req.url()).hostname.replace(/^www\./, "");
      if (blockedResourceTypes.has(type) || blockedHostSet.has(host)) {
        req.abort();
      } else {
        req.continue();
      }
    });

    // Disable service workers (no extra processes / requests)
    const client = await page.target().createCDPSession();
    await client.send("ServiceWorker.disable");
    await client.send("Network.setCacheDisabled", { cacheDisabled: true });

    const cacheBustedUrl =
      url.includes("?") ? `${url}&_nocache=${Date.now()}` : `${url}?_nocache=${Date.now()}`;

    // Navigate quickly: DOM is enough for your selectors
    await page.goto(cacheBustedUrl, {
      waitUntil: "domcontentloaded",
      timeout: 20_000,
    });

    // Wait for the first element we actually need, with a tight timeout
    // (If not found, we still proceed with NA fallbacks.)
    await page.waitForSelector('[data-testid="usp-list"], nav#sideNav, [role="banner"], .contentBlock', {
      timeout: 1500,
    }).catch(() => { /* proceed with NA */ });

    const productData = await page.evaluate((pageUrl) => {
      const NA = "#N/A";

      // date in DD.MM.YYYY (local)
      let d = new Date();
      d = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
      const date = d.toISOString().split("T")[0].split("-").reverse().join(".");

      const uspLis = document.querySelectorAll('[data-testid="usp-list"] li');
      const getUSP = (li) => {
        if (!li) return NA;
        const t = li.querySelector('[data-qubit-id="usp-title"]')?.textContent?.trim() || "";
        const desc = li.querySelector('[data-qubit-id="usp-description"]')?.textContent?.trim() || "";
        const combined = `${t} ${desc}`.trim();
        return combined || NA;
      };
      const usp1 = getUSP(uspLis[0]);
      const usp2 = getUSP(uspLis[1]);
      const usp3 = getUSP(uspLis[2]);

      const sideNav = document.querySelector("nav#sideNav");
      let sideNavLabels = [];
      if (sideNav) {
        const allButtons = sideNav.querySelectorAll(".sideNav__branch > button");
        const topButtons = Array.from(allButtons).filter((btn) => {
          const branch = btn.closest(".sideNav__branch");
          return branch && !branch.parentElement?.closest(".sideNav__branch");
        });
        const labelFromBtn = (btn) => {
          const labelDiv = btn.querySelector('div[class*="kimUpx"]') || btn.querySelector("div");
          const raw = (labelDiv?.textContent ?? btn.textContent ?? "")
            .replace(/\s*\+\s*$/, "")
            .replace(/\s+/g, " ")
            .trim();
          return raw || "";
        };
        sideNavLabels = topButtons.map(labelFromBtn).filter(Boolean);
      }
      while (sideNavLabels.length < 7) sideNavLabels.push(NA);

      const banner =
        document.querySelector('[role="banner"][aria-label="homepage banner"]') ||
        document.querySelector('.contentBlock.contentBlock--clickable.js-contentBlock');

      const pickAnchors = () =>
        banner ? banner.querySelectorAll('a[class*="contentBlock-body-link"]') : [];
      const getBtnLabel = (a) =>
        ((a?.querySelector('[class*="contentBlock-body-link-label"]')?.textContent || a?.textContent || "")
          .replace(/\s+/g, " ")
          .trim()) || NA;
      const getBtnHref = (a) => {
        if (!a) return NA;
        const raw = a.getAttribute("href") || "";
        if (!raw) return NA;
        try {
          return new URL(raw, location.origin).href;
        } catch {
          return NA;
        }
      };

      let hpBtn1 = NA, hpBtn2 = NA, hpBtn3 = NA, hpBtn4 = NA;
      let hpBtnLink1 = NA, hpBtnLink2 = NA, hpBtnLink3 = NA, hpBtnLink4 = NA;

      const anchors = pickAnchors();
      if (anchors && anchors.length) {
        const [a0, a1, a2, a3] = [anchors[0], anchors[1], anchors[2], anchors[3]];
        hpBtn1 = getBtnLabel(a0); hpBtn2 = getBtnLabel(a1);
        hpBtn3 = getBtnLabel(a2); hpBtn4 = getBtnLabel(a3);
        hpBtnLink1 = getBtnHref(a0); hpBtnLink2 = getBtnHref(a1);
        hpBtnLink3 = getBtnHref(a2); hpBtnLink4 = getBtnHref(a3);
      }

      const getBannerImageUrl = () => {
        if (!banner) return "";
        const img = banner.querySelector(".contentBlock-picture img");
        if (img?.getAttribute("src")) return img.getAttribute("src") || "";
        const srcDesktop = banner
          .querySelector('.contentBlock-picture source[media="(min-width: 1024px)"]')
          ?.getAttribute("srcset");
        if (srcDesktop) {
          return srcDesktop.split(",")[0].trim().split(" ")[0];
        }
        return "";
      };

      let bannerImageUrl = getBannerImageUrl();
      if (bannerImageUrl) {
        bannerImageUrl = bannerImageUrl.replace("/i/", "/is/image/").split("?")[0];
      }
      const bannerImageFormula = bannerImageUrl ? `=IMAGE("${bannerImageUrl}","",3,300,900)` : NA;

      return [{
        DATE: date,
        PageURL: pageUrl,
        "HomePage USP 1": usp1,
        "HomePage USP 2": usp2,
        "HomePage USP 3": usp3,
        "Side NAV 1": sideNavLabels[0],
        "Side NAV 2": sideNavLabels[1],
        "Side NAV 3": sideNavLabels[2],
        "Side NAV 4": sideNavLabels[3],
        "Side NAV 5": sideNavLabels[4],
        "Side NAV 6": sideNavLabels[5],
        "Side NAV 7": sideNavLabels[6],
        "HP Banner Button 1": hpBtn1,
        "HP Banner Button 2": hpBtn2,
        "HP Banner Button 3": hpBtn3,
        "HP Banner Button 4": hpBtn4,
        "HP Banner Link 1": hpBtnLink1,
        "HP Banner Link 2": hpBtnLink2,
        "HP Banner Link 3": hpBtnLink3,
        "HP Banner Link 4": hpBtnLink4,
        "HP Banner Image": bannerImageFormula,
      }];
    }, cacheBustedUrl);

    return { productData };
  } finally {
    // Always free per-request resources
    await page.close().catch(() => {});
    await context.close().catch(() => {});
    // Do NOT close the shared browser; it’s reused.
  }
});
