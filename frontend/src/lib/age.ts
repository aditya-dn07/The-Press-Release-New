/** "today", "1 day", "3 days", "2 weeks": how long something has waited (admin queue). */
export function ageOf(iso: string, now = Date.now()) {
  const days = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 86_400_000));
  if (days === 0) return { days, label: "today" };
  if (days < 14) return { days, label: `${days} ${days === 1 ? "day" : "days"}` };
  const weeks = Math.floor(days / 7);
  return { days, label: `${weeks} weeks` };
}
