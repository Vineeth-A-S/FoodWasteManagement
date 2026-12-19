import React, { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Activity, AlertCircle, BarChart3, Clock, IndianRupee, Scale } from "lucide-react";
import { fetchImpactMetrics } from "./marketplaceSlice";
import StatusBadge from "../../components/common/StatusBadge";

export default function ImpactDashboard() {
  const dispatch = useDispatch();
  const { impact } = useSelector((state) => state.marketplace);

  useEffect(() => {
    dispatch(fetchImpactMetrics());
  }, [dispatch]);

  if (!impact) {
    return <div className="card">Loading pilot evaluation metrics...</div>;
  }

  return (
    <div>
      <div className="row-between" style={{ marginBottom: "1rem" }}>
        <div>
          <h1>Pilot Evaluation & Diversion Telemetry</h1>
          
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => dispatch(fetchImpactMetrics())}
        >
          Refresh Telemetry
        </button>
      </div>

      <section className="grid-4" style={{ marginBottom: "1.25rem" }}>
        <div className="card">
          <div className="row-between muted">
            <span>Confirmed Diversion (D)</span>
            <Scale size={18} color="var(--primary)" />
          </div>
          <div className="kpi-value" style={{ margin: "0.4rem 0" }}>
            {impact.confirmed_diversion_kg} kg
          </div>
          <div className="muted" style={{ fontSize: "0.82rem" }}>
            Sold: {impact.sold_diversion_kg} kg · Donated: {impact.donated_diversion_kg} kg
          </div>
          <div className="badge badge-info" style={{ marginTop: "0.5rem" }}>
            Pilot target: {impact.monthly_target_kg_range}
          </div>
        </div>

        <div className="card card-yellow">
          <div className="row-between muted">
            <span>Retailer Value Recovery</span>
            <IndianRupee size={18} color="#9e6d00" />
          </div>
          <div className="kpi-value" style={{ margin: "0.4rem 0" }}>
            {impact.value_recovery_percent}%
          </div>
          <div className="muted" style={{ fontSize: "0.82rem" }}>
            ₹{impact.received_value_inr} recovered vs ₹{impact.pre_discount_value_inr} pre-discount
          </div>
          <div className="badge badge-yellow" style={{ marginTop: "0.5rem" }}>
            Target: 30–40% estimate
          </div>
        </div>

        <div className="card">
          <div className="row-between muted">
            <span>Alert Delivery Latency</span>
            <Clock size={18} color="var(--info)" />
          </div>
          <div className="kpi-value" style={{ margin: "0.4rem 0" }}>
            {impact.alert_latency_median_s}s
          </div>
          <div className="muted" style={{ fontSize: "0.82rem" }}>
            90th percentile: <span className="mono">{impact.alert_latency_p90_s}s</span>
          </div>
          <div className="badge badge-green" style={{ marginTop: "0.5rem" }}>
            Target: &lt; {impact.alert_target_s}s
          </div>
        </div>

        <div className="card">
          <div className="row-between muted">
            <span>Unresolved Exceptions</span>
            <AlertCircle size={18} color="var(--urgent)" />
          </div>
          <div className="kpi-value" style={{ margin: "0.4rem 0" }}>
            {impact.exceptions.paused_listings + impact.exceptions.cancelled_reservations}
          </div>
          <div className="muted" style={{ fontSize: "0.82rem" }}>
            Paused: {impact.exceptions.paused_listings} · Cancelled:{" "}
            {impact.exceptions.cancelled_reservations} · Unack Alerts:{" "}
            {impact.exceptions.unacknowledged_alerts}
          </div>
        </div>
      </section>

      <section className="grid-2">
        <div className="card">
          <h3 className="row-gap">
            <BarChart3 size={18} /> Listing Disposition Breakdown
          </h3>
          <p className="muted" style={{ fontSize: "0.85rem" }}>
            Platform status is tracked separately from food status so expired or damaged food is
            never miscounted as diverted.
          </p>
          <table className="clean-table">
            <thead>
              <tr>
                <th>State</th>
                <th>Count</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Total Listings Created</td>
                <td className="mono">{impact.listings_summary.total}</td>
              </tr>
              <tr>
                <td>Active in Matching Pool</td>
                <td className="mono">{impact.listings_summary.active}</td>
              </tr>
              <tr>
                <td>Fully Collected / Diverted</td>
                <td className="mono">{impact.listings_summary.collected}</td>
              </tr>
              <tr>
                <td>Auto-Expired at Deadline</td>
                <td className="mono">{impact.listings_summary.expired}</td>
              </tr>
              <tr>
                <td>Marked Damaged / Unsafe</td>
                <td className="mono">{impact.listings_summary.damaged}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="card">
          <h3 className="row-gap">
            <Activity size={18} /> Immutable Event Audit Stream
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
                    <StatusBadge value={ev.new_food_status || "active"} label={ev.event_type} />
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
