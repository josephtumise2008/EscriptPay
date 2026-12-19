// Christmas season in Lagos time: 1 December to 6 January.
export const isChristmasSeason = (date = new Date()) => {
  const [m, d] = new Intl.DateTimeFormat("en-CA", { month: "numeric", day: "numeric", timeZone: "Africa/Lagos" })
    .formatToParts(date)
    .filter((p) => p.type === "month" || p.type === "day")
    .map((p) => Number(p.value));
  return m === 12 || (m === 1 && d <= 6);
};
