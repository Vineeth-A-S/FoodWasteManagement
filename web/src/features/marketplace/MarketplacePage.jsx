import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import {
  Bell,
  CheckCircle2,
  MapPin,
  PackageCheck,
  RefreshCw,
  SlidersHorizontal,
  XCircle,
} from "lucide-react";
import EmptyState from "../../components/common/EmptyState";
import StatusBadge from "../../components/common/StatusBadge";
import ListingCard from "./ListingCard";
import ReservationModal from "./ReservationModal";
import {
  acknowledgeAlert,
  cancelReservationOrder,
  clearMarketplaceMessages,
  confirmReservationHandover,
  fetchAlerts,
  fetchMarketplaceListings,
  fetchReservations,
  reserveSurplusListing,
  setMarketplaceFilters,
} from "./marketplaceSlice";

export default function MarketplacePage() {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { listings, reservations, alerts, filters, loading, error, toast } = useSelector(
    (state) => state.marketplace
  );

  const [tab, setTab] = useState("discover");
  const [selectedListing, setSelectedListing] = useState(null);

  const loadData = () => {
    dispatch(
      fetchMarketplaceListings({
        ...filters,
        lat: user?.latitude ?? 12.9063,
        lon: user?.longitude ?? 77.5857,
      })
    );
    if (user) {
      dispatch(fetchReservations("all"));
      dispatch(fetchAlerts());
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, user?.id]);

  const handleReserveConfirm = async (payload) => {
    const res = await dispatch(reserveSurplusListing(payload));
    if (!res.error) {
      setSelectedListing(null);
      loadData();
    }
  };

  return (
    <div>
      <div className="row-between" style={{ marginBottom: "1rem" }}>
        <div>
          <h1>Surplus Marketplace & Household Waste Pool</h1>
          <p className="muted" style={{ margin: 0 }}>
            Hyper-local Haversine matching within {filters.radius_km} km, ranked by proximity,
            time-to-expiry urgency, and category compatibility.
          </p>
        </div>

        <div className="row-gap">
          <button
            type="button"
            className={`btn btn-sm ${tab === "discover" ? "btn-primary" : ""}`}
            onClick={() => setTab("discover")}
          >
            <MapPin size={14} /> Nearby Surplus ({listings.length})
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tab === "reservations" ? "btn-primary" : ""}`}
            onClick={() => setTab("reservations")}
          >
            <PackageCheck size={14} /> Reservations ({reservations.length})
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tab === "alerts" ? "btn-primary" : ""}`}
            onClick={() => setTab("alerts")}
          >
            <Bell size={14} /> Alerts ({alerts.filter((a) => !a.acknowledged).length})
          </button>
        </div>
      </div>

      {toast && (
        <div className="banner banner-success">
          <span>{toast}</span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => dispatch(clearMarketplaceMessages())}
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="banner banner-error">
          <span>{error}</span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => dispatch(clearMarketplaceMessages())}
          >
            Dismiss
          </button>
        </div>
      )}

      {!user && (
        <div className="banner banner-warn">
          <span>
            Browsing JP Nagar default hub (12.9063, 77.5857).{" "}
            <Link to="/auth" style={{ textDecoration: "underline", fontWeight: 700 }}>
              Sign in as Consumer, NGO, or Household
            </Link>{" "}
            to reserve bundles and unlock exact pickup addresses.
          </span>
        </div>
      )}

      {tab === "discover" && (
        <>
          <section className="card" style={{ marginBottom: "1.15rem" }}>
            <div className="row-between" style={{ marginBottom: "0.75rem" }}>
              <strong className="row-gap">
                <SlidersHorizontal size={16} /> Geofence & Ranking Parameters
              </strong>
              <button type="button" className="btn btn-sm" onClick={loadData}>
                <RefreshCw size={14} /> Refresh Pool
              </button>
            </div>

            <div className="grid-4">
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="f-radius">Service Radius: {filters.radius_km} km</label>
                <input
                  id="f-radius"
                  type="range"
                  min="1"
                  max="5"
                  step="0.5"
                  value={filters.radius_km}
                  onChange={(e) =>
                    dispatch(setMarketplaceFilters({ radius_km: Number(e.target.value) }))
                  }
                />
              </div>

              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="f-source">Module Source</label>
                <select
                  id="f-source"
                  className="select"
                  value={filters.module_source}
                  onChange={(e) =>
                    dispatch(setMarketplaceFilters({ module_source: e.target.value }))
                  }
                >
                  <option value="">All Sources</option>
                  <option value="yellow_tag">Yellow Tag Retailers</option>
                  <option value="household_surplus">Household Smart-Fridge Surplus</option>
                </select>
              </div>

              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="f-category">Category</label>
                <select
                  id="f-category"
                  className="select"
                  value={filters.category}
                  onChange={(e) =>
                    dispatch(setMarketplaceFilters({ category: e.target.value }))
                  }
                >
                  <option value="">All Categories</option>
                  <option value="bakery">Bakery & Pastries</option>
                  <option value="prepared_food">Prepared Food</option>
                  <option value="produce">Fresh Produce</option>
                  <option value="dairy">Dairy & Chilled</option>
                  <option value="packaged">Packaged Pantry</option>
                </select>
              </div>

              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="f-route">Redistribution Route</label>
                <select
                  id="f-route"
                  className="select"
                  value={filters.route}
                  onChange={(e) => dispatch(setMarketplaceFilters({ route: e.target.value }))}
                >
                  <option value="">Sale & Donation</option>
                  <option value="sale">Discounted Sale</option>
                  <option value="donation">Donation Eligible</option>
                </select>
              </div>
            </div>

            <div className="grid-3" style={{ marginTop: "0.75rem" }}>
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="w-alpha">α Proximity Weight ({filters.alpha})</label>
                <input
                  id="w-alpha"
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={filters.alpha}
                  onChange={(e) =>
                    dispatch(setMarketplaceFilters({ alpha: Number(e.target.value) }))
                  }
                />
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="w-beta">β Urgency Weight ({filters.beta})</label>
                <input
                  id="w-beta"
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={filters.beta}
                  onChange={(e) =>
                    dispatch(setMarketplaceFilters({ beta: Number(e.target.value) }))
                  }
                />
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="w-gamma">γ Compatibility Weight ({filters.gamma})</label>
                <input
                  id="w-gamma"
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={filters.gamma}
                  onChange={(e) =>
                    dispatch(setMarketplaceFilters({ gamma: Number(e.target.value) }))
                  }
                />
              </div>
            </div>
          </section>

          {loading ? (
            <div className="card">Loading geofenced listings...</div>
          ) : listings.length === 0 ? (
            <EmptyState
              icon={MapPin}
              title="No active surplus within this geofence"
              description="Try expanding the Haversine radius to 3–5 km or clearing category filters."
            />
          ) : (
            <div className="grid-3">
              {listings.map((item) => (
                <ListingCard
                  key={item.id}
                  listing={item}
                  canReserve={Boolean(user)}
                  onReserve={(l) => setSelectedListing(l)}
                />
              ))}
            </div>
          )}
        </>
      )}

      {tab === "reservations" && (
        <section className="card">
          <h3>Reservations & Collection Handover</h3>
          {!user ? (
            <p className="muted">Sign in to view and confirm your pickup reservations.</p>
          ) : reservations.length === 0 ? (
            <p className="muted">No reservations yet. Reserve a bundle from Nearby Surplus.</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
              {reservations.map((res) => (
                <div
                  key={res.id}
                  className="card"
                  style={{ boxShadow: "none", background: "var(--surface-alt)" }}
                >
                  <div className="row-between">
                    <div>
                      <div className="row-gap">
                        <strong>{res.listing_title}</strong>
                        <StatusBadge value={res.status} />
                        <span className="badge badge-yellow mono">CODE: {res.pickup_code}</span>
                      </div>
                      <div className="muted" style={{ fontSize: "0.84rem", marginTop: "0.25rem" }}>
                        {res.quantity} {res.listing_unit} via <strong>{res.claim_route}</strong> ·
                        Donor: {res.donor_name} · Recipient: {res.recipient_name}
                      </div>
                      <div style={{ fontSize: "0.84rem", marginTop: "0.25rem" }}>
                        <strong>Unlocked Address:</strong> {res.pickup_address} (
                        <span className="mono">
                          {res.exact_latitude}, {res.exact_longitude}
                        </span>
                        )
                      </div>
                    </div>

                    {res.status === "confirmed" && (
                      <div className="row-gap">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={async () => {
                            await dispatch(
                              confirmReservationHandover({
                                reservationId: res.id,
                                packagingOk: true,
                                handoverNotes: "Handover verified & packaging intact.",
                              })
                            );
                            loadData();
                          }}
                        >
                          <CheckCircle2 size={14} /> Confirm Collection
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={async () => {
                            await dispatch(
                              confirmReservationHandover({
                                reservationId: res.id,
                                packagingOk: false,
                                handoverNotes: "Packaging compromised at pickup; paused for safety.",
                              })
                            );
                            loadData();
                          }}
                        >
                          Flag Damaged
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={async () => {
                            await dispatch(
                              cancelReservationOrder({
                                reservationId: res.id,
                                reason: "Recipient could not collect in time.",
                              })
                            );
                            loadData();
                          }}
                        >
                          <XCircle size={14} /> Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {tab === "alerts" && (
        <section className="card">
          <h3>Hyper-Local Geofenced Alerts</h3>
          {!user ? (
            <p className="muted">Sign in to inspect geofenced alerts routed to your account.</p>
          ) : alerts.length === 0 ? (
            <p className="muted">No alerts recorded for this stakeholder role yet.</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
              {alerts.map((al) => (
                <div
                  key={al.id}
                  className="row-between"
                  style={{
                    padding: "0.8rem",
                    borderRadius: 10,
                    border: "1px solid var(--border)",
                    background: al.acknowledged ? "var(--surface)" : "var(--primary-soft)",
                  }}
                >
                  <div>
                    <div className="row-gap">
                      <StatusBadge value={al.delivery_status} />
                      <span className="mono badge badge-info">
                        Latency: {al.latency_seconds}s
                      </span>
                      <span className="mono muted" style={{ fontSize: "0.8rem" }}>
                        {al.distance_km} km · S_ij={al.ranking_score}
                      </span>
                    </div>
                    <div style={{ marginTop: "0.3rem", fontWeight: 500 }}>{al.message}</div>
                  </div>
                  {!al.acknowledged && (
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => dispatch(acknowledgeAlert(al.id))}
                    >
                      Acknowledge
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {selectedListing && (
        <ReservationModal
          listing={selectedListing}
          userRole={user?.role}
          onClose={() => setSelectedListing(null)}
          onConfirm={handleReserveConfirm}
        />
      )}
    </div>
  );
}
