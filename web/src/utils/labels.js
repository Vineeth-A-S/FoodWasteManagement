export const ROLE_LABELS = {
  retailer: "Local Shop",
  household: "Home",
  consumer: "Shopper",
  ngo: "Charity / NGO",
  admin: "Community Team",
};

export const CATEGORY_LABELS = {
  bakery: "Bakery",
  prepared_food: "Cooked Meals",
  produce: "Fruits & Veggies",
  dairy: "Dairy & Chilled",
  packaged: "Pantry Items",
  mixed_bundle: "Surprise Bag",
};

export const SOURCE_LABELS = {
  yellow_tag: "Shop Deal",
  household_surplus: "From a Neighbor",
  marketplace: "Nearby Food",
};

export const STORAGE_LABELS = {
  fridge: "Fridge",
  freezer: "Freezer",
  pantry: "Pantry",
};

export const STATUS_LABELS = {
  active: "Available",
  edible: "Fresh",
  collected: "Picked Up",
  confirmed: "Reserved",
  reserved: "Fully Booked",
  paused: "On Hold",
  expired: "Time Ended",
  damaged: "Unsafe / Damaged",
  discarded: "Tossed",
  cancelled: "Cancelled",
  closed: "Closed",
  monitoring: "Tracking",
  consumed: "Eaten",
  donated: "Shared Free",
  accepted: "Sent",
  delayed: "Slow",
  failed: "Not Sent",
};

export const EVENT_LABELS = {
  published: "Listed",
  paused_missing_safety: "Held for details",
  reserved: "Reserved",
  cancelled_reservation: "Cancelled",
  collected_sale: "Picked up (Paid)",
  collected_donation: "Picked up (Free)",
  auto_expired: "Pickup time ended",
  marked_damaged: "Flagged unsafe",
  paused: "Put on hold",
  resumed: "Available again",
};

export function formatRole(role) {
  return ROLE_LABELS[role] || role;
}

export function formatCategory(cat) {
  return CATEGORY_LABELS[cat] || String(cat || "").replace(/_/g, " ");
}

export function formatSource(src) {
  return SOURCE_LABELS[src] || String(src || "").replace(/_/g, " ");
}

export function formatStorage(loc) {
  return STORAGE_LABELS[loc] || String(loc || "").replace(/_/g, " ");
}

export function formatStatus(value) {
  return (
    STATUS_LABELS[value] ||
    SOURCE_LABELS[value] ||
    CATEGORY_LABELS[value] ||
    EVENT_LABELS[value] ||
    String(value || "").replace(/_/g, " ")
  );
}

export function formatMatchLabel(score) {
  if (score === null || score === undefined) return null;
  const pct = Math.round(score * 100);
  if (pct >= 80) return "Great match";
  if (pct >= 60) return "Good match";
  return `${pct}% match`;
}
