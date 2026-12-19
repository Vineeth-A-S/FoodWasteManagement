import React, { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  ArrowRight,
  Bell,
  MapPin,
  Refrigerator,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Tag,
  Users,
} from "lucide-react";
import { demoLogin, fetchDemoAccounts } from "../features/auth/authSlice";
import { fetchImpactMetrics } from "../features/marketplace/marketplaceSlice";

export default function HomePage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user, demoAccounts } = useSelector((state) => state.auth);
  const { impact } = useSelector((state) => state.marketplace);

  useEffect(() => {
    dispatch(fetchDemoAccounts());
    dispatch(fetchImpactMetrics());
  }, [dispatch]);

  const handleQuickRole = async (username, targetPath) => {
    await dispatch(demoLogin(username));
    navigate(targetPath);
  };

  return (
    <div>
      <section className="hero-panel">
        <div className="row-between" style={{ alignItems: "flex-start" }}>
          <div style={{ maxWidth: 680 }}>
            <span className="badge badge-yellow" style={{ marginBottom: "0.75rem" }}>
              <MapPin size={12} /> 1–3 km Hyper-Local Redistribution Network
            </span>
            <h1 style={{ fontSize: "2.15rem", color: "#fff" }}>
              Turning Short-Lived Surplus into Timely Neighborhood Recovery
            </h1>
            <p style={{ fontSize: "1.02rem", marginBottom: "1.25rem" }}>
              A unified platform joining organized retail ("Yellow Tag" bundles), household
              Smart-Fridge OCR tracking with 48-hour reminders, and geofenced surplus
              matching for both discounted sale and verified donation.
            </p>
            <div className="row-gap">
              <Link to="/marketplace" className="btn btn-yellow">
                Explore Surplus Marketplace <ArrowRight size={16} />
              </Link>
              <Link
                to="/yellow-tag"
                className="btn"
                style={{ background: "rgba(255,255,255,0.14)", color: "#fff", borderColor: "rgba(255,255,255,0.35)" }}
              >
                Retailer Yellow Tag Console
              </Link>
              <Link
                to="/smart-fridge"
                className="btn"
                style={{ background: "rgba(255,255,255,0.14)", color: "#fff", borderColor: "rgba(255,255,255,0.35)" }}
              >
                Household Smart-Fridge
              </Link>
            </div>
          </div>

          {impact && (
            <div
              style={{
                background: "rgba(255,255,255,0.12)",
                border: "1px solid rgba(255,255,255,0.22)",
                borderRadius: 14,
                padding: "1.1rem",
                minWidth: 250,
              }}
            >
              <div style={{ fontSize: "0.8rem", opacity: 0.85, marginBottom: "0.35rem" }}>
                LIVE PILOT METRICS
              </div>
              <div className="kpi-value" style={{ color: "#ffe169" }}>
                {impact.confirmed_diversion_kg} kg
              </div>
              <div style={{ fontSize: "0.85rem", marginBottom: "0.7rem" }}>
                Confirmed edible diversion (Sold + Donated)
              </div>
              <div className="row-between" style={{ fontSize: "0.82rem" }}>
                <span>Value recovery:</span>
                <strong className="mono">{impact.value_recovery_percent}%</strong>
              </div>
              <div className="row-between" style={{ fontSize: "0.82rem", marginTop: "0.25rem" }}>
                <span>Alert latency (median):</span>
                <strong className="mono">{impact.alert_latency_median_s}s</strong>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="grid-3" style={{ marginBottom: "1.5rem" }}>
        <div className="card">
          <div className="row-between" style={{ marginBottom: "0.6rem" }}>
            <span className="badge badge-green">Module 1</span>
            <ShoppingBag size={20} color="var(--primary)" />
          </div>
          <h3>Surplus Marketplace & Household Waste</h3>
          <p className="muted">
            Haversine geofencing (1–3 km) and multi-factor ranking{" "}
            <span className="mono">S_ij = α(1-d/d_max) + β(1-τ/τ_max) + γC_ij</span>{" "}
            match short-lived food across sale and donation routes while masking private
            addresses until reservation.
          </p>
          <Link to="/marketplace" className="btn btn-primary" style={{ marginTop: "0.5rem" }}>
            Open Marketplace <ArrowRight size={15} />
          </Link>
        </div>

        <div className="card card-yellow">
          <div className="row-between" style={{ marginBottom: "0.6rem" }}>
            <span className="badge badge-yellow">Module 2</span>
            <Tag size={20} color="#9e6d00" />
          </div>
          <h3>Yellow Tag Retailer Module</h3>
          <p className="muted">
            Retailers, bakeries, hotels, and restaurants publish Magic-Bag bundles with
            mandatory allergens and storage notes. Listings auto-close at collection
            deadlines and block unsafe deadline extensions.
          </p>
          <Link to="/yellow-tag" className="btn btn-yellow" style={{ marginTop: "0.5rem" }}>
            Open Retailer Console <ArrowRight size={15} />
          </Link>
        </div>

        <div className="card">
          <div className="row-between" style={{ marginBottom: "0.6rem" }}>
            <span className="badge badge-info">Module 3</span>
            <Refrigerator size={20} color="var(--info)" />
          </div>
          <h3>Household Smart-Fridge</h3>
          <p className="muted">
            Receipt & label preprocessing (orientation, crop, contrast) + assistive OCR
            drafts with human confirmation, shelf-life lookup, 48-hour expiry reminders,
            and one-click household surplus donation.
          </p>
          <Link to="/smart-fridge" className="btn btn-primary" style={{ marginTop: "0.5rem" }}>
            Open Smart-Fridge <ArrowRight size={15} />
          </Link>
        </div>
      </section>

      <section className="card">
        <div className="row-between" style={{ marginBottom: "0.85rem" }}>
          <div>
            <h3>
              <Users size={18} style={{ verticalAlign: "text-bottom", marginRight: 6 }} />
              Instant Stakeholder Switcher (Demo Pilot Accounts)
            </h3>
            <p className="muted" style={{ margin: 0 }}>
              {user
                ? `Signed in as ${user.display_name} (${user.role}). Switch roles anytime to test end-to-end workflows.`
                : "Select a stakeholder role below for one-click JWT sign-in and guided module launch."}
            </p>
          </div>
          <Link to="/auth" className="btn btn-sm">
            Custom Login / Register
          </Link>
        </div>

        <div className="grid-4">
          {demoAccounts.map((acc) => {
            const routeTarget =
              acc.role === "retailer"
                ? "/yellow-tag"
                : acc.role === "household"
                ? "/smart-fridge"
                : acc.role === "admin"
                ? "/impact"
                : "/marketplace";
            const isActive = user?.username === acc.username;
            return (
              <div
                key={acc.id}
                className="card"
                style={{
                  boxShadow: "none",
                  background: isActive ? "var(--primary-soft)" : "var(--surface-alt)",
                  padding: "0.95rem",
                }}
              >
                <div className="row-between" style={{ marginBottom: "0.35rem" }}>
                  <span className="badge badge-green">{acc.role}</span>
                  {acc.verified && <ShieldCheck size={15} color="var(--success)" />}
                </div>
                <strong style={{ display: "block", marginBottom: "0.2rem" }}>
                  {acc.display_name}
                </strong>
                <div className="muted" style={{ fontSize: "0.8rem", marginBottom: "0.65rem" }}>
                  {acc.neighborhood} · {acc.service_radius_km} km
                </div>
                <button
                  type="button"
                  className={`btn btn-sm ${isActive ? "btn-primary" : ""}`}
                  style={{ width: "100%" }}
                  onClick={() => handleQuickRole(acc.username, routeTarget)}
                >
                  <Sparkles size={13} /> {isActive ? "Active Session" : `Enter as ${acc.role}`}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <section className="grid-3" style={{ marginTop: "1.25rem" }}>
        <div className="card" style={{ boxShadow: "none" }}>
          <Bell size={18} color="var(--urgent)" />
          <h4 style={{ marginTop: "0.4rem" }}>48-Hour Reminder Lead</h4>
          <p className="muted" style={{ margin: 0 }}>
            Smart-Fridge dates are assistive reminders rather than food-safety guarantees,
            prompting users to consume, monitor, discard, or donate sealed surplus.
          </p>
        </div>
        <div className="card" style={{ boxShadow: "none" }}>
          <ShieldCheck size={18} color="var(--primary)" />
          <h4 style={{ marginTop: "0.4rem" }}>Privacy & Immutable Events</h4>
          <p className="muted" style={{ margin: 0 }}>
            Home & store coordinates stay masked until reservation. Every publish, reserve,
            cancel, collection, or expiry creates an immutable audit event.
          </p>
        </div>
        <div className="card" style={{ boxShadow: "none" }}>
          <MapPin size={18} color="var(--info)" />
          <h4 style={{ marginTop: "0.4rem" }}>Food-Waste Hierarchy</h4>
          <p className="muted" style={{ margin: 0 }}>
            Prevention first, then hyper-local discounted sale or donation—distinguishing
            confirmed diversion from cancellation or spoilage.
          </p>
        </div>
      </section>
    </div>
  );
}
