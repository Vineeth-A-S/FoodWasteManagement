import React from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import HomePage from "../pages/HomePage";
import AuthPage from "../features/auth/AuthPage";
import MarketplacePage from "../features/marketplace/MarketplacePage";
import ImpactDashboard from "../features/marketplace/ImpactDashboard";
import YellowTagPage from "../features/yellowTag/YellowTagPage";
import SmartFridgePage from "../features/smartFridge/SmartFridgePage";

export default function AppRouter() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/auth" element={<AuthPage />} />
      <Route path="/marketplace" element={<MarketplacePage />} />
      <Route path="/yellow-tag" element={<YellowTagPage />} />
      <Route path="/smart-fridge" element={<SmartFridgePage />} />
      <Route path="/impact" element={<ImpactDashboard />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
