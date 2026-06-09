export function money(value: number | string | undefined) {
  const amount = Number(value ?? 0);
  return amount === 0 ? "Free" : `${amount.toLocaleString()} EGP`;
}

export function dateRange(start?: string, end?: string) {
  if (!start && !end) return "Not scheduled";
  if (start === end) return start;
  return `${start} to ${end}`;
}
