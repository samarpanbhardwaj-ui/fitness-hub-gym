
import React, { useEffect, useState } from "react";
import { supabase } from "./supabase";

const money = n =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(Number(n || 0));

export default function Registration() {
  const token = new URLSearchParams(
    window.location.search
  ).get("register");

  const [gymName, setGymName] = useState("FITNESS HUB");
  const [plans, setPlans] = useState([]);
  const [form, setForm] = useState({
    full_name: "",
    phone: "",
    plan_id: "",
    amount_paid: "",
    payment_method: "cash"
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [successData, setSuccessData] = useState(null);

  const selectedPlan = plans.find(
    plan => plan.id === form.plan_id
  );

  useEffect(() => {
    async function loadPlans() {
      if (!token) {
        setError("Invalid registration link.");
        setLoading(false);
        return;
      }

      const { data, error } = await supabase.rpc(
        "get_qr_registration_info",
        { p_registration_token: token }
      );

      if (error) {
        setError("Unable to load registration details.");
      } else {
        setGymName(data.gym_name || "FITNESS HUB");
        setPlans(data.plans || []);
      }

      setLoading(false);
    }

    loadPlans();
  }, [token]);

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setError("");

    const amount = Number(form.amount_paid);

    if (!selectedPlan) {
      setError("Please select a membership plan.");
      setSaving(false);
      return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Enter the actual amount paid at reception.");
      setSaving(false);
      return;
    }

    if (amount > Number(selectedPlan.price)) {
      setError("Amount cannot exceed the membership plan price.");
      setSaving(false);
      return;
    }

    const { data, error } = await supabase.rpc(
      "register_member_from_qr",
      {
        p_registration_token: token,
        p_full_name: form.full_name.trim(),
        p_phone: form.phone,
        p_plan_id: form.plan_id,
        p_amount_paid: amount,
        p_payment_method: form.payment_method
      }
    );

    if (error) {
      setError(
        error.message.includes("members_gym_id_mobile_key")
          ? "This mobile number is already registered."
          : error.message
      );
    } else {
      setSuccessData(data);
    }

    setSaving(false);
  }

  return (
    <main style={styles.page}>
      <section style={styles.card}>
        <div style={styles.brand}>
          FITNESS HUB GYM & CARDIO
        </div>

        <h1 style={styles.heading}>{gymName}</h1>
        <p style={styles.subtitle}>New Member Registration</p>

        {loading ? (
          <p>Loading membership plans...</p>
        ) : successData ? (
          <div style={styles.success}>
            <h2>Registration Successful!</h2>

            <p>Your membership has been registered successfully.</p>

            <p>
              Amount received: <strong>{money(successData.amount_paid)}</strong>
            </p>

            <p>
              Remaining balance: <strong>{money(successData.balance)}</strong>
            </p>

            <p>
              Payment status: <strong>
                {successData.payment_status?.toUpperCase()}
              </strong>
            </p>

            <p>Your payment has been added to Payment History.</p>
          </div>
        ) : (
          <form onSubmit={submit} style={styles.form}>
            {error && <p style={styles.error}>{error}</p>}

            <label style={styles.label}>
              Full Name
              <input
                required
                minLength={2}
                maxLength={100}
                value={form.full_name}
                onChange={e =>
                  setForm({ ...form, full_name: e.target.value })
                }
                style={styles.input}
                placeholder="Enter your full name"
              />
            </label>

            <label style={styles.label}>
              Mobile Number
              <input
                required
                inputMode="numeric"
                maxLength={10}
                value={form.phone}
                onChange={e =>
                  setForm({
                    ...form,
                    phone: e.target.value.replace(/\D/g, "").slice(0, 10)
                  })
                }
                style={styles.input}
                placeholder="10-digit mobile number"
              />
            </label>

            <label style={styles.label}>
              Select Membership Plan
              <select
                required
                value={form.plan_id}
                onChange={e =>
                  setForm({
                    ...form,
                    plan_id: e.target.value,
                    amount_paid: ""
                  })
                }
                style={styles.input}
              >
                <option value="">Choose a plan</option>
                {plans.map(plan => (
                  <option key={plan.id} value={plan.id}>
                    {plan.plan_name} — {money(plan.price)} / {plan.duration_days} days
                  </option>
                ))}
              </select>
            </label>

            {selectedPlan && (
              <p style={styles.note}>
                Total plan fee: {money(selectedPlan.price)}
              </p>
            )}

            <label style={styles.label}>
              Amount Paid at Reception (₹)
              <input
                required
                type="number"
                min="1"
                max={selectedPlan ? selectedPlan.price : undefined}
                step="0.01"
                value={form.amount_paid}
                onChange={e =>
                  setForm({ ...form, amount_paid: e.target.value })
                }
                style={styles.input}
                placeholder="Enter actual amount received"
              />
            </label>

            <label style={styles.label}>
              Payment Method
              <select
                required
                value={form.payment_method}
                onChange={e =>
                  setForm({ ...form, payment_method: e.target.value })
                }
                style={styles.input}
              >
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="card">Card</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="other">Other</option>
              </select>
            </label>

            <p style={styles.note}>
              Submit only after reception staff has confirmed your payment.
              The amount entered will be recorded in your payment history.
            </p>

            <button
              type="submit"
              disabled={saving || !plans.length}
              style={styles.button}
            >
              {saving ? "Registering..." : "REGISTER NOW"}
            </button>
          </form>
        )}

        {!loading && !successData && !plans.length && !error && (
          <p>No active membership plans are available.</p>
        )}
      </section>
    </main>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "#101113",
    color: "#f3efe7",
    display: "grid",
    placeItems: "center",
    padding: 20,
    fontFamily: "Arial, sans-serif"
  },
  card: {
    width: "100%",
    maxWidth: 460,
    boxSizing: "border-box",
    background: "#1d1e20",
    border: "1px solid #80683e",
    borderRadius: 18,
    padding: 26
  },
  brand: {
    color: "#d8bb80",
    fontWeight: 800,
    letterSpacing: 2
  },
  heading: {
    fontSize: 27,
    marginBottom: 6
  },
  subtitle: {
    color: "#aaa69d",
    marginTop: 0
  },
  form: {
    display: "grid",
    gap: 16
  },
  label: {
    display: "grid",
    gap: 8,
    color: "#c9c3b7"
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: 13,
    borderRadius: 9,
    border: "1px solid #514b40",
    background: "#101113",
    color: "#f3efe7",
    fontSize: 16
  },
  note: {
    color: "#d8bb80",
    fontSize: 13,
    lineHeight: 1.6
  },
  button: {
    background: "#c6a66b",
    color: "#171615",
    border: 0,
    borderRadius: 9,
    padding: 15,
    fontWeight: 800,
    fontSize: 15
  },
  error: {
    color: "#ff9b91",
    background: "#382321",
    padding: 10,
    borderRadius: 8
  },
  success: {
    background: "#263027",
    padding: 16,
    borderRadius: 12,
    lineHeight: 1.6
  }
};
