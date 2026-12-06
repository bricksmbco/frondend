// Derive a 3-state status for a price record so the UI can tell apart
// "not started yet", "currently in effect", and "ended":
//   Upcoming  - effectiveFrom is in the future (was mislabelled "Expired"
//               before, because the backend `active` flag is false for it)
//   Active    - the price is in effect today
//   Expired   - effectiveTo is in the past
//
// Uses the backend `active` flag when present, and falls back to the
// effectiveFrom/effectiveTo dates so it works for both response shapes.

// Local calendar date (YYYY-MM-DD) — matches the server's IST-based
// "today" instead of drifting up to 5.5h off with a UTC-based date.
const today = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export const getPriceStatus = (price) => {
  if (price == null) return { label: '—', color: 'default' };

  if (typeof price.active === 'boolean') {
    if (price.active) return { label: 'Active', color: 'success' };
    // Inactive: is it upcoming (starts later) or over (ended already)?
    if (price.effectiveFrom && price.effectiveFrom > today()) {
      return { label: 'Upcoming', color: 'info' };
    }
    return { label: 'Expired', color: 'default' };
  }

  // No explicit `active` flag — derive purely from the date range.
  const from = price.effectiveFrom;
  const to = price.effectiveTo; // null = open-ended (still in effect)
  if (from && from > today()) return { label: 'Upcoming', color: 'info' };
  if (to && to < today()) return { label: 'Expired', color: 'default' };
  return { label: 'Active', color: 'success' };
};

export const priceStatusLabel = (price) => getPriceStatus(price).label;
