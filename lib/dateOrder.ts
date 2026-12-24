const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** Position in the year of a label like "19 May" or "3 Sept"; null if it isn't one. */
function dayOfYear(label: string): number | null {
  const match = label.match(/^(\d{1,2})\s+([A-Za-z]{3})/);
  if (!match) return null;
  const month = MONTHS.indexOf(match[2].toLowerCase());
  return month === -1 ? null : month * 31 + Number(match[1]);
}

/**
 * Put statement dates oldest first. Banks export either newest first or oldest
 * first, and labels carry no year, so this reverses the list when most steps go
 * back in time. Sorting by day and month would misplace a December to January
 * statement.
 */
export function oldestFirst(labels: string[]): string[] {
  const days = labels.map(dayOfYear).filter((d): d is number => d !== null);
  let direction = 0;
  for (let i = 1; i < days.length; i++) {
    const step = days[i] - days[i - 1];
    // A jump of over half a year means the statement crossed 1 January.
    direction += Math.abs(step) > 186 ? -Math.sign(step) : Math.sign(step);
  }
  return direction < 0 ? [...labels].reverse() : labels;
}
