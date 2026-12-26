
import React, { useState } from "react";
import { supabase, supabaseReady } from "./supabase";

export default function MemberAttendance() {
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [action, setAction] = useState("checkin");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submitAttendance(e) {
    e.preventDefault();
    setMessage("");

    const gymId = new URLSearchParams(window.location.search).get("gym");

    if (!supabaseReady) {
      setMessage("Attendance service is unavailable.");
      return;
    }

    if (!gymId) {
      setMessage("Gym link is incomplete. Please contact reception.");
      return;
    }

    if (!/^[0-9]{10}$/.test(phone.trim())) {
      setMessage("Enter your 10-digit registered mobile number.");
      return;
    }

    if (!/^[0-9]{4}$/.test(pin)) {
      setMessage("Enter the 4-digit gym PIN.");
      return;
    }

    setBusy(true);

    try {
      const { data, error } = await supabase.rpc(
        "member_mark_attendance",
        {
          p_gym_id: gymId,
          p_phone: phone.trim(),
          p_pin: pin,
          p_action: action
        }
      );

      if (error) throw error;
      setMessage(data || "Attendance updated successfully.");
      setPin("");
    } catch (error) {
      setMessage(error.message || "Unable to update attendance.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main style={{
      minHeight: "100vh",
      background: "#101010",
      color: "#f5f0e7",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: "22px",
      fontFamily: "Arial, sans-serif"
    }}>
      <section style={{
        width: "100%",
        maxWidth: "420px",
        background: "#1b1b1b",
        border: "1px solid #806b42",
        borderRadius: "18px",
        padding: "28px 22px",
        boxSizing: "border-box"
      }}>
        <div style={{ textAlign: "center", marginBottom: "26px" }}>
          <div style={{
            color: "#d8bb80",
            fontSize: "27px",
            fontWeight: "bold",
            letterSpacing: "1px"
          }}>
            FITNESS HUB
          </div>
          <div style={{
            color: "#b9aa8c",
            fontSize: "12px",
            letterSpacing: "3px",
            marginTop: "7px"
          }}>
            GYM & CARDIO
          </div>
          <h2 style={{ marginTop: "25px", marginBottom: "6px" }}>
            Member Attendance
          </h2>
          <p style={{ color: "#aaa", fontSize: "14px" }}>
            Check in or check out at reception
          </p>
        </div>

        <form onSubmit={submitAttendance}>
          <label style={{ display: "block", marginBottom: "8px" }}>
            Registered mobile number
          </label>
          <input
            type="tel"
            inputMode="numeric"
            maxLength="10"
            value={phone}
            onChange={e => setPhone(e.target.value.replace(/\D/g, ""))}
            placeholder="Enter 10-digit mobile number"
            style={inputStyle}
          />

          <label style={{ display: "block", margin: "18px 0 8px" }}>
            Common gym PIN
          </label>
          <input
            type="password"
            inputMode="numeric"
            maxLength="4"
            value={pin}
            onChange={e => setPin(e.target.value.replace(/\D/g, ""))}
            placeholder="Enter 4-digit PIN"
            style={inputStyle}
          />

          <div style={{
            display: "flex",
            gap: "10px",
            marginTop: "22px"
          }}>
            <button
              type="button"
              onClick={() => setAction("checkin")}
              style={action === "checkin" ? activeButton : normalButton}
            >
              Check In
            </button>
            <button
              type="button"
              onClick={() => setAction("checkout")}
              style={action === "checkout" ? activeButton : normalButton}
            >
              Check Out
            </button>
          </div>

          <button
            type="submit"
            disabled={busy}
            style={{
              ...activeButton,
              width: "100%",
              marginTop: "18px",
              padding: "15px",
              opacity: busy ? 0.6 : 1
            }}
          >
            {busy ? "Please wait..." : "Submit Attendance"}
          </button>
        </form>

        {message && (
          <p style={{
            marginTop: "20px",
            textAlign: "center",
            color: "#d8bb80",
            lineHeight: 1.5
          }}>
            {message}
          </p>
        )}

        <p style={{
          textAlign: "center",
          color: "#777",
          fontSize: "12px",
          marginTop: "25px"
        }}>
          FITNESS HUB GYM & CARDIO
        </p>
      </section>
    </main>
  );
}

const inputStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "14px",
  background: "#292929",
  color: "#fff",
  border: "1px solid #555",
  borderRadius: "9px",
  fontSize: "16px",
  outline: "none"
};

const activeButton = {
  flex: 1,
  background: "#b99a60",
  color: "#17130c",
  border: "1px solid #b99a60",
  borderRadius: "9px",
  padding: "13px 8px",
  fontWeight: "bold",
  fontSize: "14px",
  cursor: "pointer"
};

const normalButton = {
  ...activeButton,
  background: "#292929",
  color: "#eee",
  border: "1px solid #555"
};
