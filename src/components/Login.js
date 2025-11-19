// src/components/Login.js
import React, { useState } from "react";
import { loginWithCard, createUser, getUser } from "../services/bankService";

function Login({ onLoginSuccess }) {
  const [isRegister, setIsRegister] = useState(false);
  const [cardNumber, setCardNumber] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");

    try {
      const user = await loginWithCard(cardNumber.trim(), password.trim());
      onLoginSuccess(user);
    } catch (err) {
      setError(err.message || "Login failed");
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    try {
      if (!name.trim()) throw new Error("Please enter your full name.");
      if (!cardNumber.trim()) throw new Error("Card number is required.");
      if (!password) throw new Error("Password is required.");
      if (password !== confirmPassword) throw new Error("Passwords do not match.");

      // create user with initial balance of 1000
      await createUser({ cardNumber: cardNumber.trim(), name: name.trim(), password: password.trim(), balance: 1000 });
      // retrieve the user to pass to onLoginSuccess
      const user = await getUser(cardNumber.trim());
      onLoginSuccess(user);
    } catch (err) {
      setError(err.message || "Registration failed");
    }
  };

  return (
    <div className="login-container">
      <div className="login-grid">
        <div className="login-side">
          <div className="login-avatar" aria-hidden>
            <svg width="56" height="56" viewBox="0 0 56 56" fill="none" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <linearGradient id="g1" x1="0" x2="1">
                  <stop offset="0" stopColor="#f7b6d2" />
                  <stop offset="1" stopColor="#a18cd1" />
                </linearGradient>
              </defs>
              <rect width="56" height="56" rx="12" fill="url(#g1)" />
              <circle cx="28" cy="22" r="9" fill="#fff" fillOpacity="0.08" />
              <rect x="14" y="36" width="28" height="8" rx="4" fill="#fff" fillOpacity="0.06" />
            </svg>
          </div>
          <h1>Bank & Invest</h1>
          <p className="login-sub">Secure demo banking + micro-investing</p>
        </div>

        <div className="login-form-container">
          <form onSubmit={isRegister ? handleRegister : handleLogin} className="login-form">
            {isRegister && (
              <label>
                Full Name
                <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your full name" />
              </label>
            )}

            <label>
              Card Number
              <input
                type="text"
                value={cardNumber}
                onChange={(e) => setCardNumber(e.target.value)}
                placeholder="Enter card number"
              />
            </label>

            <label>
              Password / PIN
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
              />
            </label>

            {isRegister && (
              <label>
                Confirm Password
                <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Confirm password" />
              </label>
            )}

            {error && <p className="error">{error}</p>}

            <button type="submit">{isRegister ? 'Register & Sign in' : 'Login'}</button>
          </form>

          <p className="hint small-hint">
            {isRegister ? (
              <span>Already have an account? <button type="button" className="link-btn" onClick={() => setIsRegister(false)}>Sign in</button></span>
            ) : (
              <span>New here? <button type="button" className="link-btn" onClick={() => setIsRegister(true)}>Create account</button></span>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}

export default Login;