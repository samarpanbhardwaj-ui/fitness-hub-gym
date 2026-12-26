import React, { useEffect, useState } from "react";
import { supabase, supabaseReady } from "./supabase";
import {
  Dumbbell, Users, Wallet, Activity,
  CalendarCheck, LogOut, Plus, RefreshCw
} from "lucide-react";
import Registration from "./Registration.jsx";
import MemberAttendance from "./MemberAttendance.jsx";
import QRLanding from "./QRLanding.jsx";
function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function latestMembershipForMember(records, memberId) {
  return records
    .filter(item => item.member_id === memberId)
    .sort((a, b) => {
      const startCompare = String(b.start_date || "").localeCompare(String(a.start_date || ""));
      if (startCompare !== 0) return startCompare;
      return String(b.end_date || "").localeCompare(String(a.end_date || ""));
    })[0] || null;
}

const money = n => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0
}).format(Number(n || 0));

function downloadCsv(filename, rows) {
  if (!rows.length) {
    window.alert("There is no data to export yet.");
    return;
  }
  const columns = Object.keys(rows[0]);
  const escapeCell = value => {
    const text = value == null ? "" : String(value);
    return '"' + text.replace(/"/g, '""') + '"';
  };
  const csv = [
    columns.map(escapeCell).join(","),
    ...rows.map(row => columns.map(key => escapeCell(row[key])).join(","))
  ].join("\\r\\n");
  const blob = new Blob(["\\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function DashboardApp() {
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [gym, setGym] = useState(null);
  const [members, setMembers] = useState([]);
  const [memberSearch, setMemberSearch] = useState("");
  const [plans, setPlans] = useState([]);
  const [memberships, setMemberships] = useState([]);
  const [payments, setPayments] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [pendingRegistrations, setPendingRegistrations] = useState([]);
  const [tab, setTab] = useState("Overview");
  const [earningsYear, setEarningsYear] = useState(new Date().getFullYear());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
const [editForm, setEditForm] = useState({
  full_name: "", phone: ""
});
  const [form, setForm] = useState({
    full_name: "", phone: "", plan_id: "", amount: ""
  });
  const [showPayment, setShowPayment] = useState(false);
const [renewingMember, setRenewingMember] = useState(null);
const [renewalForm, setRenewalForm] = useState({
  plan_id: "",
  amount: "",
  payment_method: "cash"
});
  const [paymentForm, setPaymentForm] = useState({
  member_id: "",
  amount: "",
  payment_method: "cash"
});
 const [showScanner, setShowScanner] = useState(false);
const [manualMember, setManualMember] = useState("");
  const [showSettings, setShowSettings] = useState(false);
const [registrationToken, setRegistrationToken] = useState("");
const [showRegistrationQR, setShowRegistrationQR] = useState(false);
  const [showPlanForm, setShowPlanForm] = useState(false);
const [editingPlan, setEditingPlan] = useState(null);
const [planForm, setPlanForm] = useState({
  plan_name: "",
  price: "",
  duration_days: ""
});
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) =>
      setSession(data.session)
    );
    const { data: listener } =
      supabase.auth.onAuthStateChange((_event, next) =>
        setSession(next)
      );
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session?.user) loadData();
  }, [session]);

  async function loadData() {
    setBusy(true);
    setMessage("");
    try {
      const { data: gu, error: ge } = await supabase
        .from("gym_users")
        .select("gym_id,role")
        .eq("user_id", session.user.id)
        .single();
      if (ge) throw ge;

      const { data: g, error: gymErr } = await supabase
        .from("gyms")
        .select("*")
        .eq("id", gu.gym_id)
        .single();
      if (gymErr) throw gymErr;
      setGym(g);
const { data: settingsData, error: settingsError } = await supabase
  .from("gym_settings")
  .select("registration_token")
  .eq("gym_id", gu.gym_id)
  .maybeSingle();

if (settingsError) throw settingsError;

setRegistrationToken(settingsData?.registration_token || "");
      const [m, p, ms, pa, a] = await Promise.all([
  supabase.from("members").select("*")
    .eq("gym_id", gu.gym_id)
    .order("created_at", { ascending: false }),

  supabase.from("membership_plans").select("*")
    .eq("gym_id", gu.gym_id),

  supabase.from("memberships").select("*")
    .eq("gym_id", gu.gym_id)
    .order("start_date", { ascending: false }),

  supabase.from("payments").select("*")
    .eq("gym_id", gu.gym_id)
    .order("created_at", { ascending: false }),

  supabase.from("attendance").select("*")
    .eq("gym_id", gu.gym_id)
    .order("check_in_at", { ascending: false })
]);

      for (const r of [m, p, ms, pa, a]) {
        if (r.error) throw r.error;
      }

      setMembers(m.data || []);
      setPlans(p.data || []);
      setMemberships(ms.data || []);
      setPayments(pa.data || []);
      setAttendance(a.data || []);
      const { data: pendingData, error: pendingError } = await supabase.rpc(
        "get_pending_member_registrations", { p_gym_id: gu.gym_id }
      );
      if (pendingError) throw pendingError;
      setPendingRegistrations(pendingData || []);
    } catch (e) {
      setMessage(e.message);
    }
    setBusy(false);
  }

  function exportData(type) {
    if (type === "members") {
      downloadCsv("fitness-hub-members.csv", members.map(member => {
        const membership = latestMembershipForMember(memberships, member.id);
        const plan = plans.find(p => p.id === membership?.plan_id);
        return {
          name: member.full_name,
          mobile: member.phone,
          membership_code: member.membership_code,
          plan: plan?.plan_name || "",
          start_date: membership?.start_date || "",
          expiry_date: membership?.end_date || "",
          total_fee: membership?.total_fee || 0,
          paid: membership?.amount_paid || 0,
          balance: membership?.balance ?? (Number(membership?.total_fee || 0) - Number(membership?.amount_paid || 0)),
          status: member.status || ""
        };
      }));
    } else if (type === "payments") {
      downloadCsv("fitness-hub-payments.csv", payments.map(payment => ({
        date: payment.payment_date || payment.created_at,
        member: members.find(m => m.id === payment.member_id)?.full_name || "",
        mobile: members.find(m => m.id === payment.member_id)?.phone || "",
        amount: payment.amount,
        method: payment.payment_method,
        notes: payment.notes || ""
      })));
    } else if (type === "attendance") {
      downloadCsv("fitness-hub-attendance.csv", attendance.map(record => ({
        date: record.attendance_date,
        member: members.find(m => m.id === record.member_id)?.full_name || "",
        mobile: members.find(m => m.id === record.member_id)?.phone || "",
        check_in: record.check_in_at || ""
      })));
    }
  }

  async function signIn(e) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    const { error } = await supabase.auth.signInWithPassword({
      email, password
    });
    if (error) setMessage(error.message);
    setBusy(false);
  }
  async function updateMember(e) {
    e.preventDefault();
    setBusy(true);
    setMessage("");

    try {
      if (!editForm.full_name.trim() || !editForm.phone.trim()) {
        throw new Error("Enter member name and phone number.");
      }

      const { error } = await supabase
        .from("members")
        .update({
          full_name: editForm.full_name.trim(),
          phone: editForm.phone.trim()
        })
        .eq("id", editingMember.id)
        .eq("gym_id", gym.id);

      if (error) throw error;

      setEditingMember(null);
      setEditForm({ full_name: "", phone: "" });
      await loadData();
      setMessage("Member details updated successfully!");
    } catch (error) {
      setMessage(error.message);
    }

    setBusy(false);
  }
  async function savePlan(e) {
  e.preventDefault();
  setBusy(true);
  setMessage("");

  try {
    const name = planForm.plan_name.trim();
    const price = Number(planForm.price);
    const days = Number(planForm.duration_days);

    if (!name || price <= 0 || days <= 0) {
      throw new Error("Enter a valid plan name, price and duration.");
    }

    const planData = {
      plan_name: name,
      price,
      duration_days: days
    };

    let result;

    if (editingPlan) {
      result = await supabase
        .from("membership_plans")
        .update(planData)
        .eq("id", editingPlan.id)
        .eq("gym_id", gym.id);
    } else {
      result = await supabase
        .from("membership_plans")
        .insert({
          ...planData,
          gym_id: gym.id,
          is_active: true
        });
    }

    if (result.error) throw result.error;

    setShowPlanForm(false);
    setEditingPlan(null);
    setPlanForm({
      plan_name: "",
      price: "",
      duration_days: ""
    });

    await loadData();
    setMessage(editingPlan ? "Plan updated successfully!" : "Plan added successfully!");
  } catch (error) {
    setMessage(error.message);
  }

  setBusy(false);
  }
  async function renewMembership(e) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    let createdMembershipId = null;

    try {
      const plan = plans.find(p => p.id === renewalForm.plan_id);
      if (!plan) throw new Error("Please select a plan.");

      const paid = Number(renewalForm.amount || 0);
      const total = Number(plan.price);
      if (!Number.isFinite(paid) || paid < 0 || paid > total) {
        throw new Error("Enter a valid payment amount.");
      }

      const previous = latestMembershipForMember(memberships, renewingMember.id);
      const start = new Date();
      start.setHours(0, 0, 0, 0);

      if (previous?.end_date) {
        const previousEnd = new Date(previous.end_date + "T00:00:00");
        if (previousEnd >= start) {
          start.setTime(previousEnd.getTime());
          start.setDate(start.getDate() + 1);
        }
      }

      const end = new Date(start);
      end.setDate(end.getDate() + Math.max(1, Number(plan.duration_days || 30)) - 1);

      const { data: membership, error } = await supabase
        .from("memberships")
        .insert({
          gym_id: gym.id,
          member_id: renewingMember.id,
          plan_id: plan.id,
          start_date: localDateString(start),
          end_date: localDateString(end),
          total_fee: total,
          amount_paid: paid,
          status: "active"
        })
        .select("id")
        .single();

      if (error) throw error;
      createdMembershipId = membership.id;

      if (paid > 0) {
        const { error: paymentError } = await supabase
          .from("payments")
          .insert({
            gym_id: gym.id,
            member_id: renewingMember.id,
            membership_id: membership.id,
            amount: paid,
            payment_method: renewalForm.payment_method,
            payment_date: new Date().toISOString(),
            notes: "Membership renewal"
          });

        if (paymentError) throw paymentError;
      }

      setRenewingMember(null);
      setRenewalForm({ plan_id: "", amount: "", payment_method: "cash" });
      await loadData();
      setMessage("Membership renewed successfully!");
    } catch (error) {
      if (createdMembershipId) {
        const { error: cleanupError } = await supabase
          .from("memberships")
          .delete()
          .eq("id", createdMembershipId)
          .eq("gym_id", gym.id);

        if (cleanupError) {
          setMessage(error.message + " Also, automatic cleanup failed: " + cleanupError.message + ". Please check this membership before retrying.");
        } else {
          setMessage(error.message + " The incomplete renewal record was removed.");
        }
      } else {
        setMessage(error.message);
      }
    } finally {
      setBusy(false);
    }
  }

  async function addMember(e) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    let createdMemberId = null;
    let createdMembershipId = null;

    try {
      const plan = plans.find(p => p.id === form.plan_id);
      if (!plan) throw new Error("Please choose a membership plan.");
      if (!form.full_name.trim() || !form.phone.trim()) {
        throw new Error("Enter member name and phone number.");
      }
      const phone = form.phone.replace(/\D/g, "");
      if (!/^\d{10}$/.test(phone)) {
        throw new Error("Enter a valid 10-digit mobile number.");
      }

      const start = new Date();
      const end = new Date(start);
      end.setDate(end.getDate() + Math.max(1, Number(plan.duration_days || 30)) - 1);

      const paid = Number(form.amount || 0);
      const total = Number(plan.price);
      if (!Number.isFinite(paid) || paid < 0 || paid > total) {
        throw new Error("Enter a valid payment amount.");
      }

      const { data: member, error: memberError } = await supabase
        .from("members")
        .insert({
          gym_id: gym.id,
          membership_code: "FH-" + Date.now(),
          full_name: form.full_name.trim(),
          phone,
          status: "active"
        })
        .select("id")
        .single();

      if (memberError) throw memberError;
      createdMemberId = member.id;

      const { data: membership, error: membershipError } = await supabase
        .from("memberships")
        .insert({
          gym_id: gym.id,
          member_id: member.id,
          plan_id: plan.id,
          start_date: localDateString(start),
          end_date: localDateString(end),
          total_fee: total,
          amount_paid: paid,
          status: "active"
        })
        .select("id")
        .single();

      if (membershipError) throw membershipError;
      createdMembershipId = membership.id;

      if (paid > 0) {
        const { error: paymentError } = await supabase
          .from("payments")
          .insert({
            gym_id: gym.id,
            member_id: member.id,
            membership_id: membership.id,
            amount: paid,
            payment_method: "cash",
            payment_date: new Date().toISOString(),
            notes: "Initial payment"
          });

        if (paymentError) throw paymentError;
      }

      setShowAdd(false);
      setForm({ full_name: "", phone: "", plan_id: "", amount: "" });
      await loadData();
      setMessage("Member added successfully!");
    } catch (error) {
      const cleanupErrors = [];
      if (createdMembershipId) {
        const { error: cleanupError } = await supabase
          .from("memberships")
          .delete()
          .eq("id", createdMembershipId)
          .eq("gym_id", gym.id);
        if (cleanupError) cleanupErrors.push(cleanupError.message);
      }
      if (createdMemberId) {
        const { error: cleanupError } = await supabase
          .from("members")
          .delete()
          .eq("id", createdMemberId)
          .eq("gym_id", gym.id);
        if (cleanupError) cleanupErrors.push(cleanupError.message);
      }
      setMessage(cleanupErrors.length
        ? error.message + " Automatic cleanup was incomplete: " + cleanupErrors.join("; ") + ". Please check this member before retrying."
        : createdMemberId
          ? error.message + " The incomplete member setup was removed."
          : error.message
      );
    } finally {
      setBusy(false);
    }
  }

  async function addPayment(e) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    let membershipUpdated = false;
    let membershipId = null;
    let previousPaid = 0;
    let nextPaid = 0;

    try {
      const member = members.find(m => m.id === paymentForm.member_id);
      if (!member) throw new Error("Select a member.");

      const membership = latestMembershipForMember(memberships, member.id);
      if (!membership) throw new Error("Membership not found.");

      const amount = Number(paymentForm.amount);
      const total = Number(membership.total_fee || 0);
      previousPaid = Number(membership.amount_paid || 0);
      const balance = Math.max(0, total - previousPaid);

      if (!Number.isFinite(amount) || amount <= 0 || amount > balance) {
        throw new Error("Enter a valid amount within the remaining balance.");
      }

      membershipId = membership.id;
      nextPaid = previousPaid + amount;

      // Only update if the paid amount is still what this screen loaded.
      // This prevents two simultaneous payments from overwriting each other.
      const { data: updatedRows, error: updateError } = await supabase
        .from("memberships")
        .update({ amount_paid: nextPaid })
        .eq("id", membership.id)
        .eq("gym_id", gym.id)
        .eq("amount_paid", previousPaid)
        .select("id");

      if (updateError) throw updateError;
      if (!updatedRows?.length) {
        throw new Error("This membership balance has changed. Refresh the page and try the payment again.");
      }
      membershipUpdated = true;

      const { error: paymentError } = await supabase
        .from("payments")
        .insert({
          gym_id: gym.id,
          member_id: member.id,
          membership_id: membership.id,
          amount,
          payment_method: paymentForm.payment_method,
          payment_date: new Date().toISOString(),
          notes: "Membership payment"
        });

      if (paymentError) throw paymentError;

      membershipUpdated = false;
      setShowPayment(false);
      setPaymentForm({ member_id: "", amount: "", payment_method: "cash" });
      await loadData();
      setMessage("Payment recorded successfully!");
    } catch (error) {
      if (membershipUpdated && membershipId) {
        const { error: rollbackError } = await supabase
          .from("memberships")
          .update({ amount_paid: previousPaid })
          .eq("id", membershipId)
          .eq("gym_id", gym.id)
          .eq("amount_paid", nextPaid);

        if (rollbackError) {
          setMessage(error.message + " The balance rollback also failed: " + rollbackError.message + ". Please refresh and verify this membership before retrying.");
        } else {
          setMessage(error.message + " The membership balance was restored.");
        }
      } else {
        setMessage(error.message);
      }
    } finally {
      setBusy(false);
    }
  }


  async function confirmPendingRegistration(registration, paymentMethod) {
    const confirmed = window.confirm(
      "Have you personally verified the " + paymentMethod.toUpperCase() +
      " payment in the gym's cash counter or bank/UPI app?"
    );
    if (!confirmed) return;

    setBusy(true);
    setMessage("");
    try {
      const { error } = await supabase.rpc(
        "confirm_member_registration_payment",
        {
          p_registration_id: registration.id,
          p_payment_method: paymentMethod
        }
      );
      if (error) throw error;
      await loadData();
      setMessage("Payment confirmed. Member and active membership created successfully.");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  if (!supabaseReady) {
    return <div className="setup">
      <h1>FITNESS HUB</h1>
      <p>Supabase connection is not configured yet.</p>
      <p>Add your Supabase URL and publishable key to hosting settings.</p>
    </div>;
  }

  if (!session) {
    return <main className="login">
      <div className="login-card">
        <div className="brand"><Dumbbell /> FITNESS HUB</div>
        <p className="eyebrow">GYM MANAGEMENT</p>
        <h1>Welcome back.</h1>
        <p className="muted">Sign in to manage your gym.</p>
        <form onSubmit={signIn}>
          <label>Email address
            <input type="email" value={email}
              onChange={e => setEmail(e.target.value)} required />
          </label>
          <label>Password
            <input type="password" value={password}
              onChange={e => setPassword(e.target.value)} required />
          </label>
          <button disabled={busy}>
            {busy ? "Signing in..." : "Sign in"}
          </button>
        </form>
        {message && <p className="error">{message}</p>}
      </div>
    </main>;
  }

  const revenue = payments.reduce(
    (sum, p) => sum + Number(p.amount || 0), 0
  );

const currentYear = new Date().getFullYear();

const earningsYears = Array.from(
  { length: 6 },
  (_, index) => currentYear - 5 + index
);

const monthlyEarnings = Array.from({ length: 12 }, (_, month) => {
  return payments
    .filter(payment => {
      const date = new Date(
        payment.payment_date || payment.created_at
      );

      return (
        date.getFullYear() === Number(earningsYear) &&
        date.getMonth() === month
      );
    })
    .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
});

const yearlyEarnings = monthlyEarnings.reduce(
  (sum, amount) => sum + amount, 0
);

const monthNames = [
  "January", "February", "March", "April",
  "May", "June", "July", "August",
  "September", "October", "November", "December"
];
  
  const expiryRows = members.map(member => {
  const membership = latestMembershipForMember(memberships, member.id);
  if (!membership || !membership.end_date) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expiry = new Date(membership.end_date + "T00:00:00");
  const daysLeft = Math.round((expiry - today) / 86400000);

  return { member, membership, daysLeft };
}).filter(Boolean);

const expiringRows = expiryRows.filter(
  r => r.daysLeft >= 0 && r.daysLeft <= 3
);

const expiredRows = expiryRows.filter(
  r => r.daysLeft < 0
);

function whatsappReminderLink(member, membership, daysLeft) {
  let phone = String(member.whatsapp || member.phone || "")
    .replace(/\D/g, "");

  if (phone.length === 10) phone = "91" + phone;
  if (phone.length < 10 || phone.length > 15) return null;

  const date = new Date(membership.end_date + "T00:00:00")
    .toLocaleDateString("en-IN");

  const timing = daysLeft === 0 ? "today" :
    daysLeft === 1 ? "tomorrow" : "in " + daysLeft + " days";

  const message = "Hello " + member.full_name +
    "! Your FITNESS HUB GYM membership expires " +
    timing + " (" + date +
    "). Please contact reception to renew. Thank you!";

  return "https://wa.me/" + phone +
    "?text=" + encodeURIComponent(message);
}
function expiredWhatsAppReminderLink(member, membership) {
  let phone = String(member.whatsapp || member.phone || "")
    .replace(/\D/g, "");

  if (phone.length === 10) phone = "91" + phone;
  if (phone.length < 10 || phone.length > 15) return null;

  const date = new Date(membership.end_date + "T00:00:00")
    .toLocaleDateString("en-IN");

  const message = "Hello " + member.full_name +
    "! Your FITNESS HUB GYM membership expired on " + date +
    ". Please contact reception to renew your membership and continue your workouts. Thank you!";

  return "https://wa.me/" + phone +
    "?text=" + encodeURIComponent(message);
}
  const nav = [
  "Overview",
  "Members",
  "Pending Registrations",
  "Expiry",
  "Plans",
  "Payments",
  "Attendance",
  "Progress Charts",
  "Gym Settings"
];

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><Dumbbell /> FITNESS HUB</div>
      <div className="gym-name">
        {gym?.name || "GYM & CARDIO"}
      </div>
      <nav>
        {nav.map(n => <button key={n}
          className={tab === n ? "active" : ""}
          onClick={() => setTab(n)}>{n}</button>)}
      </nav>
      <button className="logout"
        onClick={() => supabase.auth.signOut()}>
        <LogOut size={16} /> Sign out
      </button>
    </aside>

    <main className="main">
      <header>
        <div>
          <p className="eyebrow">MANAGEMENT CONSOLE</p>
          <h1>{tab}</h1>
        </div>
        <button className="secondary" onClick={loadData}>
          <RefreshCw size={16} /> Refresh
        </button>
      </header>

      {message && <div className="notice">{message}</div>}

      {tab === "Overview" && <>
        <section className="stats">
          <Stat icon={<Users />} label="Total members"
            value={members.length} />
          <Stat icon={<Wallet />} label="Collected revenue"
            value={money(revenue)} />
          <Stat icon={<Activity />} label="Payments"
            value={payments.length} />
          <Stat icon={<CalendarCheck />}
            label="Attendance records" value={attendance.length} />
        </section>
        
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Monthly Earnings</h2>
              
<select
  value={earningsYear}
  onChange={e => setEarningsYear(Number(e.target.value))}
  style={{
    marginTop: "10px",
    padding: "9px 12px",
    background: "#111214",
    color: "#c9a66b",
    border: "1px solid #c9a66b",
    borderRadius: "8px",
    fontSize: "14px"
  }}
>
  {earningsYears.map(year => (
    <option key={year} value={year}>{year}</option>
  ))}
</select>
</div>
<div>
              <b>{money(yearlyEarnings)}</b>
              <p className="muted">Yearly total</p>
            </div>
          </div>

          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(6, minmax(0, 1fr))",
            gap: "12px",
            alignItems: "end",
            marginTop: "24px"
          }}>
            {monthNames.map((month, index) => {
              const max = Math.max(...monthlyEarnings, 1);
              const amount = monthlyEarnings[index];
              const height = Math.max(4, (amount / max) * 140);

              return (
                <div key={month} style={{ textAlign: "center" }}>
                  <b style={{ fontSize: "11px" }}>
                    {amount > 0 ? money(amount) : "₹0"}
                  </b>
                  <div style={{
                    height: "145px",
                    display: "flex",
                    alignItems: "end",
                    margin: "8px 0"
                  }}>
                    <div style={{
                      height: height + "px",
                      width: "100%",
                      background: "#c9a66b",
                      borderRadius: "6px 6px 0 0"
                    }} />
                  </div>
                  <span style={{ fontSize: "11px" }}>
                    {month.slice(0, 3)}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
        <section className="panel">
          <h2>Recent members</h2>
          <MemberTable
  rows={members.slice(0, 6)}
  memberships={memberships}
  plans={plans}
  onEdit={m => {
  setEditingMember(m);
  setEditForm({
    full_name: m.full_name || "",
    phone: m.phone || ""
  });
}}
/>
        </section>
      </>}

      {tab === "Members" && <section className="panel">
        <div className="panel-head">
          <h2>Members</h2>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="secondary" onClick={() => exportData("members")}>Export CSV</button>
            <button onClick={() => setShowAdd(true)}>
              <Plus size={16} /> Add member
            </button>
          </div>
        </div>
        <input
  type="text"
  placeholder="Search by member name or phone..."
  value={memberSearch}
  onChange={e => setMemberSearch(e.target.value)}
/>
  <MemberTable rows={members.filter(m =>
  (m.full_name || "").toLowerCase().includes(memberSearch.toLowerCase()) ||
  (m.phone || "").includes(memberSearch)
)} memberships={memberships} plans={plans}
onEdit={m => {
  setEditingMember(m);
  setEditForm({
    full_name: m.full_name || "",
    phone: m.phone || ""
  });
}}
onRenew={m => {
  setRenewingMember(m);
  setRenewalForm({
    plan_id: "",
    amount: "",
    payment_method: "cash"
  });
}}
/>
      </section>}
      {tab === "Pending Registrations" && <section className="panel">
        <div className="panel-head">
          <h2>Pending payment applications</h2>
          <strong>{pendingRegistrations.length} pending</strong>
        </div>
        <p className="muted">Verify cash physically or confirm the UPI credit in the owner's bank/UPI app before approving. A screenshot alone is not proof of payment.</p>
        {pendingRegistrations.length ? pendingRegistrations.map(registration => (
          <div className="item" key={registration.id} style={{ alignItems: "center", flexWrap: "wrap" }}>
            <div>
              <b>{registration.full_name}</b>
              <div className="muted">{registration.phone}</div>
              <div className="muted">{registration.plan_name} · {money(registration.plan_price)}</div>
              <div className="muted">Method: {String(registration.payment_method || "").toUpperCase()} · Submitted {new Date(registration.created_at).toLocaleString("en-IN")}</div>
            </div>
            <button disabled={busy} onClick={() => confirmPendingRegistration(registration, registration.payment_method)}>
              {busy ? "Please wait..." : "Confirm " + String(registration.payment_method || "").toUpperCase() + " Payment"}
            </button>
          </div>
        )) : <p className="muted">No pending registrations.</p>}
      </section>}

      {tab === "Expiry" && <>
        <section className="panel">
          <h2>Expiring today or in the next 3 days</h2>

          {expiringRows.length ? expiringRows.map(({ member, membership, daysLeft }) => {
            const link = whatsappReminderLink(member, membership, daysLeft);

            return <div className="item" key={membership.id}>
              <div>
                <b>{member.full_name}</b>
                <p className="muted">
                  {member.phone} · Expires {membership.end_date}
                  · {daysLeft === 0 ? "Expires today" : daysLeft === 1 ? "1 day remaining" : daysLeft + " days remaining"}
                </p>
              </div>

              {link
               ? <a
    className="whatsapp-button"
    href={link}
    target="_blank"
    rel="noopener noreferrer"
  >
    WhatsApp Reminder
  </a>
            : <span className="muted">Check phone number</span>}
            </div>;
          }) : <p className="muted">No memberships expiring in the next 3 days.</p>}
        </section>

        <section className="panel">
          <h2>Expired memberships</h2>

          {expiredRows.length ? expiredRows.map(({ member, membership, daysLeft }) => {
            const expiredDays = Math.abs(daysLeft);
            const reminderLink = expiredWhatsAppReminderLink(member, membership);

            return <div className="item" key={membership.id} style={{ alignItems: "center", flexWrap: "nowrap", gap: "12px" }}>
              <div style={{ minWidth: 0, flex: "1 1 auto" }}>
                <b>{member.full_name}</b>
                <p className="muted">
                  {member.phone} · Expired {membership.end_date}
                  · {expiredDays} {expiredDays === 1 ? "day" : "days"} ago
                </p>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", flexShrink: 0, whiteSpace: "nowrap" }}>
                <span className="status" style={{ color: "#f08a8a", background: "rgba(190, 55, 55, 0.14)", border: "1px solid rgba(220, 85, 85, 0.28)" }}>Expired</span>
                {reminderLink && <a
                  className="whatsapp-button"
                  href={reminderLink}
                  target="_blank"
                  rel="noopener noreferrer"
                >WhatsApp Reminder</a>}
                <button type="button" onClick={() => {
                  setRenewingMember(member);
                  setRenewalForm({ plan_id: "", amount: "", payment_method: "cash" });
                }}>Renew</button>
              </div>
            </div>;
          }) : <p className="muted">No expired memberships.</p>}
        </section>
      </>}
      {tab === "Plans" && <section className="panel">
        <div className="panel-head">
          <h2>Membership plans</h2>
          <button type="button" onClick={() => {
            setEditingPlan(null);
            setPlanForm({ plan_name: "", price: "", duration_days: "" });
            setShowPlanForm(true);
          }}><Plus size={16} /> Add plan</button>
        </div>
        {plans.map(p => <div className="item" key={p.id} style={{ alignItems: "center" }}>
          <div>
            <b>{p.plan_name}</b>
            <div className="muted">{money(p.price)} · {p.duration_days} days · {p.is_active === false ? "Inactive" : "Active"}</div>
          </div>
          <button type="button" className="secondary" onClick={() => {
            setEditingPlan(p);
            setPlanForm({ plan_name: p.plan_name || "", price: String(p.price ?? ""), duration_days: String(p.duration_days ?? "") });
            setShowPlanForm(true);
          }}>Edit</button>
        </div>)}
        {!plans.length && <p className="muted">No plans found.</p>}
      </section>}

      {tab === "Payments" && <section className="panel">
        <div className="panel-head">
          <h2>Payment history</h2>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="secondary" onClick={() => exportData("payments")}>Export CSV</button>
            <button onClick={() => setShowPayment(true)}>
              <Plus size={16} /> Collect payment
            </button>
          </div>
        </div>
        {payments.map(p => <div className="item" key={p.id}>
          <b>{money(p.amount)}</b>
          <span>
  {members.find(m => m.id === p.member_id)?.full_name || "Unknown member"}
  {" · "}
  {new Date(p.payment_date).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short"
  })}
  {" · "}
  {p.payment_method}
</span>
        </div>)}
      </section>}
{showPlanForm && <div className="modal-backdrop">
  <form className="modal" onSubmit={savePlan}>
    <div className="panel-head">
      <h2>{editingPlan ? "Edit membership plan" : "Add membership plan"}</h2>
      <button type="button" className="secondary" onClick={() => {
        setShowPlanForm(false);
        setEditingPlan(null);
      }}>Close</button>
    </div>
    <label>Plan name
      <input value={planForm.plan_name} onChange={e => setPlanForm({ ...planForm, plan_name: e.target.value })} required maxLength={80} />
    </label>
    <label>Price (₹)
      <input type="number" min="1" step="1" value={planForm.price} onChange={e => setPlanForm({ ...planForm, price: e.target.value })} required />
    </label>
    <label>Duration (days)
      <input type="number" min="1" step="1" value={planForm.duration_days} onChange={e => setPlanForm({ ...planForm, duration_days: e.target.value })} required />
    </label>
    <button disabled={busy}>{busy ? "Saving..." : editingPlan ? "Save changes" : "Create plan"}</button>
  </form>
</div>}
{showPayment && <div className="modal-backdrop">
  <form className="modal" onSubmit={addPayment}>
    <div className="panel-head">
      <h2>Collect payment</h2>
      <button type="button" className="secondary"
        onClick={() => setShowPayment(false)}>Close</button>
    </div>

    <label>Member
      <select value={paymentForm.member_id}
        onChange={e => setPaymentForm({...paymentForm, member_id: e.target.value})}
        required>
        <option value="">Choose member</option>
        {members.filter(m => {
          const latest = latestMembershipForMember(memberships, m.id);
          return latest && Number(latest.balance ?? (Number(latest.total_fee || 0) - Number(latest.amount_paid || 0))) > 0;
        }).map(m =>
          <option key={m.id} value={m.id}>{m.full_name} - {m.phone}</option>
        )}
      </select>
    </label>

    <label>Amount (₹)
      <input type="number" min="1" value={paymentForm.amount}
        onChange={e => setPaymentForm({...paymentForm, amount: e.target.value})}
        required />
    </label>

    <label>Payment method
      <select value={paymentForm.payment_method}
        onChange={e => setPaymentForm({...paymentForm, payment_method: e.target.value})}>
        <option value="cash">Cash</option>
        <option value="upi">UPI</option>
        <option value="bank_transfer">Bank transfer</option>
      </select>
    </label>

    <button disabled={busy}>Save payment</button>
  </form>
</div>}
      {tab === "Attendance" && (() => {
  const today = localDateString();
  const todayRows = attendance
    .filter(a => a.attendance_date === today)
    .sort((a, b) => String(b.check_in_at || "").localeCompare(String(a.check_in_at || "")));
  return <section className="panel">
    <div className="panel-head">
      <h2>Today's Attendance</h2>
      <button type="button" className="secondary" onClick={() => exportData("attendance")}>Export CSV</button>
    </div>
    <div className="item">
      <b>Members present today</b>
      <strong>{todayRows.length}</strong>
    </div>
    {todayRows.length ? todayRows.map(a => {
      const member = members.find(m => m.id === a.member_id);
      return <div className="item" key={a.id}>
        <div>
          <b>{member?.full_name || "Member"}</b>
          <p className="muted">{member?.phone || ""}</p>
        </div>
        <span>{a.check_in_at ? new Date(a.check_in_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "Present"}</span>
      </div>;
    }) : <p className="muted">No attendance marked today yet.</p>}
    <h2 style={{ marginTop: 28 }}>Recent attendance history</h2>
    {attendance.slice(0, 30).map(a => (
      <div className="item" key={a.id}>
        <b>{members.find(m => m.id === a.member_id)?.full_name || "Member"}</b>
        <span>{a.attendance_date || ""} · {a.check_in_at ? new Date(a.check_in_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "Present"}</span>
      </div>
    ))}
  </section>;
})()}
   {tab === "Progress Charts" && (() => {
  const months = Array.from({ length: 6 }, (_, i) => {
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() - (5 - i));
    return {
      name: date.toLocaleString("en-IN", { month: "short" }),
      month: date.getMonth(),
      year: date.getFullYear()
    };
  });

  const getMonthly = (items, dateField, valueField) =>
    months.map(m =>
      items
        .filter(item => {
          const d = new Date(item[dateField]);
          return d.getMonth() === m.month &&
            d.getFullYear() === m.year;
        })
        .reduce((sum, item) =>
          sum + (valueField ? Number(item[valueField] || 0) : 1), 0)
    );

  const revenueData = getMonthly(payments, "payment_date", "amount");
  const memberData = getMonthly(members, "created_at");
  const attendanceData = getMonthly(attendance, "check_in_at");

  const BarChart = ({ title, data, format = v => v }) => {
    const max = Math.max(...data, 1);

    return (
      <div className="panel">
        <h2>{title}</h2>
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(6, minmax(0, 1fr))",
          gap: "10px",
          alignItems: "end",
          marginTop: "24px"
        }}>
          {data.map((value, i) => (
            <div key={i} style={{ textAlign: "center" }}>
              <b style={{ fontSize: "11px" }}>
                {format(value)}
              </b>
              <div style={{
                height: "130px",
                display: "flex",
                alignItems: "end",
                margin: "8px 0"
              }}>
                <div style={{
                  height: Math.max(4, value / max * 120) + "px",
                  width: "100%",
                  background: "#c9a66b",
                  borderRadius: "5px 5px 0 0"
                }} />
              </div>
              <span style={{ fontSize: "12px" }}>
                {months[i].name}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const today = localDateString();
  const active = members.filter(member => {
    const latest = latestMembershipForMember(memberships, member.id);
    return latest && latest.status === "active" &&
      latest.start_date <= today && latest.end_date >= today;
  }).length;

  const expired = memberships.filter(m =>
    m.end_date < localDateString()
  ).length;

  return (
    <>
      <section className="stats">
        <Stat icon={<Users />} label="Total Members"
          value={members.length} />
        <Stat icon={<Wallet />} label="Total Revenue"
          value={money(revenue)} />
        <Stat icon={<Activity />} label="Total Attendance"
          value={attendance.length} />
        <Stat icon={<CalendarCheck />} label="Active Memberships"
          value={active} />
      </section>

      <BarChart title="Monthly Revenue"
        data={revenueData} format={money} />

      <BarChart title="New Member Registrations"
        data={memberData} />

      <BarChart title="Monthly Attendance"
        data={attendanceData} />

      <section className="panel">
        <h2>Membership Overview</h2>
        <div className="item">
          <b>Active Memberships</b>
          <strong>{active}</strong>
        </div>
        <div className="item">
          <b>Expired Memberships</b>
          <strong>{expired}</strong>
        </div>
        <div className="item">
          <b>Total Memberships</b>
          <strong>{memberships.length}</strong>
        </div>
      </section>
    </>
  );
})()} 
      {tab === "Gym Settings" && (
  <section className="panel">
  <div className="item" style={{ marginTop: "24px" }}>
  <div>
    <h2>Gym QR Code</h2>
    <p className="muted">
      Use this single QR code for both new member registration and daily attendance.
    </p>
  </div>

  <button
    type="button"
    disabled={!registrationToken}
    onClick={() => setShowRegistrationQR(true)}
  >
    Show Gym QR
  </button>
</div>

{showRegistrationQR && (
  <div className="modal-backdrop">
    <div className="modal">
      <div className="panel-head">
        <h2>Gym QR Code</h2>
        <button
          type="button"
          className="secondary"
          onClick={() => setShowRegistrationQR(false)}
        >
          Close
        </button>
      </div>

      <p className="muted">
        Members scan this one QR code and enter their mobile number. Existing members are marked present; new visitors are sent to registration.
      </p>

      <img
        src={`https://api.qrserver.com/v1/create-qr-code/?size=350x350&data=${encodeURIComponent(
          `${window.location.origin}/?gym=${registrationToken}`
        )}`}
        alt="Gym Gym QR Code"
        style={{
          display: "block",
          width: "100%",
          maxWidth: "300px",
          margin: "20px auto",
          borderRadius: "12px",
          background: "white",
          padding: "10px"
        }}
      />

      <a
        href={`https://api.qrserver.com/v1/create-qr-code/?size=350x350&data=${encodeURIComponent(
          `${window.location.origin}/?gym=${registrationToken}`
        )}`}
        download="fitness-hub-registration-qr.png"
        className="button"
        style={{
          display: "block",
          textAlign: "center",
          textDecoration: "none"
        }}
      >
        Download QR Code
              </a>
        </div>
      </div>
    )}
  </section>
)}
</main>
    {showAdd && <div className="modal-backdrop">
      <form className="modal" onSubmit={addMember}>
        <div className="panel-head">
          <h2>Add member</h2>
          <button type="button" className="secondary"
            onClick={() => setShowAdd(false)}>Close</button>
        </div>
        <label>Full name
          <input value={form.full_name}
            onChange={e => setForm({...form, full_name:e.target.value})}
            required />
        </label>
        <label>Phone number
          <input value={form.phone}
            onChange={e => setForm({...form, phone:e.target.value})} />
        </label>
        <label>Membership plan
          <select value={form.plan_id}
            onChange={e => setForm({...form, plan_id:e.target.value})}
            required>
            <option value="">Choose a plan</option>
            {plans.map(p => <option key={p.id} value={p.id}>
              {p.plan_name} — {money(p.price)}
            </option>)}
          </select>
        </label>
        <label>Amount paid now (₹)
          <input type="number" min="0" value={form.amount}
            onChange={e => setForm({...form, amount:e.target.value})} />
        </label>
        <button disabled={busy}>Save member</button>
      </form>
    </div>}
        {editingMember && <div className="modal-backdrop">
      <form className="modal" onSubmit={updateMember}>
        <div className="panel-head">
          <h2>Edit member</h2>
          <button type="button" className="secondary"
            onClick={() => setEditingMember(null)}>Close</button>
        </div>
        <label>Full name
          <input value={editForm.full_name}
            onChange={e => setEditForm({...editForm, full_name:e.target.value})}
            required />
        </label>
        <label>Phone number
          <input value={editForm.phone}
            onChange={e => setEditForm({...editForm, phone:e.target.value})}
            required />
        </label>
        <button disabled={busy}>Update member</button>
      </form>
    </div>} {renewingMember && (
  <div className="modal-backdrop">
    <form className="modal" onSubmit={renewMembership}>
      <div className="panel-head">
        <h2>Renew membership</h2>
        <button
          type="button"
          className="secondary"
          onClick={() => setRenewingMember(null)}
        >
          Close
        </button>
      </div>

      <p>Member: {renewingMember.full_name}</p>

      <label>Membership plan
        <select
          value={renewalForm.plan_id}
          onChange={e => {
            const plan = plans.find(p => p.id === e.target.value);
            setRenewalForm({
              ...renewalForm,
              plan_id: e.target.value,
              amount: plan ? String(plan.price) : ""
            });
          }}
          required
        >
          <option value="">Choose a plan</option>
          {plans.map(p => (
            <option key={p.id} value={p.id}>
              {p.plan_name} - {money(p.price)}
            </option>
          ))}
        </select>
      </label>

      <label>Amount paid now (₹)
        <input
          type="number"
          min="0"
          value={renewalForm.amount}
          onChange={e => setRenewalForm({
            ...renewalForm,
            amount: e.target.value
          })}
          required
        />
      </label>

      <label>Payment method
        <select
          value={renewalForm.payment_method}
          onChange={e => setRenewalForm({
            ...renewalForm,
            payment_method: e.target.value
          })}
        >
          <option value="cash">Cash</option>
          <option value="upi">UPI</option>
          <option value="card">Card</option>
        </select>
      </label>

      <button disabled={busy}>Confirm renewal</button>
    </form>
  </div>
)}
  </div>;
}

function Stat({icon, label, value}) {
  return <div className="stat">
    <div className="stat-icon">{icon}</div>
    <p>{label}</p>
    <strong>{value}</strong>
  </div>;
}

function MemberTable({ rows, memberships = [], plans = [], onEdit, onRenew }) {
  return rows.length ? <div className="table-wrap">
    <table>
      <thead>
        <tr>
          <th>Member</th>
          <th>Phone</th>
          <th>Plan</th>
          <th>Start date</th>
          <th>Expiry date</th>
          <th>Total fee</th>
          <th>Paid</th>
          <th>Balance</th>
          <th>Status</th>
        <th>Action</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(m => {
          const membership = latestMembershipForMember(memberships, m.id);
          const plan = plans.find(p => p.id === membership?.plan_id);
          const total = Number(membership?.total_fee || 0);
          const paid = Number(membership?.amount_paid || 0);
          const balance = Number(membership?.balance ?? total - paid);

          return <tr key={m.id}>
            <td>{m.full_name || "—"}</td>
            <td>{m.phone || "—"}</td>
            <td>{plan?.plan_name || "—"}</td>
            <td>{membership?.start_date || "—"}</td>
            <td>{membership?.end_date || "—"}</td>
            <td>{money(total)}</td>
            <td>{money(paid)}</td>
            <td>{money(balance)}</td>
            <td>
              <span className="status">
                {!membership ? "No membership" :
                  membership.end_date < localDateString() ? "Expired" :
                  membership.start_date > localDateString() ? "Upcoming" :
                  membership.status === "active" ? "Active" : "Inactive"}
              </span>
            </td>
          <td>
  <button
    type="button"
    className="secondary"
    onClick={() => onEdit(m)}
  >
    Edit
  </button>
<button
  type="button"
  className="secondary"
  onClick={() => onRenew(m)}
>
  Renew
</button>
          </td>
</tr>;
        })}
      </tbody>
    </table>
  </div> : <p className="muted">No members to display.</p>;
}
  export default function App() {
  const params = new URLSearchParams(window.location.search);
  const registrationToken = params.get("register");
  const attendanceToken = params.get("attendance");
  const gymToken = params.get("gym");

  if (registrationToken) return <Registration />;
  if (attendanceToken) return <MemberAttendance />;
  if (gymToken) return <MemberAttendance />;
  return <DashboardApp />;
  }
