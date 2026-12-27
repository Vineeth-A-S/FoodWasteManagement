import React, { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Activity, AlertCircle, BarChart3, Clock, IndianRupee, Scale } from "lucide-react";
import { fetchImpactMetrics } from "./marketplaceSlice";
import StatusBadge from "../../components/common/StatusBadge";
import { formatStatus } from "../../utils/labels";

export default function ImpactDashboard() {
  const dispatch = useDispatch();
  const { impact } = useSelector((state) => state.marketplace);

  useEffect(() => {
    dispatch(fetchImpactMetrics());
  }, [dispatch]);

  if (!impact) {
    return <div className="card">Loading community impact...</div>;
  }

  return (
    <div>
      <div className="row-between" style={{ marginBottom: "1rem" }}>
        <div>
          <h1>Our Community Impact</h1>
          <p className="muted" style={{ margin: 0 }}>
            See how much good food our neighborhood has saved together.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => dispatch(fetchImpactMetrics())}
        >
          Refresh
        </button>
      </div>

      <section className="grid-4" style={{ marginBottom: "1.25rem" }}>
        <div className="card">
          <div className="row-between muted">
            <span>Food Saved</span>
            <Scale size={18} color="var(--primary)" />
          </div>
          <div className="kpi-value" style={{ margin: "0.4rem 0" }}>
            {impact.confirmed_diversion_kg} kg
          </div>
          <div className="muted" style={{ fontSize: "0.82rem" }}>
            Bought: {impact.sold_diversion_kg} kg · Shared free: {impact.donated_diversion_kg} kg
          </div>
          <div className="badge badge-info" style={{ marginTop: "0.5rem" }}>
            Monthly goal: {impact.monthly_target_kg_range}
          </div>
        </div>

        <div className="card card-yellow">
          <div className="row-between muted">
            <span>Earned Back by Shops</span>
            <IndianRupee size={18} color="#9e6d00" />
          </div>
          <div className="kpi-value" style={{ margin: "0.4rem 0" }}>
            {impact.value_recovery_percent}%
          </div>
          <div className="muted" style={{ fontSize: "0.82rem" }}>
            ₹{impact.received_value_inr} recovered out of ₹{impact.pre_discount_value_inr}
          </div>
          <div className="badge badge-yellow" style={{ marginTop: "0.5rem" }}>
            Typical goal: 30–40%
          </div>
        </div>

        <div className="card">
          <div className="row-between muted">
            <span>Notification Speed</span>
            <Clock size={18} color="var(--info)" />
          </div>
          <div className="kpi-value" style={{ margin: "0.4rem 0" }}>
            {impact.alert_latency_median_s}s
          </div>
          <div className="muted" style={{ fontSize: "0.82rem" }}>
            Average time to reach nearby users
          </div>
          <div className="badge badge-green" style={{ marginTop: "0.5rem" }}>
            Goal: under {impact.alert_target_s}s
          </div>
        </div>

        <div className="card">
          <div className="row-between muted">
            <span>Needs Attention</span>
            <AlertCircle size={18} color="var(--urgent)" />
          </div>
          <div className="kpi-value" style={{ margin: "0.4rem 0" }}>
            {impact.exceptions.paused_listings + impact.exceptions.cancelled_reservations}
          </div>
          <div className="muted" style={{ fontSize: "0.82rem" }}>
            On hold: {impact.exceptions.paused_listings} · Cancelled:{" "}
            {impact.exceptions.cancelled_reservations} · Unread alerts:{" "}
            {impact.exceptions.unacknowledged_alerts}
          </div>
        </div>
      </section>

      <section className="grid-2">
        <div className="card">
          <h3 className="row-gap">
            <BarChart3 size={18} /> What Happened to Listed Food
          </h3>
          <p className="muted" style={{ fontSize: "0.85rem" }}>
            We only count food as saved after it is actually picked up — expired or damaged
            items are tracked separately.
          </p>
          <table className="clean-table">
            <thead>
              <tr>
                <th>Status</th>
                <th>Count</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Total Bags & Items Listed</td>
                <td className="mono">{impact.listings_summary.total}</td>
              </tr>
              <tr>
                <td>Available Right Now</td>
                <td className="mono">{impact.listings_summary.active}</td>
              </tr>
              <tr>
                <td>Picked Up & Saved</td>
                <td className="mono">{impact.listings_summary.collected}</td>
              </tr>
              <tr>
                <td>Pickup Time Ended</td>
                <td className="mono">{impact.listings_summary.expired}</td>
              </tr>
              <tr>
                <td>Flagged Unsafe / Damaged</td>
                <td className="mono">{impact.listings_summary.damaged}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="card">
          <h3 className="row-gap">
            <Activity size={18} /> Recent Activity
          </h3>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
            {impact.recent_events.map((ev) => (
              <div
                key={ev.id}
                style={{
                  padding: "0.65rem 0.75rem",
                  borderRadius: 10,
                  border: "1px solid var(--border)",
                  fontSize: "0.84rem",
                }}
              >
                <div className="row-between">
                  <div className="row-gap">
                    <StatusBadge
                      value={ev.new_food_status || "active"}
                      label={formatStatus(ev.event_type)}
                    />
                    <strong>{ev.actor_name}</strong>
                  </div>
                  <span className="mono muted" style={{ fontSize: "0.75rem" }}>
                    {new Date(ev.created_at).toLocaleString()}
                  </span>
                </div>
                <div className="muted" style={{ marginTop: "0.25rem" }}>
                  {ev.reason}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
