function ordinalSuffix(day: number): string {
  if (day > 3 && day < 21) return 'th';
  switch (day % 10) {
    case 1: return 'st';
    case 2: return 'nd';
    case 3: return 'rd';
    default: return 'th';
  }
}

/** '2026-03-22' -> '22nd March, 2026' */
export function formatLetterDate(isoDate: string): string {
  if (!isoDate) return '';
  const d = new Date(`${isoDate}T00:00:00`);
  if (isNaN(d.getTime())) return isoDate;
  const day = d.getDate();
  const month = d.toLocaleString('en-US', { month: 'long' });
  return `${day}${ordinalSuffix(day)} ${month}, ${d.getFullYear()}`;
}
