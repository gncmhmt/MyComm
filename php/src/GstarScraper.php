<?php

declare(strict_types=1);

namespace MyComm\Scraper;

use Nesk\Puphpeteer\Puppeteer;
use Nesk\Rialto\Data\JsFunction;
use Nesk\Rialto\Exceptions\Node\NodeException;
use Nesk\Rialto\Exceptions\Node\ProtocolException;
use Nesk\Rialto\Exceptions\Node\UnhandledPromiseRejectionException;
use Throwable;

class GstarScraper
{
    /** @var string[] */
    private array $userAgents = [
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36',
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36',
    ];

    public function scrape(string $url): array
    {
        $puppeteer = new Puppeteer();
        $browser = $puppeteer->launch($this->buildLaunchOptions());

        try {
            $page = $browser->newPage();

            $page->evaluateOnNewDocument(JsFunction::createWithBody('delete Object.getPrototypeOf(navigator).webdriver;'));
            $page->setUserAgent($this->getUserAgent());
            $page->setCacheEnabled(false);

            $client = $page->target()->createCDPSession();
            $client->send('Network.clearBrowserCache');
            $client->send('Network.clearBrowserCookies');
            $client->send('Network.setCacheDisabled', ['cacheDisabled' => true]);
            $client->send('ServiceWorker.disable');

            $cacheBustedUrl = $this->applyCacheBuster($url);

            $page->goto($cacheBustedUrl, [
                'timeout' => 0,
                'waitUntil' => 'domcontentloaded',
            ]);

            usleep(1200 * 1000);

            $productData = $page->evaluate($this->createEvaluationFunction(), $cacheBustedUrl);

            $hpBannerClickUrl = '#N/A';
            try {
                $originalUrl = $page->url();

                $clickable = $page->querySelector('.contentBlock.contentBlock--clickable.js-contentBlock')
                    ?? $page->querySelector('[role="banner"][aria-label="homepage banner"] .contentBlock--clickable')
                    ?? $page->querySelector('[aria-label="homepage banner"] .contentBlock--clickable');

                if ($clickable !== null) {
                    $overlay = $clickable->querySelector('div[style*="position: absolute"][style*="inset"]');
                    $target = $overlay ?? $clickable;

                    $target->click(['delay' => 20]);

                    $changed = false;
                    try {
                        $page->waitForNavigation([
                            'waitUntil' => 'domcontentloaded',
                            'timeout' => 6000,
                        ]);
                        $changed = true;
                    } catch (ProtocolException | UnhandledPromiseRejectionException | NodeException $e) {
                        try {
                            $page->waitForFunction(
                                JsFunction::createWithParameters(['prev'], 'return location.href !== prev;'),
                                ['timeout' => 6000],
                                $originalUrl
                            );
                            $changed = true;
                        } catch (Throwable $inner) {
                            $changed = false;
                        }
                    }

                    if ($changed) {
                        $hpBannerClickUrl = $page->url();
                    }
                }
            } catch (Throwable $bannerError) {
                // Ignore banner click errors to keep the scrape resilient.
            }

            if (!empty($productData[0])) {
                $productData[0]['HP Banner Click URL'] = $hpBannerClickUrl;
            }

            return ['productData' => $productData];
        } finally {
            $browser->close();
        }
    }

    private function buildLaunchOptions(): array
    {
        $launchOptions = [
            'headless' => 'new',
            'args' => [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-features=site-per-process',
                '--disable-cache',
                '--disable-application-cache',
                '--disk-cache-size=0',
                '--aggressive-cache-discard',
                '--disable-background-networking',
                '--disable-default-apps',
                '--disable-extensions',
                '--disable-sync',
                '--disable-translate',
            ],
        ];

        $executablePath = getenv('PUPPETEER_EXECUTABLE_PATH');
        if (!empty($executablePath)) {
            $launchOptions['executablePath'] = $executablePath;
        } elseif (PHP_OS_FAMILY === 'Darwin') {
            $macChromePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
            if (file_exists($macChromePath)) {
                $launchOptions['executablePath'] = $macChromePath;
            }
        }

        return $launchOptions;
    }

    private function getUserAgent(): string
    {
        return $this->userAgents[array_rand($this->userAgents)];
    }

    private function applyCacheBuster(string $url): string
    {
        $separator = strpos($url, '?') === false ? '?' : '&';
        return $url . $separator . '_nocache=' . (string) (int) (microtime(true) * 1000);
    }

    private function createEvaluationFunction(): JsFunction
    {
        return JsFunction::createWithParameters(['url'], <<<'JS'
    const NA = '#N/A';

    let yourDate = new Date();
    const offset = yourDate.getTimezoneOffset();
    yourDate = new Date(yourDate.getTime() - offset * 60 * 1000);
    const date = yourDate
      .toISOString()
      .split('T')[0]
      .split('-')
      .reverse()
      .join('.');

    const uspLis = document.querySelectorAll('[data-testid="usp-list"] li');
    const getUSP = (li) => {
      if (!li) return NA;
      const t =
        li.querySelector('[data-qubit-id="usp-title"]')?.textContent?.trim() ||
        '';
      const d =
        li
          .querySelector('[data-qubit-id="usp-description"]')
          ?.textContent?.trim() || '';
      const combined = `${t} ${d}`.trim();
      return combined || NA;
    };
    const usp1 = getUSP(uspLis[0]);
    const usp2 = getUSP(uspLis[1]);
    const usp3 = getUSP(uspLis[2]);

    const sideNav = document.querySelector('nav#sideNav');
    let sideNavLabels = [];
    if (sideNav) {
      const allButtons = sideNav.querySelectorAll('.sideNav__branch > button');
      const topButtons = Array.from(allButtons).filter((btn) => {
        const branch = btn.closest('.sideNav__branch');
        return branch && !branch.parentElement?.closest('.sideNav__branch');
      });
      const labelFromBtn = (btn) => {
        const labelDiv =
          btn.querySelector('div[class*="kimUpx"]') ||
          btn.querySelector('div');
        const raw =
          (labelDiv?.textContent ?? btn.textContent ?? '')
            .replace(/\s*\+\s*$/, '')
            .replace(/\s+/g, ' ')
            .trim() || '';
        return raw;
      };
      sideNavLabels = topButtons.map(labelFromBtn).filter(Boolean);
    }

    const banner =
      document.querySelector('.contentBlock--hero') ||
      document.querySelector('[aria-label="homepage banner"]') ||
      document.querySelector('[role="banner"]');

    const getBtnLabel = (anchor) => {
      if (!anchor) return NA;
      const labelDiv =
        anchor.querySelector('div[class*="StyledButtonLabel"]') ||
        anchor.querySelector('span[class*="StyledButtonLabel"]') ||
        anchor.querySelector('span');
      const raw =
        (labelDiv?.textContent ?? anchor.textContent ?? '')
          .replace(/\s+/g, ' ')
          .trim();
      return raw || NA;
    };

    const getBtnHref = (anchor) => {
      if (!anchor) return NA;
      return anchor.getAttribute('href') || NA;
    };

    let hpBtn1 = NA,
      hpBtn2 = NA,
      hpBtn3 = NA,
      hpBtn4 = NA;
    let hpBtnLink1 = NA,
      hpBtnLink2 = NA,
      hpBtnLink3 = NA,
      hpBtnLink4 = NA;

    if (banner) {
      const anchors = banner.querySelectorAll('a');
      const a0 = anchors[0],
        a1 = anchors[1],
        a2 = anchors[2],
        a3 = anchors[3];

      hpBtn1 = getBtnLabel(a0);
      hpBtn2 = getBtnLabel(a1);
      hpBtn3 = getBtnLabel(a2);
      hpBtn4 = getBtnLabel(a3);

      hpBtnLink1 = getBtnHref(a0);
      hpBtnLink2 = getBtnHref(a1);
      hpBtnLink3 = getBtnHref(a2);
      hpBtnLink4 = getBtnHref(a3);
    }

    const getBannerImageUrl = () => {
      if (!banner) return '';
      const img = banner.querySelector('.contentBlock-picture img');
      if (img?.getAttribute('src')) return img.getAttribute('src');
      const srcDesktop = banner
        .querySelector(
          '.contentBlock-picture source[media="(min-width: 1024px)"]'
        )
        ?.getAttribute('srcset');
      if (srcDesktop) {
        return srcDesktop.split(',')[0].trim().split(' ')[0];
      }
      return '';
    };

    let bannerImageUrl = getBannerImageUrl();
    if (bannerImageUrl) {
      bannerImageUrl = bannerImageUrl.replace('/i/', '/is/image/').split('?')[0];
    }
    const bannerImageFormula = bannerImageUrl
      ? `=IMAGE("${bannerImageUrl}","",3,300,900)`
      : NA;

    return [
      {
        DATE: date,
        PageURL: url,
        'HomePage USP 1': usp1,
        'HomePage USP 2': usp2,
        'HomePage USP 3': usp3,
        'Side NAV 1': sideNavLabels[0],
        'Side NAV 2': sideNavLabels[1],
        'Side NAV 3': sideNavLabels[2],
        'Side NAV 4': sideNavLabels[3],
        'Side NAV 5': sideNavLabels[4],
        'Side NAV 6': sideNavLabels[5],
        'Side NAV 7': sideNavLabels[6],
        'HP Banner Button 1': hpBtn1,
        'HP Banner Button 2': hpBtn2,
        'HP Banner Button 3': hpBtn3,
        'HP Banner Button 4': hpBtn4,
        'HP Banner Button Link 1': hpBtnLink1,
        'HP Banner Button Link 2': hpBtnLink2,
        'HP Banner Button Link 3': hpBtnLink3,
        'HP Banner Button Link 4': hpBtnLink4,
        'HP Banner Image': bannerImageFormula,
      },
    ];
    JS);
    }
}
