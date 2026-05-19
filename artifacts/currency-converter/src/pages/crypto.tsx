import { useState, useCallback } from "react";
import {
  useGetCryptoRates,
  useGetFiatRates,
  useConvertCrypto,
  getGetCryptoRatesQueryKey,
  getGetFiatRatesQueryKey,
  getConvertCryptoQueryKey,
} from "@workspace/api-client-react";
import { ArrowDownUp, RefreshCcw, AlertCircle, TrendingUp, TrendingDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { cn } from "@/lib/utils";
import { formatAmount, formatRate, formatPrice } from "@/lib/format";
import { PriceChart } from "@/components/price-chart";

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

type InputSide = "from" | "to";

export default function Crypto() {
  const { data: cryptoRates, isLoading: isLoadingCrypto, isError: isErrorCrypto, refetch: refetchCrypto } = useGetCryptoRates({
    query: { refetchInterval: 120_000, queryKey: getGetCryptoRatesQueryKey() }
  });

  const { data: fiatRates, isLoading: isLoadingFiat, isError: isErrorFiat, refetch: refetchFiat } = useGetFiatRates({
    query: { refetchInterval: 120_000, queryKey: getGetFiatRatesQueryKey() }
  });

  const [fromCurrency, setFromCurrency] = useState("BTC");
  const [toCurrency, setToCurrency] = useState("IDR");
  const [amount, setAmount] = useState<string>("1");
  const [toAmount, setToAmount] = useState<string>("");
  const [activeInputSide, setActiveInputSide] = useState<InputSide>("from");

  const numFromAmount = parseFloat(amount) || 0;
  const numToAmount = parseFloat(toAmount) || 0;

  // Forward conversion: from → to
  const forwardParams = { from: fromCurrency, to: toCurrency, amount: numFromAmount };
  const { data: forwardConversion, isFetching: isConvertingForward } = useConvertCrypto(
    forwardParams,
    { query: { enabled: activeInputSide === "from" && !!fromCurrency && !!toCurrency && numFromAmount > 0, queryKey: getConvertCryptoQueryKey(forwardParams) } }
  );

  // Reverse conversion: to → from (for bidirectional input)
  const reverseParams = { from: toCurrency, to: fromCurrency, amount: numToAmount };
  const { data: reverseConversion, isFetching: isConvertingReverse } = useConvertCrypto(
    reverseParams,
    { query: { enabled: activeInputSide === "to" && !!fromCurrency && !!toCurrency && numToAmount > 0, queryKey: getConvertCryptoQueryKey(reverseParams) } }
  );

  const handleSwap = useCallback(() => {
    setFromCurrency(toCurrency);
    setToCurrency(fromCurrency);
    setAmount(toAmount || "1");
    setToAmount(amount);
    setActiveInputSide("from");
  }, [fromCurrency, toCurrency, amount, toAmount]);

  const isError = isErrorCrypto || isErrorFiat;
  const isLoading = isLoadingCrypto || isLoadingFiat;
  const isConverting = isConvertingForward || isConvertingReverse;

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center flex-1 w-full max-w-md mx-auto py-12">
        <Alert variant="destructive" className="mb-6">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>Failed to load rates. Please try again.</AlertDescription>
        </Alert>
        <Button onClick={() => { refetchCrypto(); refetchFiat(); }} className="gap-2">
          <RefreshCcw className="w-4 h-4" /> Retry Connection
        </Button>
      </div>
    );
  }

  const cryptos = cryptoRates?.coins || [];
  const fiats = fiatRates?.currencies || [];

  // IDR first in fiat list, then rest alphabetically
  const sortedFiats = [...fiats].sort((a, b) => {
    if (a.code === "IDR") return -1;
    if (b.code === "IDR") return 1;
    return a.code.localeCompare(b.code);
  });

  const allCryptoOptions = cryptos.map(c => ({ code: c.symbol, name: c.name, type: "crypto" as const }));
  const allFiatOptions = sortedFiats.map(c => ({ code: c.code, name: c.name, type: "fiat" as const, flag: c.flag }));

  const getCurrencyDisplay = (code: string) => {
    const crypto = cryptos.find(c => c.symbol === code);
    if (crypto) return { code: crypto.symbol, name: crypto.name, type: "crypto" as const };
    const fiat = fiats.find(c => c.code === code);
    if (fiat) return { code: fiat.code, name: fiat.name, type: "fiat" as const, flag: fiat.flag };
    return { code, name: code, type: "unknown" as const };
  };

  const fromInfo = getCurrencyDisplay(fromCurrency);
  const toInfo = getCurrencyDisplay(toCurrency);

  // Determine what to show in the result fields
  const displayedToResult = activeInputSide === "from"
    ? (forwardConversion ? formatAmount(forwardConversion.result) : "")
    : toAmount;

  const displayedFromResult = activeInputSide === "to"
    ? (reverseConversion ? formatAmount(reverseConversion.result) : "")
    : amount;

  const activeConversion = activeInputSide === "from" ? forwardConversion : reverseConversion;
  const resultLong = displayedToResult.length > 10;

  const chartCoinId = CRYPTO_IDS[fromCurrency] ?? CRYPTO_IDS[toCurrency];
  const chartCoin = cryptos.find(c => CRYPTO_IDS[c.symbol] === chartCoinId);

  const CurrencySelect = ({
    value,
    onChange,
    testPrefix,
  }: {
    value: string;
    onChange: (v: string) => void;
    testPrefix: string;
  }) => (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger
        className="w-[140px] bg-transparent border-0 shadow-none text-base font-bold p-0 focus:ring-0 h-auto shrink-0"
        data-testid={`select-${testPrefix}`}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="max-h-72">
        <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider sticky top-0 bg-popover">
          Fiat (incl. IDR)
        </div>
        {allFiatOptions.map(item => (
          <SelectItem key={item.code} value={item.code} data-testid={`${testPrefix}-${item.code}`}>
            <div className="flex items-center gap-2">
              <span className="text-base">{item.flag}</span>
              <span className="font-semibold">{item.code}</span>
              <span className="text-muted-foreground text-xs hidden sm:inline">{item.name}</span>
            </div>
          </SelectItem>
        ))}
        <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider border-t border-border/50 mt-1 sticky bg-popover">
          Crypto
        </div>
        {allCryptoOptions.map(item => (
          <SelectItem key={`${testPrefix}-${item.code}`} value={item.code} data-testid={`${testPrefix}-${item.code}`}>
            <span className="font-semibold">{item.code}</span>
            <span className="text-muted-foreground ml-1.5 text-xs hidden sm:inline">{item.name}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  return (
    <div className="flex flex-col gap-10">
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-foreground">
          Crypto Exchange
        </h1>
        <p className="text-lg text-muted-foreground">
          Live cryptocurrency pricing. Convert between crypto and any fiat including IDR.
        </p>
      </div>

      <div className="w-full max-w-3xl mx-auto">
        <Card className="border-border/50 shadow-xl bg-card/80 backdrop-blur-xl">
          <CardContent className="p-6 md:p-8">
            <div className="flex flex-col md:flex-row items-stretch gap-4 relative">
              {/* FROM */}
              <div className={cn(
                "flex-1 w-full rounded-xl p-4 border transition-colors",
                activeInputSide === "from"
                  ? "bg-background border-primary/40 shadow-sm"
                  : "bg-muted/50 border-border/50"
              )}>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">
                  Amount
                </label>
                <div className="flex items-center gap-3">
                  <CurrencySelect value={fromCurrency} onChange={(v) => { setFromCurrency(v); setActiveInputSide("from"); }} testPrefix="from" />
                  <Input
                    type="number"
                    value={activeInputSide === "to" && reverseConversion ? formatAmount(reverseConversion.result) : amount}
                    onChange={(e) => { setAmount(e.target.value); setActiveInputSide("from"); }}
                    onFocus={() => setActiveInputSide("from")}
                    className="flex-1 min-w-0 bg-transparent border-0 shadow-none text-2xl md:text-3xl font-mono text-right font-bold p-0 focus-visible:ring-0 text-foreground"
                    placeholder="0"
                    data-testid="input-from-amount"
                  />
                </div>
                <div className="mt-2 text-sm text-muted-foreground h-5">{fromInfo.name}</div>
              </div>

              {/* SWAP */}
              <div className="flex items-center justify-center shrink-0">
                <Button
                  variant="outline"
                  size="icon"
                  className="rounded-full w-11 h-11 border-border/60 shadow-sm bg-background hover:bg-primary hover:text-primary-foreground hover:border-primary hover:scale-105 transition-all"
                  onClick={handleSwap}
                  data-testid="button-crypto-swap"
                >
                  <ArrowDownUp className="w-4 h-4" />
                </Button>
              </div>

              {/* TO */}
              <div
                className={cn(
                  "flex-1 w-full rounded-xl p-4 border transition-colors cursor-text",
                  activeInputSide === "to"
                    ? "bg-background border-primary/40 shadow-sm"
                    : "bg-muted/50 border-border/50"
                )}
                onClick={() => setActiveInputSide("to")}
              >
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">
                  Converted
                </label>
                <div className="flex items-center gap-3">
                  <CurrencySelect value={toCurrency} onChange={(v) => { setToCurrency(v); setActiveInputSide("from"); }} testPrefix="to" />
                  {activeInputSide === "to" ? (
                    <Input
                      type="number"
                      value={toAmount}
                      onChange={(e) => { setToAmount(e.target.value); }}
                      autoFocus
                      className="flex-1 min-w-0 bg-transparent border-0 shadow-none text-2xl md:text-3xl font-mono text-right font-bold p-0 focus-visible:ring-0 text-foreground"
                      placeholder="0"
                      data-testid="input-to-amount"
                    />
                  ) : (
                    <div
                      className="flex-1 min-w-0 text-right font-mono font-bold text-primary text-2xl md:text-3xl truncate"
                      data-testid="display-to-amount"
                    >
                      {forwardConversion ? formatAmount(forwardConversion.result) : (
                        <span className="text-muted-foreground/40 text-2xl">0</span>
                      )}
                    </div>
                  )}
                </div>
                <div className="mt-2 text-sm text-muted-foreground h-5 flex justify-between gap-2">
                  <span className="shrink-0">{toInfo.name}</span>
                  {activeConversion && (
                    <span className="font-mono text-xs opacity-70 text-right truncate">
                      1 {fromCurrency} = {formatRate(activeConversion.rate)} {toCurrency}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {isConverting && (
              <div className="mt-3 flex justify-center">
                <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              </div>
            )}

            <div className="mt-6 flex items-center justify-between text-xs text-muted-foreground border-t border-border/50 pt-4">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Live crypto rates · updated every 2 min
              </div>
              <div>
                {cryptoRates?.timestamp ? `Updated ${new Date(cryptoRates.timestamp).toLocaleTimeString()}` : "Updating..."}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Price Chart */}
      {chartCoinId && (
        <div className="w-full max-w-3xl mx-auto">
          <Card className="border-border/50 bg-card/80">
            <CardContent className="p-6">
              <PriceChart coinId={chartCoinId} coinName={chartCoin?.name ?? chartCoinId} />
            </CardContent>
          </Card>
        </div>
      )}

      {/* Market Overview */}
      <div className="w-full">
        <h2 className="text-xl font-bold mb-4">Market Overview</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {isLoadingCrypto ? (
            Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-20 w-full rounded-xl" />
            ))
          ) : (
            cryptos.map(crypto => (
              <Card
                key={crypto.id}
                className={cn(
                  "hover:border-primary/50 hover:shadow-md transition-all cursor-pointer",
                  fromCurrency === crypto.symbol && "border-primary/60 bg-primary/5"
                )}
                onClick={() => { setFromCurrency(crypto.symbol); setActiveInputSide("from"); }}
                data-testid={`card-crypto-${crypto.symbol}`}
              >
                <CardContent className="p-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <img src={crypto.image} alt={crypto.name} className="w-7 h-7 rounded-full" />
                    <div>
                      <div className="font-bold text-sm">{crypto.symbol}</div>
                      <div className="text-xs text-muted-foreground hidden sm:block">{crypto.name}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono font-medium text-xs">{formatPrice(crypto.priceUsd)}</div>
                    <div className={cn(
                      "flex items-center gap-0.5 text-xs font-semibold justify-end mt-0.5",
                      crypto.change24h >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-500"
                    )}>
                      {crypto.change24h >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                      {Math.abs(crypto.change24h).toFixed(2)}%
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
