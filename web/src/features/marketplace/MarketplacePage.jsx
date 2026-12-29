import React, { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  LocateFixed,
  MapPin,
  MessageCircle,
  PackageCheck,
  RefreshCw,
  SlidersHorizontal,
  Star,
  XCircle,
} from "lucide-react";
import EmptyState from "../../components/common/EmptyState";
import StatusBadge from "../../components/common/StatusBadge";
import { ENV } from "../../config/env";
import { buildWhatsAppUrl } from "../../utils/contact";
import { updateProfile } from "../auth/authSlice";
import DonorRatingBadge from "./DonorRatingBadge";
import DonorRatingModal from "./DonorRatingModal";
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
  locateCurrentUser,
  rateDonationDonor,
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
  const {
    listings,
    reservations,
    alerts,
    filters,
    userLocation,
    loading,
    error,
    toast,
  } = useSelector((state) => state.marketplace);

  const [tab, setTab] = useState("discover");
  const [selectedListing, setSelectedListing] = useState(null);
  const [ratingTarget, setRatingTarget] = useState(null); // { reservation, mode: "confirm" | "rate" }
  const [sortPreset, setSortPreset] = useState("best");
  const [savingLocation, setSavingLocation] = useState(false);
  const didAutoLocate = useRef(false);

  // Prefer live GPS coordinates -> signed-in account location -> configured default hub
  const effectiveLat = userLocation.lat ?? user?.latitude ?? ENV.DEFAULT_LAT;
  const effectiveLon = userLocation.lon ?? user?.longitude ?? ENV.DEFAULT_LON;

  const loadData = (overrideCoords = null) => {
    const lat = overrideCoords?.lat ?? effectiveLat;
    const lon = overrideCoords?.lon ?? effectiveLon;
    dispatch(
      fetchMarketplaceListings({
        ...filters,
        all_distances: filters.all_distances ? "true" : "",
        lat,
        lon,
      })
    );
    if (user) {
      dispatch(fetchReservations("all"));
      dispatch(fetchAlerts());
    }
  };

  useEffect(() => {
    if (!didAutoLocate.current) {
      didAutoLocate.current = true;
      dispatch(locateCurrentUser());
    }
  }, [dispatch]);

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, user?.id, userLocation.lat, userLocation.lon]);

  const handleLocateMe = async () => {
    const res = await dispatch(locateCurrentUser());
    if (!res.error && res.payload?.lat !== undefined) {
      loadData({ lat: res.payload.lat, lon: res.payload.lon });
    }
  };

  const handleSaveLocationToAccount = async () => {
    if (!user || userLocation.lat === null || userLocation.lon === null) return;
    setSavingLocation(true);
    await dispatch(
      updateProfile({
        latitude: userLocation.lat,
        longitude: userLocation.lon,
      })
    );
    setSavingLocation(false);
  };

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
      setTab("reservations");
      loadData();
    }
  };

  const within3Count = listings.filter((l) => l.within_3km).length;
  const locationBannerText =
    userLocation.status === "loading"
      ? "Finding your current location to check food within 3 km..."
      : userLocation.source === "gps"
      ? `Using your live location${
          userLocation.accuracyMeters ? ` (±${userLocation.accuracyMeters} m)` : ""
        } — ${within3Count} ${within3Count === 1 ? "item" : "items"} within 3 km.`
      : userLocation.source === "network"
      ? `Using approximate network location${
          userLocation.areaLabel ? ` (${userLocation.areaLabel})` : ""
        } — ${within3Count} ${within3Count === 1 ? "item" : "items"} within 3 km.`
      : userLocation.error
      ? `${userLocation.error} Showing distance from ${
          user ? user.neighborhood : "JP Nagar"
        }.`
      : `Showing distance from ${user ? user.neighborhood : "JP Nagar"}.`;

  return (
    <div>
      <div className="row-between" style={{ marginBottom: "1rem" }}>
        <div>
          <h1>Nearby Surplus Food</h1>
          <p className="muted" style={{ margin: 0 }}>
            {filters.all_distances
              ? "Showing all available food with exact distances from your location."
              : `Only showing food actually within ${filters.radius_km} km of your location.`}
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

      <div
        className={`banner ${
          userLocation.source === "gps" || userLocation.source === "network"
            ? "banner-success"
            : userLocation.error
            ? "banner-warn"
            : "banner-info"
        }`}
      >
        <span>
          <LocateFixed size={15} style={{ verticalAlign: "text-bottom", marginRight: 6 }} />
          {locationBannerText}{" "}
          {!user && (
            <>
              <Link to="/auth" style={{ textDecoration: "underline", fontWeight: 700 }}>
                Sign in
              </Link>{" "}
              to reserve food.
            </>
          )}
        </span>
        <div className="row-gap">
          {user && (userLocation.source === "gps" || userLocation.source === "network") && (
            <button
              type="button"
              className="btn btn-sm"
              disabled={savingLocation}
              onClick={handleSaveLocationToAccount}
            >
              {savingLocation ? "Saving..." : "Save as my location"}
            </button>
          )}
          <button
            type="button"
            className="btn btn-sm btn-primary"
            disabled={userLocation.status === "loading"}
            onClick={handleLocateMe}
          >
            <LocateFixed size={14} />{" "}
            {userLocation.status === "loading" ? "Locating..." : "Use My Location"}
          </button>
        </div>
      </div>

      {tab === "discover" && (
        <>
          <section className="card" style={{ marginBottom: "1.15rem" }}>
            <div className="row-between" style={{ marginBottom: "0.75rem" }}>
              <strong className="row-gap">
                <SlidersHorizontal size={16} /> Filter Nearby Food
              </strong>
              <div className="row-gap">
                <button
                  type="button"
                  className={`btn btn-sm ${!filters.all_distances ? "btn-primary" : ""}`}
                  onClick={() =>
                    dispatch(
                      setMarketplaceFilters({
                        all_distances: !filters.all_distances,
                        radius_km: !filters.all_distances ? filters.radius_km : 3.0,
                      })
                    )
                  }
                >
                  {filters.all_distances ? "Show Only Within 3 km" : "Within 3 km Only (On)"}
                </button>
                <button type="button" className="btn btn-sm" onClick={() => loadData()}>
                  <RefreshCw size={14} /> Refresh
                </button>
              </div>
            </div>

            <div className="grid-4">
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="f-radius">
                  Distance: within {filters.radius_km} km
                </label>
                <input
                  id="f-radius"
                  type="range"
                  min="1"
                  max="5"
                  step="0.5"
                  disabled={filters.all_distances}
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
            <div className="card">Checking distances from your location...</div>
          ) : listings.length === 0 ? (
            <EmptyState
              icon={MapPin}
              title={`No food found within ${filters.radius_km} km of you`}
              description="Try showing all distances to see food farther away, or check back later when shops post fresh deals."
              action={
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => dispatch(setMarketplaceFilters({ all_distances: true }))}
                >
                  Show All Distances
                </button>
              }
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
                        <DonorRatingBadge
                          rating={res.donor_rating}
                          count={res.donor_rating_count}
                          isRisky={res.donor_is_risky}
                        />
                      </div>
                      <div className="muted" style={{ fontSize: "0.84rem", marginTop: "0.25rem" }}>
                        {res.quantity} {res.listing_unit} (
                        {res.claim_route === "donation" ? "Free" : "Paid"}) · From:{" "}
                        {res.donor_name} · For: {res.recipient_name}
                      </div>
                      <div style={{ fontSize: "0.84rem", marginTop: "0.25rem" }}>
                        <strong>Pickup Address:</strong> {res.pickup_address}
                      </div>
                      {res.donor_whatsapp ? (
                        <div className="row-gap" style={{ fontSize: "0.84rem", marginTop: "0.3rem" }}>
                          <span>
                            <strong>Donor WhatsApp:</strong>{" "}
                            <span className="mono">{res.donor_whatsapp}</span>
                          </span>
                          <a
                            href={buildWhatsAppUrl(
                              res.donor_whatsapp,
                              `Hi ${res.donor_name}, I reserved "${res.listing_title}" on HarvestLoop (pickup code: ${res.pickup_code}).`
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-primary btn-sm"
                            style={{ padding: "0.22rem 0.6rem", fontSize: "0.78rem" }}
                          >
                            <MessageCircle size={13} /> Chat on WhatsApp
                          </a>
                        </div>
                      ) : (
                        <div className="muted" style={{ fontSize: "0.8rem", marginTop: "0.25rem" }}>
                          Donor has not added a WhatsApp number yet.
                        </div>
                      )}
                      {user && res.donor === user.id && res.recipient_whatsapp && (
                        <div className="row-gap" style={{ fontSize: "0.84rem", marginTop: "0.3rem" }}>
                          <span>
                            <strong>Receiver WhatsApp:</strong>{" "}
                            <span className="mono">{res.recipient_whatsapp}</span>
                          </span>
                          <a
                            href={buildWhatsAppUrl(
                              res.recipient_whatsapp,
                              `Hi ${res.recipient_name}, regarding your HarvestLoop pickup "${res.listing_title}" (code: ${res.pickup_code}).`
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-sm"
                            style={{ padding: "0.22rem 0.6rem", fontSize: "0.78rem" }}
                          >
                            <MessageCircle size={13} /> Message Receiver
                          </a>
                        </div>
                      )}
                      {res.donor_is_risky && res.status === "confirmed" && (
                        <div
                          style={{
                            color: "var(--urgent)",
                            fontSize: "0.82rem",
                            fontWeight: 600,
                            marginTop: "0.3rem",
                          }}
                        >
                          <AlertTriangle size={13} style={{ verticalAlign: "text-bottom", marginRight: 4 }} />
                          Warning: This donor&apos;s average food rating is{" "}
                          {Number(res.donor_rating).toFixed(1)}/5 — check freshness carefully.
                        </div>
                      )}
                      {res.my_rating && (
                        <div
                          style={{
                            fontSize: "0.82rem",
                            marginTop: "0.3rem",
                            color: "var(--primary)",
                            fontWeight: 600,
                          }}
                        >
                          <Star
                            size={13}
                            fill="#f4c430"
                            color="#d9a714"
                            style={{ verticalAlign: "text-bottom", marginRight: 4 }}
                          />
                          You rated this food {res.my_rating.rating}/5
                          {res.my_rating.comment ? ` — "${res.my_rating.comment}"` : ""}
                        </div>
                      )}
                    </div>

                    <div className="row-gap">
                      {res.status === "confirmed" && (
                        <>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={async () => {
                              const isReceiverOfFreeFood =
                                res.claim_route === "donation" && res.recipient === user.id;
                              if (isReceiverOfFreeFood) {
                                setRatingTarget({ reservation: res, mode: "confirm" });
                                return;
                              }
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
                                  handoverNotes:
                                    "Packaging looked damaged; paused to keep everyone safe.",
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
                        </>
                      )}

                      {res.status === "collected" &&
                        res.claim_route === "donation" &&
                        res.recipient === user.id &&
                        !res.my_rating && (
                          <button
                            type="button"
                            className="btn btn-yellow btn-sm"
                            onClick={() => setRatingTarget({ reservation: res, mode: "rate" })}
                          >
                            <Star size={14} /> Rate Donor
                          </button>
                        )}
                    </div>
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

      {ratingTarget && (
        <DonorRatingModal
          reservation={ratingTarget.reservation}
          mode={ratingTarget.mode}
          onClose={() => setRatingTarget(null)}
          onSkip={async () => {
            await dispatch(
              confirmReservationHandover({
                reservationId: ratingTarget.reservation.id,
                packagingOk: true,
                handoverNotes: "Picked up in good condition.",
              })
            );
            setRatingTarget(null);
            loadData();
          }}
          onSubmit={async ({ rating, comment }) => {
            if (ratingTarget.mode === "confirm") {
              await dispatch(
                confirmReservationHandover({
                  reservationId: ratingTarget.reservation.id,
                  packagingOk: true,
                  handoverNotes: "Picked up in good condition.",
                  rating,
                  ratingComment: comment,
                })
              );
            } else {
              await dispatch(
                rateDonationDonor({
                  reservationId: ratingTarget.reservation.id,
                  rating,
                  comment,
                })
              );
            }
            setRatingTarget(null);
            loadData();
          }}
        />
      )}
    </div>
  );
}
