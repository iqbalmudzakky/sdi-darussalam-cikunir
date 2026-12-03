export function jakartaDateKey(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const utcMidnight = `${dateKey}T00:00:00Z`;
  const date = new Date(utcMidnight);
  const shiftedDay = date.getUTCDate() + days;
  date.setUTCDate(shiftedDay);
  const shiftedKey = date.toISOString().slice(0, 10);
  return shiftedKey;
}

export function jakartaMidnight(dateOnly: string): string {
  return `${dateOnly}T00:00:00+07:00`;
}
