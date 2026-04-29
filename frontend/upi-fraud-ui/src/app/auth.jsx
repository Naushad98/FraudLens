"use client";
import { useState } from "react";

const API_BASE = "http://127.0.0.1:8000/api";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?\d{10,15}$/;

function isValidEmail(value) {
  return EMAIL_PATTERN.test(value);
}

export default function AuthPage({ onLoginSuccess }) {
  const [mode, setMode] = useState("login"); // "login" | "register"
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Login form data
  const [loginData, setLoginData] = useState({
    username: "",
    password: ""
  });

  // Register form data
  const [registerData, setRegisterData] = useState({
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
    full_name: "",
    phone_number: "",
    city: "",
    preferred_bank: "ICICI"
  });

  async function handleLogin() {
    const identifier = loginData.username.trim();
    const password = loginData.password;

    if (!identifier || !password) {
      return setError("Username or email and password are required");
    }

    if (identifier.includes("@") && !isValidEmail(identifier)) {
      return setError("Enter a valid Gmail or email address");
    }

    setLoading(true);
    setError("");
    setSuccess("");
    
    try {
      const payload = {
        username: identifier,
        password,
      };

      const res = await fetch(`${API_BASE}/auth/login/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Login failed");
      
      // Store tokens and user data
      localStorage.setItem("access_token", data.access);
      localStorage.setItem("refresh_token", data.refresh);
      localStorage.setItem("user_data", JSON.stringify(data.user));
      localStorage.setItem("primary_upi", data.primary_upi || "");
      
      setSuccess("Login successful! Redirecting...");
      setTimeout(() => onLoginSuccess(data), 800);
      
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister() {
    const payload = {
      ...registerData,
      username: registerData.username.trim(),
      email: registerData.email.trim().toLowerCase(),
      full_name: registerData.full_name.trim(),
      phone_number: registerData.phone_number.replace(/\s+/g, ""),
      city: registerData.city.trim(),
    };

    // Validation
    const required = ["username", "email", "password", "full_name", "phone_number"];
    for (const field of required) {
      if (!payload[field]) {
        return setError(`${field.replace("_", " ")} is required`);
      }
    }

    if (!isValidEmail(payload.email)) {
      return setError("Enter a valid Gmail or email address");
    }

    if (!PHONE_PATTERN.test(payload.phone_number)) {
      return setError("Enter a valid phone number");
    }

    if (payload.password !== registerData.confirmPassword) {
      return setError("Passwords do not match");
    }

    if (payload.password.length < 6) {
      return setError("Password must be at least 6 characters");
    }

    setLoading(true);
    setError("");
    setSuccess("");
    
    try {
      const res = await fetch(`${API_BASE}/auth/register/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Registration failed");
      
      // Store tokens and user data
      localStorage.setItem("access_token", data.access);
      localStorage.setItem("refresh_token", data.refresh);
      localStorage.setItem("user_data", JSON.stringify(data.user));
      localStorage.setItem("primary_upi", data.primary_upi || "");
      
      setSuccess("Account created successfully! Redirecting...");
      setTimeout(() => onLoginSuccess(data), 800);
      
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--background)] flex items-center justify-center font-sans selection:bg-[var(--accent)]/20 antialiased">
      <div className="w-full max-w-md px-8 animate-fade-in">
        
        {/* Logo / Branding */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-sm mb-6">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="1.5">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
            </svg>
          </div>
          <h1 className="text-4xl font-serif text-[var(--foreground)] tracking-tight mb-2">
            FraudLens
          </h1>
          <p className="text-sm text-[var(--muted-foreground)]">
            Secure UPI Banking Platform
          </p>
        </div>

        {/* Mode Toggle */}
        <div className="flex bg-[var(--muted)] rounded-lg p-1 mb-6">
          <button
            onClick={() => { setMode("login"); setError(""); setSuccess(""); }}
            className={`flex-1 py-2.5 text-sm font-semibold rounded-md transition-all ${
              mode === "login" 
                ? "bg-[var(--card)] text-[var(--foreground)] shadow-sm" 
                : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            }`}
          >
            Login
          </button>
          <button
            onClick={() => { setMode("register"); setError(""); setSuccess(""); }}
            className={`flex-1 py-2.5 text-sm font-semibold rounded-md transition-all ${
              mode === "register" 
                ? "bg-[var(--card)] text-[var(--foreground)] shadow-sm" 
                : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            }`}
          >
            Register
          </button>
        </div>

        {/* Auth Card */}
        <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-8 shadow-xl shadow-black/5">
          
          {error && (
            <div className="bg-[var(--danger)]/5 border border-[var(--danger)]/10 rounded-md p-4 text-[var(--danger)] text-sm mb-6 flex items-center gap-3">
              <span className="shrink-0 font-bold">!</span>
              <p className="font-medium">{error}</p>
            </div>
          )}
          
          {success && (
            <div className="bg-[var(--success)]/5 border border-[var(--success)]/10 rounded-md p-4 text-[var(--success)] text-sm mb-6 flex items-center gap-3">
              <span className="shrink-0 font-bold">✓</span>
              <p className="font-medium">{success}</p>
            </div>
          )}

          {mode === "login" ? (
            <div className="space-y-5">
              <div>
                <label className="text-xs text-[var(--muted-foreground)] font-semibold mb-2 block">Username or Email</label>
                <input
                  className="w-full bg-[var(--muted)]/30 border border-[var(--border)] rounded-md px-4 py-3 text-[var(--foreground)] text-sm outline-none focus:border-[var(--accent)]/50 focus:bg-white transition-all"
                  type="text"
                  placeholder="Enter username or email"
                  value={loginData.username}
                  onChange={(e) => setLoginData({...loginData, username: e.target.value})}
                  onKeyDown={(e) => e.key === "Enter" && handleLogin()}
                />
              </div>
              
              <div>
                <label className="text-xs text-[var(--muted-foreground)] font-semibold mb-2 block">Password</label>
                <input
                  className="w-full bg-[var(--muted)]/30 border border-[var(--border)] rounded-md px-4 py-3 text-[var(--foreground)] text-sm outline-none focus:border-[var(--accent)]/50 focus:bg-white transition-all"
                  type="password"
                  placeholder="Enter password"
                  value={loginData.password}
                  onChange={(e) => setLoginData({...loginData, password: e.target.value})}
                  onKeyDown={(e) => e.key === "Enter" && handleLogin()}
                />
              </div>
              
              <button 
                className="w-full bg-[var(--accent)] text-white hover:bg-[var(--accent-secondary)] font-semibold py-3.5 rounded-md text-sm transition-all shadow-md shadow-[var(--accent)]/10 active:scale-[0.98] disabled:opacity-50"
                onClick={handleLogin} 
                disabled={loading}
              >
                {loading ? "Signing In..." : "Sign In"}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-[var(--muted-foreground)] font-semibold mb-2 block">Username</label>
                  <input
                    className="w-full bg-[var(--muted)]/30 border border-[var(--border)] rounded-md px-3 py-2.5 text-[var(--foreground)] text-sm outline-none focus:border-[var(--accent)]/50 focus:bg-white transition-all"
                    type="text"
                    placeholder="username"
                    value={registerData.username}
                    onChange={(e) => setRegisterData({...registerData, username: e.target.value})}
                  />
                </div>
                <div>
                  <label className="text-xs text-[var(--muted-foreground)] font-semibold mb-2 block">Full Name</label>
                  <input
                    className="w-full bg-[var(--muted)]/30 border border-[var(--border)] rounded-md px-3 py-2.5 text-[var(--foreground)] text-sm outline-none focus:border-[var(--accent)]/50 focus:bg-white transition-all"
                    type="text"
                    placeholder="John Doe"
                    value={registerData.full_name}
                    onChange={(e) => setRegisterData({...registerData, full_name: e.target.value})}
                  />
                </div>
              </div>
              
              <div>
                <label className="text-xs text-[var(--muted-foreground)] font-semibold mb-2 block">Email</label>
                <input
                  className="w-full bg-[var(--muted)]/30 border border-[var(--border)] rounded-md px-4 py-2.5 text-[var(--foreground)] text-sm outline-none focus:border-[var(--accent)]/50 focus:bg-white transition-all"
                  type="email"
                  placeholder="john@example.com"
                  value={registerData.email}
                  onChange={(e) => setRegisterData({...registerData, email: e.target.value})}
                />
              </div>
              
              <div>
                <label className="text-xs text-[var(--muted-foreground)] font-semibold mb-2 block">Phone Number</label>
                <input
                  className="w-full bg-[var(--muted)]/30 border border-[var(--border)] rounded-md px-4 py-2.5 text-[var(--foreground)] text-sm outline-none focus:border-[var(--accent)]/50 focus:bg-white transition-all"
                  type="tel"
                  placeholder="+91 9876543210"
                  value={registerData.phone_number}
                  onChange={(e) => setRegisterData({...registerData, phone_number: e.target.value})}
                />
              </div>
              
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-[var(--muted-foreground)] font-semibold mb-2 block">City</label>
                  <input
                    className="w-full bg-[var(--muted)]/30 border border-[var(--border)] rounded-md px-3 py-2.5 text-[var(--foreground)] text-sm outline-none focus:border-[var(--accent)]/50 focus:bg-white transition-all"
                    type="text"
                    placeholder="Mumbai"
                    value={registerData.city}
                    onChange={(e) => setRegisterData({...registerData, city: e.target.value})}
                  />
                </div>
                <div>
                  <label className="text-xs text-[var(--muted-foreground)] font-semibold mb-2 block">Bank</label>
                  <select
                    className="w-full bg-[var(--muted)]/30 border border-[var(--border)] rounded-md px-3 py-2.5 text-[var(--foreground)] text-sm outline-none focus:border-[var(--accent)]/50 focus:bg-white transition-all"
                    value={registerData.preferred_bank}
                    onChange={(e) => setRegisterData({...registerData, preferred_bank: e.target.value})}
                  >
                    <option value="ICICI">ICICI Bank</option>
                    <option value="HDFC">HDFC Bank</option>
                    <option value="SBI">SBI</option>
                    <option value="AXIS">Axis Bank</option>
                    <option value="PAYTM">Paytm Bank</option>
                    <option value="KOTAK">Kotak Bank</option>
                  </select>
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-[var(--muted-foreground)] font-semibold mb-2 block">Password</label>
                  <input
                    className="w-full bg-[var(--muted)]/30 border border-[var(--border)] rounded-md px-3 py-2.5 text-[var(--foreground)] text-sm outline-none focus:border-[var(--accent)]/50 focus:bg-white transition-all"
                    type="password"
                    placeholder="••••••"
                    value={registerData.password}
                    onChange={(e) => setRegisterData({...registerData, password: e.target.value})}
                  />
                </div>
                <div>
                  <label className="text-xs text-[var(--muted-foreground)] font-semibold mb-2 block">Confirm</label>
                  <input
                    className="w-full bg-[var(--muted)]/30 border border-[var(--border)] rounded-md px-3 py-2.5 text-[var(--foreground)] text-sm outline-none focus:border-[var(--accent)]/50 focus:bg-white transition-all"
                    type="password"
                    placeholder="••••••"
                    value={registerData.confirmPassword}
                    onChange={(e) => setRegisterData({...registerData, confirmPassword: e.target.value})}
                  />
                </div>
              </div>
              
              <button 
                className="w-full bg-[var(--accent)] text-white hover:bg-[var(--accent-secondary)] font-semibold py-3.5 rounded-md text-sm transition-all shadow-md shadow-[var(--accent)]/10 active:scale-[0.98] disabled:opacity-50 mt-6"
                onClick={handleRegister} 
                disabled={loading}
              >
                {loading ? "Creating Account..." : "Create Account"}
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="mt-8 text-center">
          <div className="rule-line mb-4 opacity-30" />
          <p className="text-xs text-[var(--muted-foreground)]">
            Secure • Encrypted • Fraud Protected
          </p>
        </div>

      </div>
    </div>
  );
}
