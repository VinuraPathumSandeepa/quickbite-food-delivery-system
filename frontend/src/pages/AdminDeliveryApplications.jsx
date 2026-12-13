import { useCallback, useEffect, useState } from "react";
import api from "../api/api";
import AdminLayout from "../components/AdminLayout";
import ConfirmActionDialog from "../components/ConfirmActionDialog";
import LoadingSpinner from "../components/LoadingSpinner";
import "./admin-delivery-applications.css";

const filters = [
  { value: "ALL", label: "All" },
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
];

function AdminDeliveryApplications() {
  const [filter, setFilter] = useState("PENDING");
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);
  const [decision, setDecision] = useState(null);
  const [saving, setSaving] = useState(false);
  const [audit, setAudit] = useState({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get("/delivery/applications", {
        params: filter === "ALL" ? {} : { status: filter },
      });
      setApplications(response.data);
    } catch {
      setNotice({ type: "error", message: "Could not load applications. Please retry." });
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  const confirm = async () => {
    if (!decision || saving) return;
    setSaving(true);
    try {
      await api.put(`/delivery/applications/${decision.user.id}/decision`, { decision: decision.value });
      setDecision(null);
      setNotice({ type: "success", message: `${decision.user.fullName} ${decision.value === "APPROVED" ? "approved" : "rejected"}.` });
      await load();
    } catch (error) {
      const message = error.response?.status === 409
        ? "This decision conflicts with the current status or an active assignment. Review the account and retry."
        : "Could not save the decision. Please retry.";
      setNotice({ type: "error", message });
      setDecision(null);
    } finally {
      setSaving(false);
    }
  };

  const toggleAudit = async (id) => {
    if (audit[id]) { setAudit((old) => ({ ...old, [id]: null })); return; }
    try {
      const response = await api.get(`/delivery/applications/${id}/audit`);
      setAudit((old) => ({ ...old, [id]: response.data }));
    } catch {
      setNotice({ type: "error", message: "Could not load review history." });
    }
  };

  return (
    <AdminLayout title="Delivery applications" subtitle="Review accounts before they can receive delivery assignments.">
      <div className="delivery-review-toolbar">
        <label htmlFor="delivery-review-filter">Application status</label>
        <select id="delivery-review-filter" value={filter} onChange={(event) => { setFilter(event.target.value); setNotice(null); }}>
          {filters.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
        </select>
        <button type="button" onClick={load} disabled={loading}>Refresh</button>
      </div>
      {notice && <p className={`delivery-review-notice ${notice.type}`} role={notice.type === "error" ? "alert" : "status"}>{notice.message}</p>}
      {loading ? <LoadingSpinner text="Loading applications..." /> : applications.length === 0
        ? <p className="delivery-review-empty">No {filter === "ALL" ? "delivery" : filter.toLowerCase()} applications found.</p>
        : <div className="delivery-review-grid">{applications.map((user) => (
          <article className="delivery-review-card" key={user.id}>
            <div className="delivery-review-head"><h2>{user.fullName}</h2><span className={`delivery-review-badge ${user.status?.toLowerCase() || "unreviewed"}`}>{user.status || "Review required"}</span></div>
            <p className="delivery-review-email">{user.email}</p>
            <dl><div><dt>Vehicle</dt><dd>{user.vehicleType || "Not supplied"}</dd></div><div><dt>Vehicle number</dt><dd>{user.vehicleNumber || "Not supplied"}</dd></div></dl>
            <div className="delivery-review-actions">
              {user.status !== "APPROVED" && <button type="button" onClick={() => setDecision({ user, value: "APPROVED" })}>Approve</button>}
              {user.status !== "REJECTED" && <button type="button" className="reject" onClick={() => setDecision({ user, value: "REJECTED" })}>Reject</button>}
              <button type="button" className="history" aria-expanded={Boolean(audit[user.id])} onClick={() => toggleAudit(user.id)}>Review history</button>
            </div>
            {audit[user.id] && <div className="delivery-review-history"><h3>Review history</h3>{audit[user.id].length === 0
              ? <p>No decisions recorded yet.</p>
              : <ul>{audit[user.id].map((entry) => <li key={entry.id}>{entry.decision} by Admin #{entry.reviewerUserId} · {new Date(`${entry.reviewedAt}Z`).toLocaleString()}</li>)}</ul>}</div>}
          </article>
        ))}</div>}
      {decision && <ConfirmActionDialog title={`${decision.value === "APPROVED" ? "Approve" : "Reject"} delivery application?`}
        description={`${decision.user.fullName} will ${decision.value === "APPROVED" ? "become eligible for delivery assignments" : "lose delivery access. Active assignments must be reassigned first"}.`}
        confirmLabel={decision.value === "APPROVED" ? "Approve account" : "Reject account"}
        busyLabel="Saving..." busy={saving} onClose={() => { if (!saving) setDecision(null); }} onConfirm={confirm} />}
    </AdminLayout>
  );
}

export default AdminDeliveryApplications;
