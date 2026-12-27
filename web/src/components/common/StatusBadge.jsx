import React from "react";
import { formatStatus } from "../../utils/labels";

const STATUS_STYLE = {
  active: "badge-green",
  edible: "badge-green",
  collected: "badge-green",
  confirmed: "badge-info",
  reserved: "badge-yellow",
  paused: "badge-urgent",
  expired: "badge-urgent",
  damaged: "badge-urgent",
  discarded: "badge-urgent",
  cancelled: "badge-muted",
  closed: "badge-muted",
  monitoring: "badge-info",
  consumed: "badge-green",
  donated: "badge-yellow",
  yellow_tag: "badge-yellow",
  household_surplus: "badge-info",
  marketplace: "badge-green",
};

export default function StatusBadge({ value, label }) {
  const cls = STATUS_STYLE[value] || "badge-muted";
  return <span className={`badge ${cls}`}>{label || formatStatus(value)}</span>;
}
