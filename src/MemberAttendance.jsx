import React, { useState } from "react";
import { supabase, supabaseReady } from "./supabase";

export default function MemberAttendance() {
  const params = new URLSearchParams(window.location.search);
  const token = params.get("gym") || params.get("attendance");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submitAttendance(e) {
    e.preventDefault();
    setMessage("");

    if (!supabaseReady) {
      setMessage("Attendance service is unavailable. Please contact reception.");
      return;
    }
    if (!token) {
      setMessage("This gym QR link is incomplete. Please scan the gym QR again.");
      return;
    }
    if (!/^[0-9]{10}$/.test(phone)) {
      setMessage("Enter your 10-digit registered mobile number.");
      return;
    }

    setBusy(true);
    try {
      const { data, error } = await supabase.rpc("member_mark_present", {
        p_registration_token: token,
        p_phone: phone
      });
      if (error) throw error;
      setMessage(typeof data === "string" ? data : "You are marked present. Have a great workout!");
      setPhone("");
    } catch (error) {
      if (error.message?.includes("No member found")) {
        window.location.href = `/?register=${encodeURIComponent(token)}&phone=${encodeURIComponent(phone)}`;
        return;
      }
      setMessage(error.message || "Unable to mark attendance. Please contact reception.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main style={styles.page}>
      <section style={styles.card}>
        <div style={styles.brand}>FITNESS HUB</div>
        <div style={styles.subBrand}>GYM & CARDIO</div>
        <h1 style={styles.heading}>Welcome to FITNESS HUB</h1>
        <p style={styles.note}>Enter your mobile number. If you are already registered, your attendance will be marked. New visitors will be taken to registration.</p>
        <form onSubmit={submitAttendance} style={styles.form}>
          <label style={styles.label}>
            Mobile number
            <input
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              maxLength={10}
              value={phone}
              onChange={e => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
              placeholder="Enter your 10-digit mobile number"
              required
              style={styles.input}
            />
          </label>
          <button type="submit" disabled={busy} style={styles.button}>
            {busy ? "Please wait..." : "MARK ME PRESENT"}
          </button>
        </form>
        {message && <p role="status" style={styles.message}>{message}</p>}
        <button type="button" onClick={() => { window.location.href = `/?gym=${encodeURIComponent(token || "")}`; }} style={styles.back}>
          Back
        </button>
      </section>
    </main>
  );
}

const styles = {
  page: { minHeight: "100vh", background: "#101113", color: "#f3efe7", display: "grid", placeItems: "center", padding: 20, fontFamily: "Arial, sans-serif" },
  card: { width: "100%", maxWidth: 440, boxSizing: "border-box", background: "#1d1e20", border: "1px solid #80683e", borderRadius: 18, padding: 28 },
  brand: { color: "#d8bb80", fontSize: 26, fontWeight: 800, letterSpacing: 2, textAlign: "center" },
  subBrand: { color: "#aaa69d", fontSize: 11, letterSpacing: 4, textAlign: "center", marginTop: 7 },
  heading: { textAlign: "center", marginTop: 28, marginBottom: 8, fontSize: 24 },
  note: { color: "#aaa69d", textAlign: "center", lineHeight: 1.6, fontSize: 14 },
  form: { display: "grid", gap: 18, marginTop: 24 },
  label: { display: "grid", gap: 9, color: "#c9c3b7", fontSize: 14 },
  input: { width: "100%", boxSizing: "border-box", padding: 15, borderRadius: 9, border: "1px solid #514b40", background: "#101113", color: "#fff", fontSize: 17 },
  button: { background: "#c6a66b", color: "#171615", border: 0, borderRadius: 9, padding: 16, fontWeight: 800, fontSize: 15, cursor: "pointer" },
  message: { marginTop: 20, padding: 13, borderRadius: 9, background: "#292820", color: "#e4c98f", textAlign: "center", lineHeight: 1.5 },
  back: { display: "block", margin: "18px auto 0", color: "#c6a66b", background: "transparent", border: 0, padding: 10, cursor: "pointer" }
};
