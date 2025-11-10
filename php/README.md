# PHP Scraper Port

This directory contains a PHP implementation of the scraping logic originally
written for the Nuxt/Node environment. It relies on
[`nesk/puphpeteer`](https://github.com/rialto-php/puphpeteer), a PHP bridge for
Puppeteer, so it can drive the same Chromium automation flow from PHP.

## Installation

1. Ensure PHP 8.1+ and Composer are installed.
2. From this directory, install dependencies:

   ```bash
   composer install
   ```

3. (Optional) If Chromium/Chrome is installed in a non-standard location, set
   the `PUPPETEER_EXECUTABLE_PATH` environment variable before running the
   scraper.

## Usage

Run the CLI helper with the URL you want to scrape:

```bash
php bin/scrape.php "https://example.com"
```

The script outputs a JSON payload matching the structure returned by the
existing Node endpoint, including the banner click-through URL and cache
busting logic.

## Notes

- Chromium cache is fully disabled to avoid stale data, matching the Node
  implementation.
- A small delay (1.2 seconds) is preserved to allow lazy-loaded content to
  hydrate before data collection.
- Banner click handling mirrors the original logic but is wrapped in defensive
  `try/catch` blocks so transient DOM issues do not abort the scrape.
