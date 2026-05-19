import { useState } from "react";
import { useGetAllRates, getGetAllRatesQueryKey } from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { Search, RefreshCcw, AlertCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export default function Rates() {
  const { data, isLoading, isError, refetch } = useGetAllRates({
    query: { refetchInterval: 120_000, queryKey: getGetAllRatesQueryKey() }
  });

  const [search, setSearch] = useState("");

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center flex-1 w-full max-w-md mx-auto py-12">
        <Alert variant="destructive" className="mb-6">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>
            Failed to load rates board. Please try again.
          </AlertDescription>
        </Alert>
        <Button onClick={() => refetch()} className="gap-2">
          <RefreshCcw className="w-4 h-4" /> Retry Connection
        </Button>
      </div>
    );
  }

  const query = search.toLowerCase();
  
  const fiatRates = data?.fiat.currencies.filter(c => 
    c.code.toLowerCase().includes(query) || 
    c.name.toLowerCase().includes(query) ||
    c.country.toLowerCase().includes(query)
  ) || [];

  const cryptoRates = data?.crypto.coins.filter(c => 
    c.symbol.toLowerCase().includes(query) || 
    c.name.toLowerCase().includes(query)
  ) || [];

  return (
    <div className="flex flex-col gap-8 pb-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            Rates Board
          </h1>
          <p className="text-muted-foreground">
            Comprehensive market view of fiat and crypto rates relative to USD.
          </p>
        </div>
        
        <div className="relative w-full md:w-[300px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input 
            placeholder="Search currency..." 
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9 bg-card border-border/50 shadow-sm"
          />
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-8">
        {/* FIAT TABLE */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">Fiat Currencies</h2>
            <span className="text-xs text-muted-foreground">Base: USD</span>
          </div>
          
          <Card className="border-border/50 shadow-sm overflow-hidden">
            <div className="w-full overflow-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-muted-foreground bg-muted/50 uppercase border-b border-border/50">
                  <tr>
                    <th className="px-6 py-3 font-medium">Currency</th>
                    <th className="px-6 py-3 font-medium text-right">Rate (per USD)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50 bg-card">
                  {isLoading ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <tr key={i}>
                        <td className="px-6 py-4"><Skeleton className="h-5 w-32" /></td>
                        <td className="px-6 py-4 flex justify-end"><Skeleton className="h-5 w-20" /></td>
                      </tr>
                    ))
                  ) : fiatRates.length === 0 ? (
                    <tr>
                      <td colSpan={2} className="px-6 py-8 text-center text-muted-foreground">No fiat currencies found</td>
                    </tr>
                  ) : (
                    fiatRates.map(fiat => (
                      <tr key={fiat.code} className="hover:bg-muted/30 transition-colors">
                        <td className="px-6 py-3">
                          <div className="flex items-center gap-3">
                            <span className="text-xl">{fiat.flag}</span>
                            <div>
                              <div className="font-semibold text-foreground">{fiat.code}</div>
                              <div className="text-xs text-muted-foreground">{fiat.name}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-3 text-right font-mono font-medium">
                          {fiat.symbol} {fiat.rate.toFixed(4)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        {/* CRYPTO TABLE */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">Cryptocurrencies</h2>
            <span className="text-xs text-muted-foreground">Base: USD</span>
          </div>
          
          <Card className="border-border/50 shadow-sm overflow-hidden">
            <div className="w-full overflow-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-muted-foreground bg-muted/50 uppercase border-b border-border/50">
                  <tr>
                    <th className="px-6 py-3 font-medium">Asset</th>
                    <th className="px-6 py-3 font-medium text-right">Price (USD)</th>
                    <th className="px-6 py-3 font-medium text-right">24h</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50 bg-card">
                  {isLoading ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <tr key={i}>
                        <td className="px-6 py-4"><Skeleton className="h-5 w-32" /></td>
                        <td className="px-6 py-4 flex justify-end"><Skeleton className="h-5 w-20" /></td>
                        <td className="px-6 py-4 flex justify-end"><Skeleton className="h-5 w-12" /></td>
                      </tr>
                    ))
                  ) : cryptoRates.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-6 py-8 text-center text-muted-foreground">No cryptocurrencies found</td>
                    </tr>
                  ) : (
                    cryptoRates.map(crypto => (
                      <tr key={crypto.symbol} className="hover:bg-muted/30 transition-colors">
                        <td className="px-6 py-3">
                          <div className="flex items-center gap-3">
                            <img src={crypto.image} alt={crypto.name} className="w-6 h-6 rounded-full" />
                            <div>
                              <div className="font-semibold text-foreground">{crypto.symbol}</div>
                              <div className="text-xs text-muted-foreground">{crypto.name}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-3 text-right font-mono font-medium">
                          ${crypto.priceUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
                        </td>
                        <td className={`px-6 py-3 text-right font-medium ${crypto.change24h >= 0 ? 'text-green-500' : 'text-destructive'}`}>
                          {crypto.change24h > 0 ? '+' : ''}{crypto.change24h.toFixed(2)}%
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
