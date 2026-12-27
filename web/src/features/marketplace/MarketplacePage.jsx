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

const SORT_PRESETS = [
  { id: "best", label: "Best Match", alpha: 0.45, beta: 0.35, gamma: 0.2 },
  { id: "closest", label: "Closest First", alpha: 0.8, beta: 0.1, gamma: 0.1 },
  { id: "soonest", label: "Ending Soon", alpha: 0.15, beta: 0.75, gamma: 0.1 },
  { id: "favorites", label: "Matches My Tastes", alpha: 0.2, beta: 0.2, gamma: 0.6 },
];

export default function MarketplacePage() {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { listings, reservations, alerts, filters, loading, error, toast } = useSelector(
    (state) => state.marketplace
  );

  const [tab, setTab] = useState("discover");
  const [selectedListing, setSelectedListing] = useState(null);
  const [sortPreset, setSortPreset] = useState("best");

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

  const handleSortChange = (presetId) => {
    setSortPreset(presetId);
    const preset = SORT_PRESETS.find((p) => p.id === presetId) || SORT_PRESETS[0];
    dispatch(
      setMarketplaceFilters({
        alpha: preset.alpha,
        beta: preset.beta,
        gamma: preset.gamma,
      })
    );
  };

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
          <h1>Nearby Surplus Food</h1>
          <p className="muted" style={{ margin: 0 }}>
            Fresh extra food from local shops and neighbors within {filters.radius_km} km of you.
          </p>
        </div>

        <div className="row-gap">
          <button
            type="button"
            className={`btn btn-sm ${tab === "discover" ? "btn-primary" : ""}`}
            onClick={() => setTab("discover")}
          >
            <MapPin size={14} /> Nearby Food ({listings.length})
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tab === "reservations" ? "btn-primary" : ""}`}
            onClick={() => setTab("reservations")}
          >
            <PackageCheck size={14} /> My Pickups ({reservations.length})
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tab === "alerts" ? "btn-primary" : ""}`}
            onClick={() => setTab("alerts")}
          >
            <Bell size={14} /> Notifications ({alerts.filter((a) => !a.acknowledged).length})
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
            Showing food near JP Nagar.{" "}
            <Link to="/auth" style={{ textDecoration: "underline", fontWeight: 700 }}>
              Sign in
            </Link>{" "}
            to reserve food and see the exact pickup address.
          </span>
        </div>
      )}

      {tab === "discover" && (
        <>
          <section className="card" style={{ marginBottom: "1.15rem" }}>
            <div className="row-between" style={{ marginBottom: "0.75rem" }}>
              <strong className="row-gap">
                <SlidersHorizontal size={16} /> Filter Nearby Food
              </strong>
              <button type="button" className="btn btn-sm" onClick={loadData}>
                <RefreshCw size={14} /> Refresh
              </button>
            </div>

            <div className="grid-4">
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="f-radius">Distance: within {filters.radius_km} km</label>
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
                <label htmlFor="f-source">From</label>
                <select
                  id="f-source"
                  className="select"
                  value={filters.module_source}
                  onChange={(e) =>
                    dispatch(setMarketplaceFilters({ module_source: e.target.value }))
                  }
                >
                  <option value="">Shops & Neighbors</option>
                  <option value="yellow_tag">Local Shops</option>
                  <option value="household_surplus">Neighbors</option>
                </select>
              </div>

              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="f-category">Food Type</label>
                <select
                  id="f-category"
                  className="select"
                  value={filters.category}
                  onChange={(e) =>
                    dispatch(setMarketplaceFilters({ category: e.target.value }))
                  }
                >
                  <option value="">All Food Types</option>
                  <option value="bakery">Bakery</option>
                  <option value="prepared_food">Cooked Meals</option>
                  <option value="produce">Fruits & Veggies</option>
                  <option value="dairy">Dairy & Chilled</option>
                  <option value="packaged">Pantry Items</option>
                </select>
              </div>

              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="f-route">Price</label>
                <select
                  id="f-route"
                  className="select"
                  value={filters.route}
                  onChange={(e) => dispatch(setMarketplaceFilters({ route: e.target.value }))}
                >
                  <option value="">All Offers</option>
                  <option value="sale">Discounted</option>
                  <option value="donation">Free / Donation</option>
                </select>
              </div>
            </div>

            <div className="row-gap" style={{ marginTop: "0.9rem" }}>
              <span className="muted" style={{ fontSize: "0.84rem", fontWeight: 600 }}>
                Sort by:
              </span>
              {SORT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={`btn btn-sm ${sortPreset === preset.id ? "btn-primary" : ""}`}
                  onClick={() => handleSortChange(preset.id)}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </section>

          {loading ? (
            <div className="card">Looking for food near you...</div>
          ) : listings.length === 0 ? (
            <EmptyState
              icon={MapPin}
              title="No food available nearby right now"
              description="Try increasing the distance slider or clearing your filters to see more listings."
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
          <h3>My Pickups</h3>
          {!user ? (
            <p className="muted">Sign in to see and manage your reserved pickups.</p>
          ) : reservations.length === 0 ? (
            <p className="muted">
              You haven&apos;t reserved anything yet. Check Nearby Food to grab a bag!
            </p>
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
                        <span className="badge badge-yellow mono">
                          Pickup Code: {res.pickup_code}
                        </span>
                      </div>
                      <div className="muted" style={{ fontSize: "0.84rem", marginTop: "0.25rem" }}>
                        {res.quantity} {res.listing_unit} (
                        {res.claim_route === "donation" ? "Free" : "Paid"}) · From:{" "}
                        {res.donor_name} · For: {res.recipient_name}
                      </div>
                      <div style={{ fontSize: "0.84rem", marginTop: "0.25rem" }}>
                        <strong>Pickup Address:</strong> {res.pickup_address}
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
                                handoverNotes: "Picked up in good condition.",
                              })
                            );
                            loadData();
                          }}
                        >
                          <CheckCircle2 size={14} /> Picked Up
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={async () => {
                            await dispatch(
                              confirmReservationHandover({
                                reservationId: res.id,
                                packagingOk: false,
                                handoverNotes: "Packaging looked damaged; paused to keep everyone safe.",
                              })
                            );
                            loadData();
                          }}
                        >
                          Report Problem
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={async () => {
                            await dispatch(
                              cancelReservationOrder({
                                reservationId: res.id,
                                reason: "Could not make it in time.",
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
          <h3>Nearby Food Notifications</h3>
          {!user ? (
            <p className="muted">Sign in to see notifications about new food near you.</p>
          ) : alerts.length === 0 ? (
            <p className="muted">You&apos;re all caught up — no notifications yet.</p>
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
                      <span className="muted" style={{ fontSize: "0.8rem" }}>
                        {al.distance_km} km away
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
                      Got it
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
