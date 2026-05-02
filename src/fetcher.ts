import type { FeedConfig } from './types.js';

const TIMEOUT_MS = 10_000;

async function fetchFeed(url: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

export interface FetchResult {
  config: FeedConfig;
  xml: string;
  error?: undefined;
}

export interface FetchError {
  config: FeedConfig;
  xml?: undefined;
  error: string;
}

export async function fetchAllFeeds(
  feeds: FeedConfig[]
): Promise<(FetchResult | FetchError)[]> {
  const results = await Promise.allSettled(
    feeds.map((config) => fetchFeed(config.url).then((xml) => ({ config, xml })))
  );

  return results.map((result, i) => {
    if (result.status === 'fulfilled') return result.value;
    return { config: feeds[i], error: String(result.reason) };
  });
}
