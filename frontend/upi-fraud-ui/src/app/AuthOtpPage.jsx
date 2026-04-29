"use client";
import { useState } from "react";

const API_BASE = "http://127.0.0.1:8000/api";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?\d{10,15}$/;

function isValidEmail(value) {
  return EMAIL_PATTERN.test(value);
}

async function postJson(path, payload) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    throw new Error(data.error || data.detail || "Request failed");
  }

  return data;
}

function saveSession(data) {
  localStorage.setItem("access_token", data.access);
  localStorage.setItem("refresh_token", data.refresh);
  localStorage.setItem("user_data", JSON.stringify(data.user));
  localStorage.setItem("primary_upi", data.primary_upi || "");
}

export default function AuthOtpPage({ onLoginSuccess }) {
  const [mode, setMode] = useState("login");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpFlow, setOtpFlow] = useState(null);
  const [loginData, setLoginData] = useState({
    username: "",
    password: "",
  });
  const [registerData, setRegisterData] = useState({
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
    full_name: "",
    phone_number: "",
    city: "",
    preferred_bank: "ICICI",
  });

  function switchMode(nextMode) {
    setMode(nextMode);
    setOtpFlow(null);
    setOtpCode("");
    setError("");
    setSuccess("");
  }

  function beginOtpStep(type, payload, responseData) {
    setOtpFlow({
      type,
      payload,
      email: responseData.email,
      maskedEmail: responseData.masked_email || responseData.email,
      requestId: responseData.request_id,
    });
    setOtpCode("");
    setSuccess(responseData.message || "OTP sent successfully.");
  }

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
      const data = await postJson("/auth/login/", payload);
      beginOtpStep("login", payload, data);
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
      const data = await postJson("/auth/register/", payload);
      beginOtpStep("register", payload, data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp() {
    const code = otpCode.trim();
    if (!otpFlow) {
      return setError("OTP session not found. Please try again.");
    }

    if (!/^\d{6}$/.test(code)) {
      return setError("Enter the 6-digit OTP sent to your email");
    }

    setLoading(true);
    setError("");

    try {
      const data = await postJson(`/auth/${otpFlow.type}/verify/`, {
        email: otpFlow.email,
        otp: code,
        request_id: otpFlow.requestId,
      });

      saveSession(data);
      setSuccess(data.message || "Verification successful. Redirecting...");
      setTimeout(() => onLoginSuccess(data), 400);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleResendOtp() {
    if (!otpFlow) return;

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const data = await postJson(`/auth/${otpFlow.type}/`, otpFlow.payload);
      beginOtpStep(otpFlow.type, otpFlow.payload, data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  function handleBackToForm() {
    setOtpFlow(null);
    setOtpCode("");
    setError("");
    setSuccess("");
  }

  return (
    <div className="min-h-screen bg-[var(--background)] flex items-center justify-center font-sans selection:bg-[var(--accent)]/20 antialiased">
      <div className="w-full max-w-md px-8 animate-fade-in">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-sm mb-6">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="1.5">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
          </div>
          <h1 className="text-4xl font-serif text-[var(--foreground)] tracking-tight mb-2">
            PayGuard
          </h1>
          <p className="text-sm text-[var(--muted-foreground)]">
            Secure UPI Banking Platform
          </p>
        </div>

        <div className="flex bg-[var(--muted)] rounded-lg p-1 mb-6">
          <button
            onClick={() => switchMode("login")}
            className={`flex-1 py-2.5 text-sm font-semibold rounded-md transition-all ${
              mode === "login"
                ? "bg-[var(--card)] text-[var(--foreground)] shadow-sm"
                : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            }`}
          >
            Login
          </button>
          <button
            onClick={() => switchMode("register")}
            className={`flex-1 py-2.5 text-sm font-semibold rounded-md transition-all ${
              mode === "register"
                ? "bg-[var(--card)] text-[var(--foreground)] shadow-sm"
                : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            }`}
          >
            Register
          </button>
        </div>

        <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-8 shadow-xl shadow-black/5">
          {error && (
            <div className="bg-[var(--danger)]/5 border border-[var(--danger)]/10 rounded-md p-4 text-[var(--danger)] text-sm mb-6 flex items-center gap-3">
              <span className="shrink-0 font-bold">!</span>
              <p className="font-medium">{error}</p>
            </div>
          )}

          {success && (
            <div className="bg-[var(--success)]/5 border border-[var(--success)]/10 rounded-md p-4 text-[var(--success)] text-sm mb-6 flex items-center gap-3">
              <span className="shrink-0 font-bold">OK</span>
              <p className="font-medium">{success}</p>
            </div>
          )}

          {otpFlow ? (
            <div className="space-y-5">
              <div className="space-y-2">
                <p className="text-sm font-semibold text-[var(--foreground)]">
                  Email OTP Verification
                </p>
                <p className="text-sm text-[var(--muted-foreground)]">
                  We sent a 6-digit OTP to {otpFlow.maskedEmail}. Complete verification to continue.
                </p>
                <p className="text-xs text-[var(--muted-foreground)]">
                  If it does not appear in the inbox, check Spam or Promotions once and then use Resend OTP.
                </p>
              </div>

              <div>
                <label className="text-xs text-[var(--muted-foreground)] font-semibold mb-2 block">OTP Code</label>
                <input
                  className="w-full bg-[var(--muted)]/30 border border-[var(--border)] rounded-md px-4 py-3 text-[var(--foreground)] text-sm tracking-[0.3em] outline-none focus:border-[var(--accent)]/50 focus:bg-white transition-all"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="123456"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                  onKeyDown={(e) => e.key === "Enter" && handleVerifyOtp()}
                />
              </div>

              <button
                className="w-full bg-[var(--accent)] text-white hover:bg-[var(--accent-secondary)] font-semibold py-3.5 rounded-md text-sm transition-all shadow-md shadow-[var(--accent)]/10 active:scale-[0.98] disabled:opacity-50"
                onClick={handleVerifyOtp}
                disabled={loading}
              >
                {loading ? "Verifying OTP..." : "Verify OTP"}
              </button>

              <div className="flex gap-3">
                <button
                  className="flex-1 border border-[var(--border)] bg-[var(--muted)]/30 text-[var(--foreground)] font-semibold py-3 rounded-md text-sm transition-all disabled:opacity-50"
                  onClick={handleBackToForm}
                  disabled={loading}
                >
                  Back
                </button>
                <button
                  className="flex-1 border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] font-semibold py-3 rounded-md text-sm transition-all disabled:opacity-50"
                  onClick={handleResendOtp}
                  disabled={loading}
                >
                  Resend OTP
                </button>
              </div>
            </div>
          ) : mode === "login" ? (
            <div className="space-y-5">
              <div>
                <label className="text-xs text-[var(--muted-foreground)] font-semibold mb-2 block">Username or Email</label>
                <input
                  className="w-full bg-[var(--muted)]/30 border border-[var(--border)] rounded-md px-4 py-3 text-[var(--foreground)] text-sm outline-none focus:border-[var(--accent)]/50 focus:bg-white transition-all"
                  type="text"
                  placeholder="Enter username or Gmail/email"
                  value={loginData.username}
                  onChange={(e) => setLoginData({ ...loginData, username: e.target.value })}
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
                  onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
                  onKeyDown={(e) => e.key === "Enter" && handleLogin()}
                />
              </div>

              <button
                className="w-full bg-[var(--accent)] text-white hover:bg-[var(--accent-secondary)] font-semibold py-3.5 rounded-md text-sm transition-all shadow-md shadow-[var(--accent)]/10 active:scale-[0.98] disabled:opacity-50"
                onClick={handleLogin}
                disabled={loading}
              >
                {loading ? "Sending OTP..." : "Login and Send OTP"}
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
                    onChange={(e) => setRegisterData({ ...registerData, username: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-xs text-[var(--muted-foreground)] font-semibold mb-2 block">Full Name</label>
                  <input
                    className="w-full bg-[var(--muted)]/30 border border-[var(--border)] rounded-md px-3 py-2.5 text-[var(--foreground)] text-sm outline-none focus:border-[var(--accent)]/50 focus:bg-white transition-all"
                    type="text"
                    placeholder="John Doe"
                    value={registerData.full_name}
                    onChange={(e) => setRegisterData({ ...registerData, full_name: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-[var(--muted-foreground)] font-semibold mb-2 block">Email</label>
                <input
                  className="w-full bg-[var(--muted)]/30 border border-[var(--border)] rounded-md px-4 py-2.5 text-[var(--foreground)] text-sm outline-none focus:border-[var(--accent)]/50 focus:bg-white transition-all"
                  type="email"
                  placeholder="name@gmail.com"
                  value={registerData.email}
                  onChange={(e) => setRegisterData({ ...registerData, email: e.target.value })}
                />
              </div>

              <div>
                <label className="text-xs text-[var(--muted-foreground)] font-semibold mb-2 block">Phone Number</label>
                <input
                  className="w-full bg-[var(--muted)]/30 border border-[var(--border)] rounded-md px-4 py-2.5 text-[var(--foreground)] text-sm outline-none focus:border-[var(--accent)]/50 focus:bg-white transition-all"
                  type="tel"
                  placeholder="+91 9876543210"
                  value={registerData.phone_number}
                  onChange={(e) => setRegisterData({ ...registerData, phone_number: e.target.value })}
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
                    onChange={(e) => setRegisterData({ ...registerData, city: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-xs text-[var(--muted-foreground)] font-semibold mb-2 block">Bank</label>
                  <select
                    className="w-full bg-[var(--muted)]/30 border border-[var(--border)] rounded-md px-3 py-2.5 text-[var(--foreground)] text-sm outline-none focus:border-[var(--accent)]/50 focus:bg-white transition-all"
                    value={registerData.preferred_bank}
                    onChange={(e) => setRegisterData({ ...registerData, preferred_bank: e.target.value })}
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
                    placeholder="******"
                    value={registerData.password}
                    onChange={(e) => setRegisterData({ ...registerData, password: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-xs text-[var(--muted-foreground)] font-semibold mb-2 block">Confirm</label>
                  <input
                    className="w-full bg-[var(--muted)]/30 border border-[var(--border)] rounded-md px-3 py-2.5 text-[var(--foreground)] text-sm outline-none focus:border-[var(--accent)]/50 focus:bg-white transition-all"
                    type="password"
                    placeholder="******"
                    value={registerData.confirmPassword}
                    onChange={(e) => setRegisterData({ ...registerData, confirmPassword: e.target.value })}
                  />
                </div>
              </div>

              <button
                className="w-full bg-[var(--accent)] text-white hover:bg-[var(--accent-secondary)] font-semibold py-3.5 rounded-md text-sm transition-all shadow-md shadow-[var(--accent)]/10 active:scale-[0.98] disabled:opacity-50 mt-6"
                onClick={handleRegister}
                disabled={loading}
              >
                {loading ? "Sending OTP..." : "Register and Send OTP"}
              </button>
            </div>
          )}
        </div>

        <div className="mt-8 text-center">
          <div className="rule-line mb-4 opacity-30" />
          <p className="text-xs text-[var(--muted-foreground)]">
            Secure | Encrypted | Fraud Protected
          </p>
        </div>
      </div>
    </div>
  );
}
