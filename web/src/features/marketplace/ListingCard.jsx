import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  EyeOff,
  LockOpen,
  MapPin,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";
import CountdownTimer from "../../components/common/CountdownTimer";
import StatusBadge from "../../components/common/StatusBadge";
import { buildWhatsAppUrl } from "../../utils/contact";
import DonorRatingBadge from "./DonorRatingBadge";
import { formatMatchLabel } from "../../utils/labels";

export default function ListingCard({ listing, onReserve, canReserve }) {
  const isYellow = listing.module_source === "yellow_tag";
  const isDonationOnly = listing.route === "donation";

  return (
    <article className={`card ${isYellow ? "card-yellow" : ""}`} style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "0.85rem" }}>
      <div>
        <div className="row-between" style={{ marginBottom: "0.5rem" }}>
          <div className="row-gap">
            <StatusBadge value={listing.module_source} />
            <StatusBadge value={listing.category} />
          </div>
          <CountdownTimer deadline={listing.collection_deadline} />
        </div>

        <h3 style={{ fontSize: "1.15rem", marginBottom: "0.25rem" }}>{listing.title}</h3>
        <div className="row-gap muted" style={{ fontSize: "0.84rem", marginBottom: "0.5rem" }}>
          <span>{listing.donor_name}</span>
          {listing.donor_verified && (
            <span className="badge badge-green" style={{ fontSize: "0.7rem" }}>
              <ShieldCheck size={11} /> Verified
            </span>
          )}
          <DonorRatingBadge
            rating={listing.donor_rating}
            count={listing.donor_rating_count}
            isRisky={listing.donor_is_risky}
            showEmpty={listing.donation_eligible}
          />
        </div>

        {listing.donor_is_risky && (
          <div
            className="banner banner-error"
            style={{ padding: "0.55rem 0.75rem", fontSize: "0.8rem", marginBottom: "0.65rem" }}
            role="alert"
          >
            <span>
              <AlertTriangle size={13} style={{ verticalAlign: "text-bottom", marginRight: 4 }} />
              <strong>Risky Donor Warning:</strong> Past receivers rated this donor&apos;s food{" "}
              <strong>{Number(listing.donor_rating).toFixed(1)}/5</strong> (below 2.5). Check the
              food carefully before accepting.
            </span>
          </div>
        )}

        {listing.description && (
          <p className="muted" style={{ margin: "0 0 0.65rem", fontSize: "0.88rem" }}>
            {listing.description}
          </p>
        )}

        <div
          style={{
            background: "var(--surface-alt)",
            borderRadius: 10,
            padding: "0.65rem 0.75rem",
            fontSize: "0.83rem",
            marginBottom: "0.65rem",
          }}
        >
          <div className="row-between">
            <span className="row-gap" style={{ gap: 6 }}>
              <MapPin size={13} style={{ verticalAlign: "text-bottom" }} />{" "}
              {listing.distance_km !== null
                ? `${listing.distance_km} km away`
                : listing.neighborhood}
              {listing.distance_km !== null && (
                <span
                  className={`badge ${listing.within_3km ? "badge-green" : "badge-urgent"}`}
                  style={{ fontSize: "0.7rem" }}
                >
                  {listing.within_3km ? (
                    <>
                      <CheckCircle2 size={11} /> Within 3 km
                    </>
                  ) : (
                    "Outside 3 km"
                  )}
                </span>
              )}
            </span>
            {listing.ranking_score !== null && (
              <span className="badge badge-info">{formatMatchLabel(listing.ranking_score)}</span>
            )}
          </div>
          <div className="muted" style={{ fontSize: "0.8rem", marginTop: "0.3rem" }}>
            {listing.coordinates_masked ? (
              <>
                <EyeOff size={12} style={{ verticalAlign: "text-bottom" }} /> {listing.pickup_address}
              </>
            ) : (
              <>
                <LockOpen size={12} style={{ verticalAlign: "text-bottom", color: "var(--success)" }} />{" "}
                {listing.pickup_address}
              </>
            )}
          </div>
          {listing.coordinates_masked ? (
            listing.has_whatsapp_contact && (
              <div className="muted" style={{ fontSize: "0.78rem", marginTop: "0.25rem" }}>
                <MessageCircle size={12} style={{ verticalAlign: "text-bottom", marginRight: 4 }} />
                Donor WhatsApp revealed after reservation
              </div>
            )
          ) : (
            listing.donor_whatsapp && (
              <div className="row-gap" style={{ fontSize: "0.8rem", marginTop: "0.3rem" }}>
                <span>
                  <MessageCircle
                    size={12}
                    style={{ verticalAlign: "text-bottom", marginRight: 4, color: "var(--primary)" }}
                  />
                  <strong>WhatsApp:</strong> <span className="mono">{listing.donor_whatsapp}</span>
                </span>
                <a
                  href={buildWhatsAppUrl(
                    listing.donor_whatsapp,
                    `Hi ${listing.donor_name}, I'm checking about "${listing.title}" on HarvestLoop.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-sm"
                  style={{ padding: "0.18rem 0.5rem", fontSize: "0.74rem" }}
                >
                  Chat
                </a>
              </div>
            )
          )}
        </div>

        <div style={{ fontSize: "0.82rem" }} className="muted">
          <div>
            <strong>Storage:</strong> {listing.storage_notes || "Not provided"}
          </div>
          {listing.allergens && (
            <div style={{ color: "#7a4400" }}>
              <AlertTriangle size={12} style={{ verticalAlign: "text-bottom" }} />{" "}
              <strong>Allergens:</strong> {listing.allergens}
            </div>
          )}
        </div>
      </div>

      <div>
        <div className="divider" style={{ margin: "0.5rem 0 0.75rem" }} />
        <div className="row-between">
          <div>
            {isDonationOnly ? (
              <span className="badge badge-green" style={{ fontSize: "0.85rem" }}>
                Free Donation
              </span>
            ) : (
              <div>
                <strong style={{ fontSize: "1.15rem", color: "var(--primary)" }}>
                  ₹{listing.sale_price}
                </strong>{" "}
                {Number(listing.pre_discount_value) > 0 && (
                  <span className="muted" style={{ textDecoration: "line-through", fontSize: "0.82rem" }}>
                    ₹{listing.pre_discount_value}
                  </span>
                )}
                {listing.discount_percent > 0 && (
                  <span className="badge badge-yellow" style={{ marginLeft: 6 }}>
                    -{listing.discount_percent}%
                  </span>
                )}
              </div>
            )}
            <div className="muted mono" style={{ fontSize: "0.78rem", marginTop: 2 }}>
              {listing.remaining_quantity} of {listing.total_quantity} {listing.unit} left ({listing.unit_weight_kg} kg each)
            </div>
          </div>

          <button
            type="button"
            className={`btn btn-sm ${isYellow ? "btn-yellow" : "btn-primary"}`}
            disabled={!canReserve || listing.remaining_quantity <= 0}
            onClick={() => onReserve(listing)}
          >
            {listing.remaining_quantity <= 0 ? "Sold Out" : "Reserve"}
          </button>
        </div>
      </div>
    </article>
  );
}
