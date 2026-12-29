import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  ArrowRight,
  Bell,
  MapPin,
  Refrigerator,
  ShieldCheck,
  ShoppingBag,
  Tag,
} from "lucide-react";
import { fetchImpactMetrics } from "../features/marketplace/marketplaceSlice";

export default function HomePage() {
  const dispatch = useDispatch();
  const { impact } = useSelector((state) => state.marketplace);

  useEffect(() => {
    dispatch(fetchImpactMetrics());
  }, [dispatch]);

  return (
    <div>
      <section className="hero-panel">
        <div className="row-between" style={{ alignItems: "flex-start" }}>
          <div style={{ maxWidth: 680 }}>
            <span className="badge badge-yellow" style={{ marginBottom: "0.75rem" }}>
              <MapPin size={12} /> Fresh food within 1–3 km of you
            </span>
            <h1 style={{ fontSize: "2.15rem", color: "#fff" }}>
              Save Fresh Food Nearby Before It Goes to Waste
            </h1>
            <p style={{ fontSize: "1.02rem", marginBottom: "1.25rem" }}>
              Pick up discounted surprise bags from local bakeries and eateries, track
              groceries in your home fridge with helpful reminders, and share unopened
              extras with neighbors or local charities.
            </p>
            <div className="row-gap">
              <Link to="/marketplace" className="btn btn-yellow">
                Browse Nearby Food <ArrowRight size={16} />
              </Link>
              <Link
                to="/yellow-tag"
                className="btn"
                style={{
                  background: "rgba(255,255,255,0.14)",
                  color: "#fff",
                  borderColor: "rgba(255,255,255,0.35)",
                }}
              >
                Shop Deals
              </Link>
              <Link
                to="/smart-fridge"
                className="btn"
                style={{
                  background: "rgba(255,255,255,0.14)",
                  color: "#fff",
                  borderColor: "rgba(255,255,255,0.35)",
                }}
              >
                Open My Fridge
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
                COMMUNITY SO FAR
              </div>
              <div className="kpi-value" style={{ color: "#ffe169" }}>
                {impact.confirmed_diversion_kg} kg
              </div>
              <div style={{ fontSize: "0.85rem", marginBottom: "0.7rem" }}>
                Fresh food saved from the bin
              </div>
              <div className="row-between" style={{ fontSize: "0.82rem" }}>
                <span>Recovered by shops:</span>
                <strong className="mono">{impact.value_recovery_percent}%</strong>
              </div>
              <div className="row-between" style={{ fontSize: "0.82rem", marginTop: "0.25rem" }}>
                <span>Shared or sold:</span>
                <strong className="mono">
                  {impact.listings_summary?.collected ?? 0} bags
                </strong>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="grid-3" style={{ marginBottom: "1.5rem" }}>
        <div className="card">
          <div className="row-between" style={{ marginBottom: "0.6rem" }}>
            <span className="badge badge-green">Nearby Food</span>
            <ShoppingBag size={20} color="var(--primary)" />
          </div>
          <h3>Find Discounted & Free Food</h3>
          <p className="muted">
            See extra fresh food from shops and neighbors close to you, sorted by
            distance and how soon it needs to be picked up. Exact pickup addresses stay
            hidden until you reserve.
          </p>
          <Link to="/marketplace" className="btn btn-primary" style={{ marginTop: "0.5rem" }}>
            Browse Food <ArrowRight size={15} />
          </Link>
        </div>

        <div className="card card-yellow">
          <div className="row-between" style={{ marginBottom: "0.6rem" }}>
            <span className="badge badge-yellow">Yellow Tag Deals</span>
            <Tag size={20} color="#9e6d00" />
          </div>
          <h3>For Bakeries, Cafes & Shops</h3>
          <p className="muted">
            List unsold end-of-day surprise bags in under a minute with allergy and
            storage notes. Pickups close automatically when time runs out to keep food
            safe.
          </p>
          <Link to="/yellow-tag" className="btn btn-yellow" style={{ marginTop: "0.5rem" }}>
            View Deals <ArrowRight size={15} />
          </Link>
        </div>

        <div className="card">
          <div className="row-between" style={{ marginBottom: "0.6rem" }}>
            <span className="badge badge-info">My Fridge</span>
            <Refrigerator size={20} color="var(--info)" />
          </div>
          <h3>Track Groceries at Home</h3>
          <p className="muted">
            Snap a grocery receipt or add items quickly. We remind you about 2 days
            before they might go bad so you can eat them in time or share unopened
            extras nearby.
          </p>
          <Link to="/smart-fridge" className="btn btn-primary" style={{ marginTop: "0.5rem" }}>
            Open My Fridge <ArrowRight size={15} />
          </Link>
        </div>
      </section>

      <section className="grid-3" style={{ marginTop: "1.25rem" }}>
        <div className="card" style={{ boxShadow: "none" }}>
          <Bell size={18} color="var(--urgent)" />
          <h4 style={{ marginTop: "0.4rem" }}>Helpful 2-Day Reminders</h4>
          <p className="muted" style={{ margin: 0 }}>
            Fridge dates are friendly reminders — always check how food looks and smells
            before eating or sharing it.
          </p>
        </div>
        <div className="card" style={{ boxShadow: "none" }}>
          <ShieldCheck size={18} color="var(--primary)" />
          <h4 style={{ marginTop: "0.4rem" }}>Your Privacy Comes First</h4>
          <p className="muted" style={{ margin: 0 }}>
            Home and shop addresses stay private until a pickup is actually reserved, so
            everyone can share safely.
          </p>
        </div>
        <div className="card" style={{ boxShadow: "none" }}>
          <MapPin size={18} color="var(--info)" />
          <h4 style={{ marginTop: "0.4rem" }}>Less Waste, More Sharing</h4>
          <p className="muted" style={{ margin: 0 }}>
            Eat what you buy first, grab local deals next, and pass unopened extras to
            neighbors or charities before they spoil.
          </p>
        </div>
      </section>
    </div>
  );
}
