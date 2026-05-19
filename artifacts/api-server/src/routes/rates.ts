import { Router, type IRouter, type Request, type Response } from "express";
import {
  GetFiatRatesResponse,
  GetCryptoRatesResponse,
  ConvertFiatResponse,
  ConvertCryptoResponse,
  GetAllRatesResponse,
  ConvertFiatQueryParams,
  ConvertCryptoQueryParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

const SUPPORTED_FIATS = ["IDR", "GBP", "JPY", "CNY", "KRW", "EUR", "SGD", "MYR", "INR", "ZAR"];

const FIAT_META: Record<string, { name: string; country: string; flag: string; symbol: string }> = {
  USD: { name: "US Dollar", country: "United States", flag: "🇺🇸", symbol: "$" },
  IDR: { name: "Indonesian Rupiah", country: "Indonesia", flag: "🇮🇩", symbol: "Rp" },
  GBP: { name: "British Pound", country: "United Kingdom", flag: "🇬🇧", symbol: "£" },
  JPY: { name: "Japanese Yen", country: "Japan", flag: "🇯🇵", symbol: "¥" },
  CNY: { name: "Chinese Yuan", country: "China", flag: "🇨🇳", symbol: "¥" },
  KRW: { name: "South Korean Won", country: "South Korea", flag: "🇰🇷", symbol: "₩" },
  EUR: { name: "Euro", country: "Italy / France", flag: "🇪🇺", symbol: "€" },
  SGD: { name: "Singapore Dollar", country: "Singapore", flag: "🇸🇬", symbol: "S$" },
  MYR: { name: "Malaysian Ringgit", country: "Malaysia", flag: "🇲🇾", symbol: "RM" },
  INR: { name: "Indian Rupee", country: "India", flag: "🇮🇳", symbol: "₹" },
  ZAR: { name: "South African Rand", country: "South Africa", flag: "🇿🇦", symbol: "R" },
};

const CRYPTO_IDS: Record<string, string> = {
  BTC: "bitcoin",
  ETH: "ethereum",
  BNB: "binancecoin",
  XRP: "ripple",
  SOL: "solana",
  ADA: "cardano",
  DOGE: "dogecoin",
  USDT: "tether",
};

const CRYPTO_IMAGES: Record<string, string> = {
  BTC: "https://assets.coingecko.com/coins/images/1/large/bitcoin.png",
  ETH: "https://assets.coingecko.com/coins/images/279/large/ethereum.png",
  BNB: "https://assets.coingecko.com/coins/images/825/large/bnb-icon2_2x.png",
  XRP: "https://assets.coingecko.com/coins/images/44/large/xrp-symbol-white-128.png",
  SOL: "https://assets.coingecko.com/coins/images/4128/large/solana.png",
  ADA: "https://assets.coingecko.com/coins/images/975/large/cardano.png",
  DOGE: "https://assets.coingecko.com/coins/images/5/large/dogecoin.png",
  USDT: "https://assets.coingecko.com/coins/images/325/large/Tether.png",
};

const CRYPTO_NAMES: Record<string, string> = {
  BTC: "Bitcoin",
  ETH: "Ethereum",
  BNB: "BNB",
  XRP: "XRP",
  SOL: "Solana",
  ADA: "Cardano",
  DOGE: "Dogecoin",
  USDT: "Tether",
};

type FiatCache = { rates: Record<string, number>; timestamp: string } | null;
type CryptoCache = {
  coins: { symbol: string; priceUsd: number; change24h: number; marketCap: number | null }[];
  timestamp: string;
} | null;

let fiatCache: FiatCache = null;
let cryptoCache: CryptoCache = null;
let fiatCacheTime = 0;
let cryptoCacheTime = 0;

// Longer TTL so we don't hammer the free-tier APIs
const FIAT_CACHE_TTL = 120_000;  // 2 minutes
const CRYPTO_CACHE_TTL = 120_000; // 2 minutes

// Rate-limit backoff: if CoinGecko returns 429, don't retry until this time
let cryptoRateLimitedUntil = 0;

async function fetchFiatRates(): Promise<{ rates: Record<string, number>; timestamp: string }> {
  const now = Date.now();
  if (fiatCache && now - fiatCacheTime < FIAT_CACHE_TTL) {
    return fiatCache;
  }
  const symbols = SUPPORTED_FIATS.join(",");
  const res = await fetch(`https://api.frankfurter.app/latest?from=USD&to=${symbols}`, {
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    // Serve stale cache on error rather than crashing
    if (fiatCache) return fiatCache;
    throw new Error(`Frankfurter API error: ${res.status}`);
  }
  const data = (await res.json()) as { rates: Record<string, number>; date: string };
  fiatCache = { rates: { USD: 1, ...data.rates }, timestamp: new Date().toISOString() };
  fiatCacheTime = now;
  return fiatCache;
}

async function fetchCryptoRates() {
  const now = Date.now();

  // Serve fresh cache if available
  if (cryptoCache && now - cryptoCacheTime < CRYPTO_CACHE_TTL) {
    return cryptoCache;
  }

  // If rate-limited, serve stale cache rather than hitting the API again
  if (now < cryptoRateLimitedUntil) {
    if (cryptoCache) return cryptoCache;
    throw new Error("CoinGecko rate limited — no cached data available yet");
  }

  const ids = Object.values(CRYPTO_IDS).join(",");
  const res = await fetch(
    `https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=usd&include_market_cap=true&include_24hr_change=true`,
    { signal: AbortSignal.timeout(10000) },
  );

  if (res.status === 429) {
    // Back off for 2 minutes
    cryptoRateLimitedUntil = now + 120_000;
    if (cryptoCache) return cryptoCache; // Serve stale
    throw new Error("CoinGecko rate limited — no cached data available yet");
  }

  if (!res.ok) {
    if (cryptoCache) return cryptoCache;
    throw new Error(`CoinGecko API error: ${res.status}`);
  }

  const data = (await res.json()) as Record<
    string,
    { usd: number; usd_market_cap?: number; usd_24h_change?: number }
  >;

  const coins = Object.entries(CRYPTO_IDS).map(([symbol, id]) => {
    const info = data[id];
    return {
      symbol,
      priceUsd: info?.usd ?? 0,
      change24h: info?.usd_24h_change ?? 0,
      marketCap: info?.usd_market_cap ?? null,
    };
  });

  cryptoCache = { coins, timestamp: new Date().toISOString() };
  cryptoCacheTime = now;
  cryptoRateLimitedUntil = 0;
  return cryptoCache;
}

router.get("/rates/fiat", async (req: Request, res: Response) => {
  try {
    const { rates, timestamp } = await fetchFiatRates();
    const currencies = Object.entries(FIAT_META).map(([code, meta]) => ({
      code,
      name: meta.name,
      country: meta.country,
      flag: meta.flag,
      rate: rates[code] ?? 1,
      symbol: meta.symbol,
    }));
    const result = GetFiatRatesResponse.parse({ base: "USD", timestamp, currencies });
    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Failed to fetch fiat rates");
    res.status(500).json({ error: "Failed to fetch fiat rates" });
  }
});

router.get("/rates/crypto", async (req: Request, res: Response) => {
  try {
    const { coins, timestamp } = await fetchCryptoRates();
    const result = GetCryptoRatesResponse.parse({
      timestamp,
      coins: coins.map((c) => ({
        id: CRYPTO_IDS[c.symbol] ?? c.symbol.toLowerCase(),
        symbol: c.symbol,
        name: CRYPTO_NAMES[c.symbol] ?? c.symbol,
        priceUsd: c.priceUsd,
        change24h: c.change24h,
        marketCap: c.marketCap,
        image: CRYPTO_IMAGES[c.symbol] ?? "",
      })),
    });
    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Failed to fetch crypto rates");
    res.status(500).json({ error: "Failed to fetch crypto rates" });
  }
});

router.get("/convert/fiat", async (req: Request, res: Response) => {
  const parsed = ConvertFiatQueryParams.safeParse({
    from: req.query["from"],
    to: req.query["to"],
    amount: req.query["amount"] !== undefined ? Number(req.query["amount"]) : undefined,
  });
  if (!parsed.success) {
    res.status(400).json({ error: "Missing or invalid parameters: from, to, amount required" });
    return;
  }
  const { from, to, amount } = parsed.data;
  try {
    const { rates, timestamp } = await fetchFiatRates();
    const fromRate = rates[from.toUpperCase() as keyof typeof rates];
    const toRate = rates[to.toUpperCase() as keyof typeof rates];
    if (fromRate === undefined || toRate === undefined) {
      res.status(400).json({ error: `Unsupported currency: ${from} or ${to}` });
      return;
    }
    const inUsd = amount / fromRate;
    const result = inUsd * toRate;
    const rate = toRate / fromRate;
    const data = ConvertFiatResponse.parse({
      from: from.toUpperCase(),
      to: to.toUpperCase(),
      amount,
      result,
      rate,
      timestamp,
    });
    res.json(data);
  } catch (err) {
    req.log.error({ err }, "Failed to convert fiat");
    res.status(500).json({ error: "Failed to convert fiat currency" });
  }
});

router.get("/convert/crypto", async (req: Request, res: Response) => {
  const parsed = ConvertCryptoQueryParams.safeParse({
    from: req.query["from"],
    to: req.query["to"],
    amount: req.query["amount"] !== undefined ? Number(req.query["amount"]) : undefined,
  });
  if (!parsed.success) {
    res.status(400).json({ error: "Missing or invalid parameters: from, to, amount required" });
    return;
  }
  const { from, to, amount } = parsed.data;
  try {
    const [{ coins, timestamp }, fiatData] = await Promise.all([
      fetchCryptoRates(),
      fetchFiatRates(),
    ]);

    const fromUpper = from.toUpperCase();
    const toUpper = to.toUpperCase();

    const allPricesUsd: Record<string, number> = { USD: 1 };
    for (const c of coins) {
      allPricesUsd[c.symbol] = c.priceUsd;
    }
    for (const [code, rate] of Object.entries(fiatData.rates)) {
      allPricesUsd[code] = 1 / rate;
    }

    const fromPriceUsd = allPricesUsd[fromUpper];
    const toPriceUsd = allPricesUsd[toUpper];

    if (fromPriceUsd === undefined || toPriceUsd === undefined) {
      res.status(400).json({ error: `Unsupported currency: ${from} or ${to}` });
      return;
    }

    const amountInUsd = amount * fromPriceUsd;
    const result = amountInUsd / toPriceUsd;
    const rate = fromPriceUsd / toPriceUsd;

    const data = ConvertCryptoResponse.parse({
      from: fromUpper,
      to: toUpper,
      amount,
      result,
      rate,
      timestamp,
    });
    res.json(data);
  } catch (err) {
    req.log.error({ err }, "Failed to convert crypto");
    res.status(500).json({ error: "Failed to convert cryptocurrency" });
  }
});

router.get("/rates/all", async (req: Request, res: Response) => {
  try {
    const [fiatData, cryptoData] = await Promise.all([fetchFiatRates(), fetchCryptoRates()]);

    const currencies = Object.entries(FIAT_META).map(([code, meta]) => ({
      code,
      name: meta.name,
      country: meta.country,
      flag: meta.flag,
      rate: fiatData.rates[code] ?? 1,
      symbol: meta.symbol,
    }));

    const result = GetAllRatesResponse.parse({
      fiat: { base: "USD", timestamp: fiatData.timestamp, currencies },
      crypto: {
        timestamp: cryptoData.timestamp,
        coins: cryptoData.coins.map((c) => ({
          id: CRYPTO_IDS[c.symbol] ?? c.symbol.toLowerCase(),
          symbol: c.symbol,
          name: CRYPTO_NAMES[c.symbol] ?? c.symbol,
          priceUsd: c.priceUsd,
          change24h: c.change24h,
          marketCap: c.marketCap,
          image: CRYPTO_IMAGES[c.symbol] ?? "",
        })),
      },
    });
    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Failed to fetch all rates");
    res.status(500).json({ error: "Failed to fetch rates" });
  }
});

const VALID_DAYS = new Set(["1", "5", "30", "365", "1825", "max"]);
const chartCache = new Map<string, { data: { timestamp: number; price: number }[]; time: number }>();
const CHART_CACHE_TTL = 300_000; // 5 minutes
let chartRateLimitedUntil = 0;

router.get("/rates/chart", async (req: Request, res: Response) => {
  const coinId = req.query["coinId"] as string;
  const days = req.query["days"] as string;

  if (!coinId || !days) {
    res.status(400).json({ error: "coinId and days are required" });
    return;
  }
  if (!VALID_DAYS.has(days)) {
    res.status(400).json({ error: `days must be one of: ${[...VALID_DAYS].join(", ")}` });
    return;
  }

  const cacheKey = `${coinId}:${days}`;
  const now = Date.now();
  const cached = chartCache.get(cacheKey);

  if (cached && now - cached.time < CHART_CACHE_TTL) {
    res.json({ coinId, days, points: cached.data });
    return;
  }

  if (now < chartRateLimitedUntil) {
    if (cached) {
      res.json({ coinId, days, points: cached.data });
    } else {
      res.status(503).json({ error: "Rate limited — chart data temporarily unavailable" });
    }
    return;
  }

  try {
    const url = `https://api.coingecko.com/api/v3/coins/${encodeURIComponent(coinId)}/market_chart?vs_currency=usd&days=${days}`;
    const fetchRes = await fetch(url, { signal: AbortSignal.timeout(10000) });

    if (fetchRes.status === 429) {
      chartRateLimitedUntil = now + 120_000;
      if (cached) {
        res.json({ coinId, days, points: cached.data });
      } else {
        res.status(503).json({ error: "Rate limited — chart data temporarily unavailable" });
      }
      return;
    }

    if (!fetchRes.ok) throw new Error(`CoinGecko chart API error: ${fetchRes.status}`);
    const raw = (await fetchRes.json()) as { prices: [number, number][] };
    const points = (raw.prices || []).map(([ts, price]) => ({ timestamp: ts, price }));
    chartCache.set(cacheKey, { data: points, time: now });
    res.json({ coinId, days, points });
  } catch (err) {
    req.log.error({ err }, "Failed to fetch chart data");
    if (cached) {
      res.json({ coinId, days, points: cached.data });
    } else {
      res.status(500).json({ error: "Failed to fetch chart data" });
    }
  }
});

export default router;
