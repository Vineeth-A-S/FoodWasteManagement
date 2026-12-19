import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { KeyRound, ShieldCheck, UserPlus } from "lucide-react";
import {
  clearAuthError,
  demoLogin,
  fetchDemoAccounts,
  loginUser,
  registerUser,
} from "./authSlice";

export default function AuthPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { demoAccounts, loading, error, user } = useSelector((state) => state.auth);

  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({
    username: "",
    password: "",
    email: "",
    role: "consumer",
    organization_name: "",
    neighborhood: "JP Nagar 2nd Phase",
    address_private: "",
    latitude: 12.9063,
    longitude: 77.5857,
    service_radius_km: 3.0,
  });

  useEffect(() => {
    dispatch(fetchDemoAccounts());
    return () => {
      dispatch(clearAuthError());
    };
  }, [dispatch]);

  const onSubmit = async (e) => {
    e.preventDefault();
    const action =
      mode === "login"
        ? await dispatch(loginUser({ username: form.username, password: form.password }))
        : await dispatch(registerUser(form));
    if (!action.error) {
      navigate("/");
    }
  };

  return (
    <div className="grid-2">
      <div className="card">
        <div className="row-between" style={{ marginBottom: "1rem" }}>
          <h2>{mode === "login" ? "Stakeholder Sign In" : "Register Stakeholder"}</h2>
          <div className="row-gap">
            <button
              type="button"
              className={`btn btn-sm ${mode === "login" ? "btn-primary" : ""}`}
              onClick={() => setMode("login")}
            >
              <KeyRound size={14} /> Login
            </button>
            <button
              type="button"
              className={`btn btn-sm ${mode === "register" ? "btn-primary" : ""}`}
              onClick={() => setMode("register")}
            >
              <UserPlus size={14} /> Register
            </button>
          </div>
        </div>

        {error && (
          <div className="banner banner-error" role="alert">
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={onSubmit}>
          <div className="field">
            <label htmlFor="auth-username">Username</label>
            <input
              id="auth-username"
              className="input"
              required
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
            />
          </div>

          <div className="field">
            <label htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              type="password"
              className="input"
              required
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </div>

          {mode === "register" && (
            <>
              <div className="field">
                <label htmlFor="auth-role">Stakeholder Role</label>
                <select
                  id="auth-role"
                  className="select"
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                >
                  <option value="consumer">Consumer (Reserve Yellow Tag & Surplus)</option>
                  <option value="retailer">Retailer / Bakery / Hotel (Yellow Tag)</option>
                  <option value="household">Household (Smart-Fridge & Surplus)</option>
                  <option value="ngo">NGO / Community Kitchen</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="auth-org">Organization / Display Name</label>
                <input
                  id="auth-org"
                  className="input"
                  placeholder="e.g., Green Leaf Bakery or Home Name"
                  value={form.organization_name}
                  onChange={(e) => setForm({ ...form, organization_name: e.target.value })}
                />
              </div>
              <div className="grid-2" style={{ gap: "0.75rem" }}>
                <div className="field">
                  <label htmlFor="auth-neighborhood">Neighborhood (Public)</label>
                  <input
                    id="auth-neighborhood"
                    className="input"
                    value={form.neighborhood}
                    onChange={(e) => setForm({ ...form, neighborhood: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="auth-radius">Service Radius (km)</label>
                  <input
                    id="auth-radius"
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="5"
                    className="input"
                    value={form.service_radius_km}
                    onChange={(e) =>
                      setForm({ ...form, service_radius_km: Number(e.target.value) })
                    }
                  />
                </div>
              </div>
              <div className="field">
                <label htmlFor="auth-address">Private Pickup Address (Masked until reservation)</label>
                <input
                  id="auth-address"
                  className="input"
                  placeholder="Door/Flat number & street"
                  value={form.address_private}
                  onChange={(e) => setForm({ ...form, address_private: e.target.value })}
                />
              </div>
            </>
          )}

          <button type="submit" className="btn btn-primary" style={{ width: "100%" }} disabled={loading}>
            {loading ? "Authenticating..." : mode === "login" ? "Sign In with JWT" : "Create Account"}
          </button>
        </form>
      </div>

      <div className="card">
        <h3>Quick Demo Stakeholder Login</h3>
        <p className="muted">
          Use these pre-seeded Bengaluru pilot accounts (password <span className="mono">demo1234</span>)
          to experience every stakeholder workflow.
        </p>

        <div style={{ display: "flex", flexDirection: "column", gap: "0.7rem" }}>
          {demoAccounts.map((acc) => (
            <div
              key={acc.id}
              className="row-between"
              style={{
                padding: "0.85rem",
                borderRadius: 12,
                border: "1px solid var(--border)",
                background: user?.username === acc.username ? "var(--primary-soft)" : "var(--surface-alt)",
              }}
            >
              <div>
                <div className="row-gap">
                  <strong>{acc.display_name}</strong>
                  <span className="badge badge-green">{acc.role}</span>
                  {acc.verified && <ShieldCheck size={14} color="var(--success)" />}
                </div>
                <div className="muted" style={{ fontSize: "0.82rem" }}>
                  @{acc.username} · {acc.neighborhood} · Radius {acc.service_radius_km} km
                </div>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={async () => {
                  const res = await dispatch(demoLogin(acc.username));
                  if (!res.error) navigate("/");
                }}
              >
                Use Role
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
