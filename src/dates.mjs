/** Today as YYYY-MM-DD, in UTC. */
export const today = () => new Date().toISOString().slice(0, 10);

/** "December 29, 2026" */
export const fullDate = (date) =>
  new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(date));

/** The last day that writing from this date is fresh: three months on, or that month's last day. */
export function freshUntil(date) {
  const from = new Date(date);
  const month = from.getUTCMonth() + 3;
  const lastDay = new Date(Date.UTC(from.getUTCFullYear(), month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(from.getUTCFullYear(), month, Math.min(from.getUTCDate(), lastDay)))
    .toISOString()
    .slice(0, 10);
}
