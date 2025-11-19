// src/App.js
import React, { useState, useEffect } from "react";
import Login from "./components/Login";
import Dashboard from "./components/Dashboard";
import Portfolio from "./components/Portfolio";
import { startPriceUpdates, stopPriceUpdates } from "./services/priceService";
import "./App.css";

function App() {
  const [user, setUser] = useState(null);
  const [view, setView] = useState("dashboard");

  useEffect(() => {
    // start global price updates
    startPriceUpdates(2000);
    return () => stopPriceUpdates();
  }, []);

  // restore user from localStorage so refresh doesn't log out
  useEffect(() => {
    try {
      const raw = localStorage.getItem("mi_user");
      if (raw) {
        const parsed = JSON.parse(raw);
        setUser(parsed);
      }
    } catch (e) {
      // ignore parse errors
    }
  }, []);

  // persist user to localStorage when it changes
  useEffect(() => {
    try {
      if (user) {
        localStorage.setItem("mi_user", JSON.stringify(user));
      } else {
        localStorage.removeItem("mi_user");
      }
    } catch (e) {
      // ignore
    }
  }, [user]);

  const openLogin = () => {
    // if a user is logged in, clear them first to allow switching accounts
    setUser(null);
    setView("login");
  };

  const handleLoginSuccess = (u) => {
    // avoid persisting sensitive fields like password
    const safe = { ...u };
    if (safe.password) delete safe.password;
    setUser(safe);
    setView("dashboard");
  };

  return (
    <div className="app-root">
      <div className="app-container">
        <header className="app-header">
          <div className="app-title">MicroInvest</div>
          <div className="header-actions">
            <button className="login-btn" onClick={openLogin}>Login</button>
          </div>
        </header>

        {view === "login" || !user ? (
          <Login onLoginSuccess={handleLoginSuccess} />
        ) : view === "dashboard" ? (
          <Dashboard user={user} setUser={setUser} setView={setView} />
        ) : (
          <Portfolio user={user} setUser={setUser} setView={setView} />
        )}
      </div>
    </div>
  );
}

export default App;