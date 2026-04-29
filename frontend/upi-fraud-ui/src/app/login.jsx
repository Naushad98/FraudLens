"use client";
import { useState } from "react";

const API_BASE = "http://127.0.0.1:8000/api";

export default function Login({ onLoginSuccess }) {
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState("email"); // "email" | "otp"
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSendOTP() {
    if (!email) return setError("Email address is required");
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/auth/send-otp/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send OTP");
      setSuccess(`Verification code sent to ${email}`);
      setStep("otp");
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOTP() {
    if (!otp) return setError("Verification code is required");
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/auth/verify-otp/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Invalid verification code");
      
      localStorage.setItem("access_token", data.access);
      localStorage.setItem("refresh_token", data.refresh);
      localStorage.setItem("user_email", data.email);
      setSuccess("Authenticated. Redirecting...");
      setTimeout(() => onLoginSuccess(data), 800);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--background)] flex items-center justify-center font-sans selection:bg-[var(--accent)]/20 antialiased">
      <div className="w-full max-w-sm px-8 animate-fade-in">
        
        {/* Logo / Branding - Serif Editorial Style */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-[var(--card)] border border-[var(--border)] shadow-sm mb-8">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="1.5">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
            </svg>
          </div>
          <h1 className="text-4xl font-serif text-[var(--foreground)] tracking-tight">
            FraudLens
          </h1>
          <p className="text-[10px] text-[var(--muted-foreground)] uppercase tracking-[0.2em] font-bold mt-4">
            Security Intelligence Terminal
          </p>
        </div>

        {/* Login Card - Clean & Literary */}
        <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-10 shadow-xl shadow-black/5 relative overflow-hidden">
          
          {error && (
            <div className="bg-[var(--danger)]/5 border border-[var(--danger)]/10 rounded-md p-4 text-[var(--danger)] text-xs mb-8 flex items-center gap-3">
              <span className="shrink-0 font-bold">!</span>
              <p className="font-medium">{error}</p>
            </div>
          )}
          {success && (
            <div className="bg-[var(--success)]/5 border border-[var(--success)]/10 rounded-md p-4 text-[var(--success)] text-xs mb-8 flex items-center gap-3">
              <span className="shrink-0 font-bold">✓</span>
              <p className="font-medium">{success}</p>
            </div>
          )}

          {step === "email" ? (
            <div className="space-y-6">
              <div>
                <label className="text-[10px] text-[var(--muted-foreground)] uppercase tracking-[0.15em] font-bold mb-3 block">Corporate Email</label>
                <input
                  className="w-full bg-[var(--muted)]/30 border border-[var(--border)] rounded-md px-5 py-3.5 text-[var(--foreground)] text-sm outline-none focus:border-[var(--accent)]/50 focus:bg-white transition-all placeholder:text-[var(--muted-foreground)]/50"
                  type="email"
                  placeholder="name@sentinel.ai"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSendOTP()}
                />
              </div>
              <button 
                className="w-full bg-[var(--accent)] text-white hover:bg-[var(--accent-secondary)] font-bold py-4 rounded-md text-xs uppercase tracking-widest transition-all shadow-md shadow-[var(--accent)]/10 active:scale-[0.98] disabled:opacity-50"
                onClick={handleSendOTP} 
                disabled={loading}
              >
                {loading ? "Authenticating..." : "Request Access"}
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              <div>
                <label className="text-[10px] text-[var(--muted-foreground)] uppercase tracking-[0.15em] font-bold mb-3 block">Access Token</label>
                <input
                  className="w-full bg-[var(--muted)]/30 border border-[var(--border)] rounded-md px-5 py-5 text-[var(--foreground)] text-3xl text-center font-mono tracking-[0.4em] outline-none focus:border-[var(--accent)]/50 focus:bg-white transition-all placeholder:text-[var(--muted-foreground)]/20"
                  type="text"
                  placeholder="······"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                  onKeyDown={(e) => e.key === "Enter" && handleVerifyOTP()}
                  autoFocus
                />
                <p className="text-[10px] text-[var(--muted-foreground)] mt-4 text-center font-medium">
                  Valid for the next 300 seconds
                </p>
              </div>
              <button 
                className="w-full bg-[var(--accent)] text-white hover:bg-[var(--accent-secondary)] font-bold py-4 rounded-md text-xs uppercase tracking-widest transition-all shadow-md shadow-[var(--accent)]/10 active:scale-[0.98] disabled:opacity-50"
                onClick={handleVerifyOTP} 
                disabled={loading}
              >
                {loading ? "Verifying..." : "Confirm Identity"}
              </button>
              <button 
                className="w-full text-[10px] text-[var(--muted-foreground)] font-bold uppercase tracking-widest hover:text-[var(--foreground)] transition py-2"
                onClick={() => { setStep("email"); setError(""); setSuccess(""); }}
              >
                ← Back to Identifier
              </button>
            </div>
          )}
        </div>

        {/* Footer - Rule line pattern */}
        <div className="mt-16 text-center">
          <div className="rule-line mb-8 opacity-50" />
          <p className="text-[10px] text-[var(--muted-foreground)] uppercase tracking-[0.25em] font-bold">
            Authorized Personnel Only
          </p>
        </div>

      </div>
    </div>
  );
}