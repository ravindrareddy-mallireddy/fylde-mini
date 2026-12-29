/**
 * PART 2 - implement this.
 *
 * Return the UK calendar date ("YYYY-MM-DD") on which an order that our
 * prescriber approved at `approvedAt` will be dispatched by the pharmacy.
 *
 * Rules:
 *  - The pharmacy dispatches Monday to Friday only.
 *  - Orders approved BEFORE 12:00 (midday) UK time on a dispatch day go out
 *    the same day. At 12:00 or later, they go out on the next dispatch day.
 *  - `closures` lists extra closed dates ("YYYY-MM-DD", UK dates), e.g. bank
 *    holidays and Christmas. A closed date is never a dispatch day.
 *  - "UK time" means Europe/London, so remember GMT in winter and BST
 *    (GMT+1) in summer. The server itself runs in UTC.
 *
 * You may not add new npm dependencies for this part.
 */
const LONDON = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/London",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
});

export function nextDispatchDate(
  approvedAt: Date,
  closures: string[] = [],
): string {
  const invalid = closures.find((c) => !/^\d{4}-\d{2}-\d{2}$/.test(c));
  if (invalid !== undefined) throw new Error(`Invalid closure date: ${invalid}`);

  const parts = Object.fromEntries(
    LONDON.formatToParts(approvedAt).map((p) => [p.type, p.value]),
  );
  // From here on this is a plain calendar date held at UTC midnight, so
  // adding days is never affected by clock changes.
  const day = new Date(`${parts.year}-${parts.month}-${parts.day}T00:00:00Z`);
  const isoDay = () => day.toISOString().slice(0, 10);
  const isDispatchDay = () =>
    day.getUTCDay() !== 0 && day.getUTCDay() !== 6 && !closures.includes(isoDay());

  if (Number(parts.hour) >= 12) day.setUTCDate(day.getUTCDate() + 1);
  while (!isDispatchDay()) day.setUTCDate(day.getUTCDate() + 1);
  return isoDay();
}
