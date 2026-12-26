import React from "react";

export default function QRLanding() {
  const token = new URLSearchParams(window.location.search).get("gym");
  const go = (page) => {
    if (!token) return;
    window.location.href = `/?${page}=${encodeURIComponent(token)}`;
  };

  return (
    <main style={styles.page}>
      <section style={styles.card}>
        <div style={styles.brand}>FITNESS HUB</div>
        <div style={styles.subBrand}>GYM & CARDIO</div>
        <h1 style={styles.heading}>Welcome</h1>
        <p style={styles.note}>Choose what you would like to do.</p>
        <button type="button" onClick={() => go("register")} style={styles.button}>NEW MEMBER REGISTRATION</button>
        <button type="button" onClick={() => go("attendance")} style={styles.secondary}>MEMBER ATTENDANCE</button>
      </section>
    </main>
  );
}

const styles = {
  page: { minHeight: "100vh", background: "#101113", color: "#f3efe7", display: "grid", placeItems: "center", padding: 20, fontFamily: "Arial, sans-serif" },
  card: { width: "100%", maxWidth: 440, boxSizing: "border-box", background: "#1d1e20", border: "1px solid #80683e", borderRadius: 18, padding: 28, textAlign: "center" },
  brand: { color: "#d8bb80", fontSize: 26, fontWeight: 800, letterSpacing: 2 },
  subBrand: { color: "#aaa69d", fontSize: 11, letterSpacing: 4, marginTop: 7 },
  heading: { marginTop: 30, marginBottom: 8, fontSize: 26 },
  note: { color: "#aaa69d", marginBottom: 25 },
  button: { display: "block", width: "100%", boxSizing: "border-box", background: "#c6a66b", color: "#171615", border: 0, borderRadius: 9, padding: 16, fontWeight: 800, fontSize: 14, marginTop: 14, cursor: "pointer" },
  secondary: { display: "block", width: "100%", boxSizing: "border-box", background: "#292929", color: "#e7d4ae", border: "1px solid #80683e", borderRadius: 9, padding: 16, fontWeight: 800, fontSize: 14, marginTop: 14, cursor: "pointer" }
};
