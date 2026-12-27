import React, { useState } from "react";
import { X } from "lucide-react";

export default function ReservationModal({ listing, userRole, onClose, onConfirm }) {
  const defaultRoute =
    listing.route === "donation" || (userRole === "ngo" && listing.donation_eligible)
      ? "donation"
      : "sale";
  const [quantity, setQuantity] = useState(1);
  const [claimRoute, setClaimRoute] = useState(defaultRoute);

  const handleSubmit = (e) => {
    e.preventDefault();
    onConfirm({
      listingId: listing.id,
      quantity: Number(quantity),
      claimRoute,
    });
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Reserve surplus listing">
      <div className="modal-card">
        <div className="row-between" style={{ marginBottom: "0.75rem" }}>
          <h3>Reserve for Pickup</h3>
          <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        <p style={{ margin: "0 0 0.75rem" }}>
          <strong>{listing.title}</strong> — {listing.donor_name}
        </p>
        <p className="muted" style={{ fontSize: "0.85rem" }}>
          Once you reserve, we&apos;ll show you the exact pickup address and a short pickup
          code to share when you arrive.
        </p>

        <form onSubmit={handleSubmit}>
          <div className="grid-2" style={{ gap: "0.75rem" }}>
            <div className="field">
              <label htmlFor="res-qty">
                Quantity ({listing.unit}, max {listing.remaining_quantity})
              </label>
              <input
                id="res-qty"
                type="number"
                min="0.5"
                step="0.5"
                max={listing.remaining_quantity}
                className="input"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="res-route">How to Get It</label>
              <select
                id="res-route"
                className="select"
                value={claimRoute}
                onChange={(e) => setClaimRoute(e.target.value)}
              >
                {listing.route !== "donation" && (
                  <option value="sale">
                    Discounted (₹{listing.sale_price} / {listing.unit})
                  </option>
                )}
                {listing.donation_eligible && (
                  <option value="donation">Free / Donation (₹0)</option>
                )}
              </select>
            </div>
          </div>

          <div className="banner banner-info" style={{ fontSize: "0.84rem" }}>
            <span>
              <strong>Plans changed?</strong> Cancel at least 15 minutes before pickup time
              so someone else nearby can grab it instead.
            </span>
          </div>

          <div className="row-between">
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Confirm Reservation
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
