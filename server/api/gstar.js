import { existsSync } from "node:fs";
import puppeteer from "puppeteer";

export default defineEventHandler(async (event) => {
  const { url } = await readBody(event);

  const userAgents = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
  ];
  const getUserAgent = () => userAgents[Math.floor(Math.random() * userAgents.length)];

  const launchOptions = {
    headless: "new",
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-features=site-per-process",
    ],
  };

  // macOS Chrome fallback
  if (process.platform === "darwin") {
    if (process.env.PUPPETEER_EXECUTABLE_PATH) {
      launchOptions.executablePath = process.env.PUPPETEER_EXECUTABLE_PATH;
    } else {
      const macChromePath = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
      if (existsSync(macChromePath)) launchOptions.executablePath = macChromePath;
    }
  }

  const browser = await puppeteer.launch(launchOptions);
  const page = await browser.newPage();

  // small helper to replace page.waitForTimeout
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  await page.evaluateOnNewDocument(() => {
    delete Object.getPrototypeOf(navigator).webdriver;
  });
  await page.setUserAgent(getUserAgent());

  await page.goto(url, { timeout: 0, waitUntil: "domcontentloaded" });
  await sleep(1200); // let hydration/lazy content settle

  const productData = await page.evaluate((url) => {
    const NA = "#N/A";

    // date DD.MM.YYYY
    let yourDate = new Date();
    const offset = yourDate.getTimezoneOffset();
    yourDate = new Date(yourDate.getTime() - offset * 60 * 1000);
    const date = yourDate.toISOString().split("T")[0].split("-").reverse().join(".");

    // --- HOMEPAGE USPs (first three) ---
    const uspLis = document.querySelectorAll('[data-testid="usp-list"] li');
    const getUSP = (li) => {
      if (!li) return NA;
      const t = li.querySelector('[data-qubit-id="usp-title"]')?.textContent?.trim() || "";
      const d = li.querySelector('[data-qubit-id="usp-description"]')?.textContent?.trim() || "";
      const combined = `${t} ${d}`.trim();
      return combined || NA;
    };
    const usp1 = getUSP(uspLis[0]);
    const usp2 = getUSP(uspLis[1]);
    const usp3 = getUSP(uspLis[2]);

    // --- SIDE NAV (top visible label) ---
    const sideNav = (() => {
      const nav = document.querySelector("nav#sideNav");
      if (!nav) return NA;
      // Prefer highlighted/colored label div (as in provided HTML), else any texty child of button
      const primary = nav.querySelector("button .sc-8806710d-2, button div, button span, button p");
      const txt = primary?.textContent?.trim();
      return txt || NA;
    })();

    // --- HOMEPAGE BANNER BLOCK (strict scope) ---
    const banner = document.querySelector('[role="banner"][aria-label="homepage banner"]');

    // Banner buttons (first 4) from *banner only*
    const getBtnLabel = (anchor) => {
      if (!anchor) return NA;
      const lbl = anchor.querySelector(".contentBlock-body-link-label")?.textContent?.trim() || "";
      return lbl || NA;
    };

    let hpBtn1 = NA, hpBtn2 = NA, hpBtn3 = NA, hpBtn4 = NA;
    if (banner) {
      const anchors = banner.querySelectorAll(".contentBlock-body-links .contentBlock-body-link");
      hpBtn1 = getBtnLabel(anchors[0]);
      hpBtn2 = getBtnLabel(anchors[1]);
      hpBtn3 = getBtnLabel(anchors[2]);
      hpBtn4 = getBtnLabel(anchors[3]);
    }

    // Banner image URL -> normalize to /is/image/ and strip query
    const getBannerImageUrl = () => {
      if (!banner) return "";
      const img = banner.querySelector(".contentBlock-picture img");
      if (img?.getAttribute("src")) return img.getAttribute("src");
      const srcDesktop = banner.querySelector('.contentBlock-picture source[media="(min-width: 1024px)"]')?.getAttribute("srcset");
      if (srcDesktop) {
        return srcDesktop.split(",")[0].trim().split(" ")[0];
      }
      return "";
    };

    let bannerImageUrl = getBannerImageUrl();
    if (bannerImageUrl) {
      bannerImageUrl = bannerImageUrl.replace("/i/", "/is/image/").split("?")[0];
    }
    const bannerImageFormula = bannerImageUrl
      ? `=IMAGE("${bannerImageUrl}","",3,300,900)`
      : NA;

    return [{
      DATE: date,
      PageURL: url,
      "HomePage USP 1": usp1,
      "HomePage USP 2": usp2,
      "HomePage USP 3": usp3,
      "Side NAV": sideNav,
      "HP Banner Button 1": hpBtn1,
      "HP Banner Button 2": hpBtn2,
      "HP Banner Button 3": hpBtn3,
      "HP Banner Button 4": hpBtn4,
      "HP Banner Image": bannerImageFormula,
    }];
  }, url);

  await browser.close();
  return { productData };
});