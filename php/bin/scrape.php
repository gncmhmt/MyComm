#!/usr/bin/env php
<?php

declare(strict_types=1);

require __DIR__ . '/../vendor/autoload.php';

use MyComm\Scraper\GstarScraper;

if ($argc < 2) {
    fwrite(STDERR, "Usage: php bin/scrape.php <url>\n");
    exit(1);
}

$url = $argv[1];

$scraper = new GstarScraper();

try {
    $result = $scraper->scrape($url);
} catch (\Throwable $e) {
    fwrite(STDERR, 'Scrape failed: ' . $e->getMessage() . PHP_EOL);
    exit(1);
}

echo json_encode($result, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) . PHP_EOL;
