import React from "react";
import { AlertTriangle, Star } from "lucide-react";

export default function DonorRatingBadge({ rating, count, isRisky, showEmpty = false }) {
  if (!count || rating === null || rating === undefined) {
    if (!showEmpty) return null;
    return (
      <span className="badge badge-muted" style={{ fontSize: "0.7rem" }}>
        No ratings yet
      </span>
    );
  }

  const formatted = Number(rating).toFixed(1);

  if (isRisky) {
    return (
      <span
        className="badge badge-urgent"
        style={{ fontSize: "0.72rem" }}
        title="Average rating is below 2.5 stars"
      >
        <AlertTriangle size={11} /> Risky · {formatted}/5 ({count})
      </span>
    );
  }

  return (
    <span className="badge badge-yellow" style={{ fontSize: "0.72rem" }}>
      <Star size={11} fill="currentColor" /> {formatted} ({count})
    </span>
  );
}
