import React from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  BarChart3,
  Contrast,
  Leaf,
  LogIn,
  LogOut,
  Refrigerator,
  ShoppingBag,
  Tag,
  WifiOff,
} from "lucide-react";
import { logout } from "../../features/auth/authSlice";
import { toggleHighContrast, toggleLowBandwidth } from "../../app/uiSlice";

export default function Navbar() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const { lowBandwidth, highContrast } = useSelector((state) => state.ui);

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <NavLink to="/" className="brand">
          <span className="brand-mark" aria-hidden="true">
            <Leaf size={18} />
          </span>
          <span>HarvestLoop</span>
        </NavLink>

        <nav className="nav-links" aria-label="Main navigation">
          <NavLink to="/marketplace" className="nav-link">
            <ShoppingBag size={16} /> Surplus Marketplace
          </NavLink>
          <NavLink to="/yellow-tag" className="nav-link">
            <Tag size={16} /> Yellow Tag Retailer
          </NavLink>
          <NavLink to="/smart-fridge" className="nav-link">
            <Refrigerator size={16} /> Smart-Fridge
          </NavLink>
          <NavLink to="/impact" className="nav-link">
            <BarChart3 size={16} /> Pilot Impact
          </NavLink>
        </nav>

        <div className="nav-controls">
          <button
            type="button"
            className={`btn btn-sm ${lowBandwidth ? "btn-primary" : ""}`}
            onClick={() => dispatch(toggleLowBandwidth())}
            title="Toggle low-bandwidth text-focused mode"
            aria-pressed={lowBandwidth}
          >
            <WifiOff size={14} /> {lowBandwidth ? "Lite On" : "Lite"}
          </button>
          <button
            type="button"
            className={`btn btn-sm ${highContrast ? "btn-primary" : ""}`}
            onClick={() => dispatch(toggleHighContrast())}
            title="Toggle high-contrast accessibility mode"
            aria-pressed={highContrast}
          >
            <Contrast size={14} />
          </button>

          {user ? (
            <div className="row-gap">
              <span className="badge badge-green">
                {user.display_name} ({user.role})
              </span>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  dispatch(logout());
                  navigate("/auth");
                }}
              >
                <LogOut size={14} /> Sign out
              </button>
            </div>
          ) : (
            <NavLink to="/auth" className="btn btn-primary btn-sm">
              <LogIn size={14} /> Sign in / Switch Role
            </NavLink>
          )}
        </div>
      </div>
    </header>
  );
}
