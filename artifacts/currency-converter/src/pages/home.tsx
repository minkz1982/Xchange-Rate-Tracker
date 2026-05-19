import { useState } from "react";
import { useGetFiatRates, useConvertFiat, getGetFiatRatesQueryKey, getConvertFiatQueryKey } from "@workspace/api-client-react";
import { ArrowDownUp, RefreshCcw, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { formatAmount, formatRate } from "@/lib/format";

export default function Home() {
  const { data: rates, isLoading, isError, refetch } = useGetFiatRates({
    query: { refetchInterval: 120_000, queryKey: getGetFiatRatesQueryKey() }
  });

  const [fromCurrency, setFromCurrency] = useState("USD");
  const [toCurrency, setToCurrency] = useState("IDR");
  const [amount, setAmount] = useState<string>("1000");

  const numAmount = parseFloat(amount) || 0;

  const convertParams = { from: fromCurrency, to: toCurrency, amount: numAmount };
  const { data: conversion, isFetching: isConverting } = useConvertFiat(
    convertParams,
    { query: { enabled: !!fromCurrency && !!toCurrency && numAmount > 0, queryKey: getConvertFiatQueryKey(convertParams) } }
  );

  const handleSwap = () => {
    setFromCurrency(toCurrency);
    setToCurrency(fromCurrency);
  };

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center flex-1 w-full max-w-md mx-auto py-12">
        <Alert variant="destructive" className="mb-6">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>Failed to load currency rates. Please try again.</AlertDescription>
        </Alert>
        <Button onClick={() => refetch()} className="gap-2">
          <RefreshCcw className="w-4 h-4" /> Retry Connection
        </Button>
      </div>
    );
  }

  const currencies = rates?.currencies || [];
  const fromInfo = currencies.find(c => c.code === fromCurrency);
  const toInfo = currencies.find(c => c.code === toCurrency);
  const resultStr = conversion ? formatAmount(conversion.result) : "0.00";
  const resultLong = resultStr.length > 10;

  return (
    <div className="flex flex-col gap-10">
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-foreground">
          Fiat Exchange
        </h1>
        <p className="text-lg text-muted-foreground">
          Real-time mid-market exchange rates. Updated every 30 seconds.
        </p>
      </div>

      <div className="w-full max-w-3xl mx-auto">
        <Card className="border-border/50 shadow-xl bg-card/80 backdrop-blur-xl">
          <CardContent className="p-6 md:p-8">
            <div className="flex flex-col md:flex-row items-stretch gap-4 relative">
              {/* FROM */}
              <div className="flex-1 w-full bg-muted/50 rounded-xl p-4 border border-border/50 transition-colors focus-within:border-primary/50 focus-within:bg-background">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">
                  Amount
                </label>
                <div className="flex items-center gap-3">
                  <Select value={fromCurrency} onValueChange={setFromCurrency}>
                    <SelectTrigger className="w-[120px] bg-transparent border-0 shadow-none text-lg font-bold p-0 focus:ring-0 h-auto shrink-0">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {currencies.map(c => (
                        <SelectItem key={c.code} value={c.code} data-testid={`from-${c.code}`}>
                          <div className="flex items-center gap-2">
                            <span className="text-xl">{c.flag}</span>
                            <span className="font-semibold">{c.code}</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="flex-1 min-w-0 bg-transparent border-0 shadow-none text-3xl md:text-4xl font-mono text-right font-bold p-0 focus-visible:ring-0 text-foreground"
                    placeholder="0"
                    data-testid="input-amount"
                  />
                </div>
                <div className="mt-2 text-sm text-muted-foreground h-5">{fromInfo?.name}</div>
              </div>

              {/* SWAP */}
              <div className="flex items-center justify-center shrink-0">
                <Button
                  variant="outline"
                  size="icon"
                  className="rounded-full w-11 h-11 border-border/60 shadow-sm bg-background hover:bg-primary hover:text-primary-foreground hover:border-primary hover:scale-105 transition-all"
                  onClick={handleSwap}
                  data-testid="button-swap"
                >
                  <ArrowDownUp className="w-4 h-4" />
                </Button>
              </div>

              {/* TO */}
              <div className="flex-1 w-full bg-muted/50 rounded-xl p-4 border border-border/50">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">
                  Converted
                </label>
                <div className="flex items-center gap-3">
                  <Select value={toCurrency} onValueChange={setToCurrency}>
                    <SelectTrigger className="w-[120px] bg-transparent border-0 shadow-none text-lg font-bold p-0 focus:ring-0 h-auto shrink-0">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {currencies.map(c => (
                        <SelectItem key={c.code} value={c.code} data-testid={`to-${c.code}`}>
                          <div className="flex items-center gap-2">
                            <span className="text-xl">{c.flag}</span>
                            <span className="font-semibold">{c.code}</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="flex-1 min-w-0 text-right">
                    {isLoading || isConverting ? (
                      <Skeleton className="h-10 w-full rounded" />
                    ) : (
                      <div
                        className={`font-mono font-bold text-foreground truncate ${resultLong ? "text-xl md:text-2xl" : "text-3xl md:text-4xl"}`}
                        data-testid="text-result"
                      >
                        {resultStr}
                      </div>
                    )}
                  </div>
                </div>
                <div className="mt-2 text-sm text-muted-foreground h-5 flex justify-between gap-2">
                  <span className="shrink-0">{toInfo?.name}</span>
                  {conversion && (
                    <span className="font-mono text-xs opacity-70 text-right truncate">
                      1 {fromCurrency} = {formatRate(conversion.rate)} {toCurrency}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between text-xs text-muted-foreground border-t border-border/50 pt-4">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Live mid-market rates
              </div>
              <div>
                {rates?.timestamp ? `Updated ${new Date(rates.timestamp).toLocaleTimeString()}` : "Updating..."}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Live Ticker */}
      {currencies.length > 0 && (
        <div className="w-full overflow-hidden border-y border-border/50 bg-card/60 py-3">
          <div className="flex gap-8 whitespace-nowrap animate-marquee">
            {[...currencies, ...currencies].map((c, i) => (
              <div key={`${c.code}-${i}`} className="flex items-center gap-2">
                <span className="text-lg">{c.flag}</span>
                <span className="font-mono font-semibold text-sm text-foreground">{c.code}/USD</span>
                <span className="font-mono text-sm text-primary font-medium">{c.rate.toFixed(4)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
