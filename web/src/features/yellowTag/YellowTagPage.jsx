import React, { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  CheckCircle2,
  Clock,
  Lock,
  PauseCircle,
  PlayCircle,
  Tag,
} from "lucide-react";
import CountdownTimer from "../../components/common/CountdownTimer";
import StatusBadge from "../../components/common/StatusBadge";
import { demoLogin } from "../auth/authSlice";
import {
  confirmReservationHandover,
  fetchReservations,
} from "../marketplace/marketplaceSlice";
import BundleForm from "./BundleForm";
import {
  clearYellowTagMessages,
  extendBundleDeadlineAttempt,
  fetchRetailerBundles,
  pauseYellowTagBundle,
  publishYellowTagBundle,
  resumeYellowTagBundle,
} from "./yellowTagSlice";

export default function YellowTagPage() {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { bundles, loading, error, toast } = useSelector((state) => state.yellowTag);
  const { reservations } = useSelector((state) => state.marketplace);

  const isRetailer = user && (user.role === "retailer" || user.role === "admin");

  const reload = () => {
    dispatch(fetchRetailerBundles());
    if (user) {
      dispatch(fetchReservations("incoming"));
    }
  };

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const handlePublish = async (payload) => {
    const res = await dispatch(publishYellowTagBundle(payload));
    if (!res.error) reload();
  };

  return (
    <div>
        <div className="row-between" style={{ marginBottom: "1rem" }}>
          <div>
            <h1 className="row-gap">
              <Tag size={26} color="#b57d00" /> Yellow Tag Shop Deals
            </h1>
            <p className="muted" style={{ margin: 0 }}>
              Local bakeries, cafes, restaurants, and grocers list end-of-day surprise bags
              for discounted sale or free donation.
            </p>
          </div>

          {!isRetailer && (
            <button
              type="button"
              className="btn btn-yellow"
              onClick={() => dispatch(demoLogin("bakery_yellowtag"))}
            >
              Try as Artisan Crust Bakery
            </button>
          )}
        </div>

      {toast && (
        <div className="banner banner-success">
          <span>{toast}</span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => dispatch(clearYellowTagMessages())}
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
            onClick={() => dispatch(clearYellowTagMessages())}
          >
            Dismiss
          </button>
        </div>
      )}

      {isRetailer ? (
        <div style={{ marginBottom: "1.4rem" }}>
          <BundleForm onPublish={handlePublish} disabled={loading} />
        </div>
      ) : (
        <div className="banner banner-info">
          <span>
            Browsing current shop deals. Sign in as a <strong>local shop</strong> to post
            surprise bags, pause deals, or confirm customer pickups.
          </span>
        </div>
      )}

      {isRetailer && reservations.length > 0 && (
        <section className="card" style={{ marginBottom: "1.4rem" }}>
          <h3>Upcoming Pickups</h3>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
            {reservations.map((res) => (
              <div
                key={res.id}
                className="row-between"
                style={{
                  padding: "0.75rem",
                  borderRadius: 10,
                  border: "1px solid var(--border)",
                  background: "var(--surface-alt)",
                }}
              >
                <div>
                  <div className="row-gap">
                    <strong>{res.listing_title}</strong>
                    <StatusBadge value={res.status} />
                    <span className="badge badge-yellow mono">CODE: {res.pickup_code}</span>
                  </div>
                  <div className="muted" style={{ fontSize: "0.84rem" }}>
                    For: {res.recipient_name} · {res.quantity} {res.listing_unit} (
                    {res.claim_route === "donation" ? "Free" : "Paid"})
                  </div>
                </div>
                {res.status === "confirmed" && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={async () => {
                      await dispatch(
                        confirmReservationHandover({
                          reservationId: res.id,
                          packagingOk: true,
                          handoverNotes: "Confirmed by shop at pickup.",
                        })
                      );
                      reload();
                    }}
                  >
                    <CheckCircle2 size={14} /> Mark Picked Up
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <h3 style={{ marginBottom: "0.75rem" }}>All Shop Deals</h3>
        <div className="grid-2">
          {bundles.map((b) => {
            const canManage = user && (b.donor === user.id || user.role === "admin");
            return (
              <div key={b.id} className="card card-yellow">
                <div className="row-between" style={{ marginBottom: "0.45rem" }}>
                  <div className="row-gap">
                    <StatusBadge value={b.platform_status} />
                    <StatusBadge value={b.food_status} />
                  </div>
                  <CountdownTimer deadline={b.collection_deadline} />
                </div>

                <h4>{b.title}</h4>
                <div className="muted" style={{ fontSize: "0.84rem", marginBottom: "0.45rem" }}>
                  {b.donor_name} · {b.neighborhood} · {b.remaining_quantity}/{b.total_quantity}{" "}
                  {b.unit}
                </div>
                <div style={{ fontSize: "0.84rem", marginBottom: "0.55rem" }}>
                  <strong>Price:</strong> ₹{b.sale_price}{" "}
                  <span className="muted">(Usually ₹{b.pre_discount_value})</span> ·{" "}
                  <strong>Free for charities:</strong> {b.donation_eligible ? "Yes" : "No"}
                </div>
                <div className="muted" style={{ fontSize: "0.82rem", marginBottom: "0.75rem" }}>
                  <div>
                    <strong>Allergens:</strong> {b.allergens || "None listed"}
                  </div>
                  <div>
                    <strong>Storage:</strong> {b.storage_notes || "Missing!"}
                  </div>
                  {b.pause_reason && (
                    <div style={{ color: "var(--urgent)" }}>
                      <strong>On hold because:</strong> {b.pause_reason}
                    </div>
                  )}
                </div>

                {canManage && (
                  <div className="row-gap">
                    {b.platform_status === "active" && (
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() =>
                          dispatch(
                            pauseYellowTagBundle({
                              listingId: b.id,
                              reason: "Paused by shop to double-check quality.",
                            })
                          )
                        }
                      >
                        <PauseCircle size={14} /> Pause Deal
                      </button>
                    )}
                    {b.platform_status === "paused" && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => dispatch(resumeYellowTagBundle(b.id))}
                      >
                        <PlayCircle size={14} /> Make Available Again
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-sm"
                      title="For food safety, pickup deadlines cannot be pushed later after posting"
                      onClick={() => {
                        const extended = new Date(
                          new Date(b.collection_deadline).getTime() + 4 * 3600 * 1000
                        ).toISOString();
                        dispatch(
                          extendBundleDeadlineAttempt({
                            listingId: b.id,
                            newDeadline: extended,
                          })
                        );
                      }}
                    >
                      <Lock size={14} /> <Clock size={14} /> Pickup Time Locked
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
