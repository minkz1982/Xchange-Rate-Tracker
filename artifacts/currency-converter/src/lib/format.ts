export function formatAmount(value: number, isCrypto = false): string {
  if (!isFinite(value) || isNaN(value)) return "0.00";
  const abs = Math.abs(value);
  if (abs === 0) return "0.00";

  if (abs >= 1_000_000_000_000) {
    return (value / 1_000_000_000_000).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 3 }) + "T";
  }
  if (abs >= 1_000_000_000) {
    return (value / 1_000_000_000).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 3 }) + "B";
  }
  if (abs >= 1_000_000) {
    return (value / 1_000_000).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 3 }) + "M";
  }
  if (abs >= 1) {
    return value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: isCrypto ? 6 : 4 });
  }
  return value.toFixed(8);
}

export function formatRate(rate: number): string {
  if (!isFinite(rate) || isNaN(rate)) return "0";
  const abs = Math.abs(rate);
  if (abs >= 1_000_000) return formatAmount(rate);
  if (abs >= 1) return rate.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 6 });
  return rate.toFixed(8);
}

export function formatPrice(usd: number): string {
  if (usd >= 1000) return "$" + usd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (usd >= 1) return "$" + usd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 });
  return "$" + usd.toFixed(6);
}
