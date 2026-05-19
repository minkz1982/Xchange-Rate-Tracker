import { useState } from "react";
import { useGetCryptoChart, getGetCryptoChartQueryKey } from "@workspace/api-client-react";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { formatPrice } from "@/lib/format";

const RANGES = [
  { label: "1D", days: "1" },
  { label: "5D", days: "5" },
  { label: "1M", days: "30" },
  { label: "1Y", days: "365" },
  { label: "5Y", days: "1825" },
  { label: "Max", days: "max" },
] as const;

function formatXAxis(timestamp: number, days: string): string {
  const date = new Date(timestamp);
  if (days === "1") {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
  if (days === "5") {
    return date.toLocaleDateString([], { month: "short", day: "numeric" }) + " " + date.toLocaleTimeString([], { hour: "2-digit" });
  }
  if (days === "30" || days === "365") {
    return date.toLocaleDateString([], { month: "short", day: "numeric" });
  }
  return date.toLocaleDateString([], { year: "numeric", month: "short" });
}

function formatTooltipDate(timestamp: number, days: string): string {
  const date = new Date(timestamp);
  if (days === "1" || days === "5") {
    return date.toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  }
  return date.toLocaleDateString([], { year: "numeric", month: "long", day: "numeric" });
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: { value: number; payload: { timestamp: number } }[];
  days: string;
}

function CustomTooltip({ active, payload, days }: CustomTooltipProps) {
  if (!active || !payload || !payload[0]) return null;
  const { value, payload: point } = payload[0];
  return (
    <div className="bg-card border border-border rounded-lg px-3 py-2 shadow-lg text-sm">
      <div className="font-mono font-bold text-foreground">{formatPrice(value)}</div>
      <div className="text-muted-foreground text-xs mt-0.5">{formatTooltipDate(point.timestamp, days)}</div>
    </div>
  );
}

interface PriceChartProps {
  coinId: string;
  coinName: string;
}

export function PriceChart({ coinId, coinName }: PriceChartProps) {
  const [selectedDays, setSelectedDays] = useState<string>("1");

  const { data, isLoading, isError } = useGetCryptoChart(
    { coinId, days: selectedDays },
    { query: { queryKey: getGetCryptoChartQueryKey({ coinId, days: selectedDays }), staleTime: 60_000 } }
  );

  const points = data?.points ?? [];
  const firstPrice = points[0]?.price ?? 0;
  const lastPrice = points[points.length - 1]?.price ?? 0;
  const isUp = lastPrice >= firstPrice;
  const changePercent = firstPrice > 0 ? ((lastPrice - firstPrice) / firstPrice) * 100 : 0;

  const chartColor = isUp ? "#10b981" : "#ef4444";
  const gradientId = `gradient-${coinId}`;

  const tickCount = 6;
  const step = points.length > tickCount ? Math.floor(points.length / tickCount) : 1;
  const ticks = points.filter((_, i) => i % step === 0).map((p) => p.timestamp);

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-4">
        <div>
          <span className="text-base font-semibold text-foreground">{coinName} Price History</span>
          {points.length > 0 && (
            <span className={`ml-3 text-sm font-mono font-medium ${isUp ? "text-emerald-600" : "text-red-500"}`}>
              {isUp ? "+" : ""}{changePercent.toFixed(2)}%
            </span>
          )}
        </div>
        <div className="flex items-center gap-1 bg-muted rounded-lg p-1">
          {RANGES.map((r) => (
            <button
              key={r.days}
              onClick={() => setSelectedDays(r.days)}
              data-testid={`chart-range-${r.label}`}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all duration-150 ${
                selectedDays === r.days
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-52 w-full rounded-xl" />
      ) : isError || points.length === 0 ? (
        <div className="h-52 flex items-center justify-center text-muted-foreground text-sm rounded-xl border border-border/50 bg-muted/30">
          Chart data unavailable
        </div>
      ) : (
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={points} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={chartColor} stopOpacity={0.18} />
                  <stop offset="95%" stopColor={chartColor} stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="timestamp"
                ticks={ticks}
                tickFormatter={(ts) => formatXAxis(ts, selectedDays)}
                tick={{ fontSize: 10, fill: "var(--color-muted-foreground)" }}
                axisLine={false}
                tickLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                dataKey="price"
                domain={["auto", "auto"]}
                tickFormatter={(v) => formatPrice(v).replace("$", "")}
                tick={{ fontSize: 10, fill: "var(--color-muted-foreground)" }}
                axisLine={false}
                tickLine={false}
                width={64}
                tickCount={4}
              />
              <Tooltip content={<CustomTooltip days={selectedDays} />} />
              <Area
                type="monotone"
                dataKey="price"
                stroke={chartColor}
                strokeWidth={2}
                fill={`url(#${gradientId})`}
                dot={false}
                activeDot={{ r: 4, fill: chartColor, strokeWidth: 0 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
