// PlacementPortal.jsx
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { signOut } from "firebase/auth";
import {
  collection,
  onSnapshot,
  addDoc,
  deleteDoc,
  updateDoc,
  doc,
  serverTimestamp,
  query,
  orderBy,
  getDoc,
  setDoc,
} 
from "firebase/firestore";
import { db, auth } from "../firebase";
import "./adminpage.css";

// ─── Firestore collection references ────────────────────────────────────────
const JOBS_COL       = "jobs";
const APPLICANTS_COL = "applicants";
const SETTINGS_DOC   = "settings/totalStudents"; // single doc for the counter

// ─── Nav items ───────────────────────────────────────────────────────────────
const NAV_ITEMS = [
  { icon: "🏠", label: "Dashboard",    key: "dashboard"  },
  { icon: "💼", label: "Job Openings", key: "jobs"       },
  { icon: "👥", label: "Applicants",   key: "applicants" },
];

// ─── Spinner ─────────────────────────────────────────────────────────────────
function Spinner() {
  return <div className="spinner" />;
}

// ─── Modal: Add/Edit Job ──────────────────────────────────────────────────────
function JobModal({ onClose, onAdd, onEdit, loading, editingJob }) {
  const isEditing = !!editingJob;
  const [form, setForm] = useState(
    isEditing
      ? {
          title: editingJob.title,
          company: editingJob.company,
          type: (editingJob.tags || []).slice(0, -1).join("\n"),
          location: (editingJob.tags || [])[editingJob.tags.length - 1] || "",
        }
      : { title: "", company: "", type: "", location: "" }
  );

  const handleSubmit = async () => {
    if (!form.title.trim() || !form.company.trim() || !form.type.trim() || !form.location.trim()) return;

    const typeTags = form.type.split(/\r?\n/).map((t) => t.trim()).filter(Boolean);
    const jobData = {
      title:    form.title.trim(),
      company:  form.company.trim(),
      tags:     [...typeTags, form.location.trim()].filter(Boolean),
    };

    if (isEditing) {
      await onEdit(editingJob.id, jobData);
    } else {
      await onAdd({
        ...jobData,
        createdAt: serverTimestamp(),
      });
    }
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{isEditing ? "Edit Job Opening" : "Add Job Opening"}</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <label className="field-label">Job Title *</label>
          <input className="field-input" placeholder="e.g. Software Engineer"
            value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />

          <label className="field-label">Company *</label>
          <input className="field-input" placeholder="e.g. TechCorp"
            value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />

          <label className="field-label">Type *</label>
          <textarea className="field-input" rows="4" placeholder="e.g. Full-time / Intern"
            value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} />

          <label className="field-label">Location *</label>
          <input className="field-input" placeholder="e.g. Bengaluru / Remote"
            value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
        </div>
        <div className="modal-footer">
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={handleSubmit} disabled={loading}>
            {loading ? "Saving…" : isEditing ? "Update Job" : "Add Job"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Modal: Add Applicant ─────────────────────────────────────────────────────
function AddApplicantModal({ onClose, onAdd, jobs, loading }) {
  const [form, setForm] = useState({ name: "", email: "", phone: "", role: "", job: "", status: "Applied" });

  const handleSubmit = async () => {
    if (!form.name.trim()) return;
    await onAdd({
      name:      form.name.trim(),
      email:     form.email.trim(),
      phone:     form.phone.trim(),
      role:      form.role.trim(),
      job:       form.job,
      status:    form.status,
      createdAt: serverTimestamp(),
    });
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Add Applicant</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <label className="field-label">Student Name *</label>
          <input className="field-input" placeholder="e.g. Riya Sharma"
            value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />

          <label className="field-label">Email</label>
          <input className="field-input" placeholder="e.g. riya@email.com"
            value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />

          <label className="field-label">Phone</label>
          <input className="field-input" placeholder="e.g. +91 XXXXXXXXXX"
            value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />

          <label className="field-label">Role / Degree</label>
          <input className="field-input" placeholder="e.g. B.Tech CSE"
            value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} />

          <label className="field-label">Applied For</label>
          <select className="field-input" value={form.job}
            onChange={(e) => setForm({ ...form, job: e.target.value })}>
            <option value="">— Select Job —</option>
            {jobs.map((j) => (
              <option key={j.id} value={`${j.title} at ${j.company}`}>
                {j.title} at {j.company}
              </option>
            ))}
          </select>

          <label className="field-label">Status</label>
          <select className="field-input" value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}>
            <option value="Applied">Applied</option>
            <option value="Placed">Placed</option>
          </select>
        </div>
        <div className="modal-footer">
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={handleSubmit} disabled={loading}>
            {loading ? "Saving…" : "Add Applicant"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function PlacementPortal() {
  const navigate = useNavigate();
  const [activeNav,   setActiveNav]   = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // ── Firebase state ──────────────────────────────────────────────────────────
  const [jobs,          setJobs]          = useState([]);
  const [applicants,    setApplicants]    = useState([]);
  const [totalStudents, setTotalStudents] = useState(0);

  // ── Loading / error ─────────────────────────────────────────────────────────
  const [loadingJobs,       setLoadingJobs]       = useState(true);
  const [loadingApplicants, setLoadingApplicants] = useState(true);
  const [mutating,          setMutating]          = useState(false);
  const [error,             setError]             = useState(null);

  // ── Modal visibility ────────────────────────────────────────────────────────
  const [showAddJob,       setShowAddJob]       = useState(false);
  const [showAddApplicant, setShowAddApplicant] = useState(false);  const [editingJob,       setEditingJob]       = useState(null);
  // ── Real-time listener: jobs ────────────────────────────────────────────────
  useEffect(() => {
    const q = query(collection(db, JOBS_COL), orderBy("createdAt", "desc"));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setJobs(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setLoadingJobs(false);
      },
      (err) => { setError(err.message); setLoadingJobs(false); }
    );
    return () => unsub();
  }, []);

  // ── Real-time listener: applicants ──────────────────────────────────────────
  useEffect(() => {
    const q = query(collection(db, APPLICANTS_COL), orderBy("createdAt", "desc"));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setApplicants(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setLoadingApplicants(false);
      },
      (err) => { setError(err.message); setLoadingApplicants(false); }
    );
    return () => unsub();
  }, []);

  // ── Fetch totalStudents once (settings doc) ─────────────────────────────────
  useEffect(() => {
    const [col, docId] = SETTINGS_DOC.split("/");
    getDoc(doc(db, col, docId)).then((snap) => {
      if (snap.exists()) setTotalStudents(snap.data().value ?? 0);
    });
  }, []);

  // ── Save totalStudents to Firestore ─────────────────────────────────────────
  const saveTotalStudents = async (val) => {
    const [col, docId] = SETTINGS_DOC.split("/");
    await setDoc(doc(db, col, docId), { value: val });
  };

  // ── Derived stats ────────────────────────────────────────────────────────────
  const appliedStudents = applicants.length;
  const placedStudents  = applicants.filter((a) => a.status === "Placed").length;
  const activeJobs      = jobs.length;
  const placementPct    = appliedStudents > 0 ? Math.round((placedStudents / appliedStudents) * 100) : 0;
  const applicationPct  = totalStudents   > 0 ? Math.round((appliedStudents / totalStudents) * 100)  : 0;

  const STATS = [
    { label: "Total Students",   value: totalStudents,   icon: "👤", color: "blue",   sub: "Registered students"         },
    { label: "Applied Students", value: appliedStudents, icon: "✅", color: "green",  sub: `${applicationPct}% of total` },
    { label: "Active Jobs",      value: activeJobs,      icon: "💼", color: "orange", sub: "Open positions"              },
    { label: "Placed Students",  value: placedStudents,  icon: "🏢", color: "purple", sub: `${placementPct}% placement rate` },
  ];

  // ── Firestore write helpers ───────────────────────────────────────────────────

  // Add job
  const handleAddJob = async (jobData) => {
    setMutating(true);
    try { await addDoc(collection(db, JOBS_COL), jobData); }
    catch (e) { setError(e.message); }
    finally { setMutating(false); }
  };

  // Edit job
  const handleEditJob = async (id, jobData) => {
    setMutating(true);
    try { await updateDoc(doc(db, JOBS_COL, id), jobData); }
    catch (e) { setError(e.message); }
    finally { setMutating(false); }
  };

  // Delete job
  const handleDeleteJob = async (id) => {
    setMutating(true);
    try { await deleteDoc(doc(db, JOBS_COL, id)); }
    catch (e) { setError(e.message); }
    finally { setMutating(false); }
  };

  // Add applicant
  const handleAddApplicant = async (applicantData) => {
    setMutating(true);
    try { await addDoc(collection(db, APPLICANTS_COL), applicantData); }
    catch (e) { setError(e.message); }
    finally { setMutating(false); }
  };

  // Delete applicant
  const handleDeleteApplicant = async (id) => {
    setMutating(true);
    try { await deleteDoc(doc(db, APPLICANTS_COL, id)); }
    catch (e) { setError(e.message); }
    finally { setMutating(false); }
  };

  // Toggle applicant status
  const handleToggleStatus = async (applicant) => {
    const newStatus = applicant.status === "Placed" ? "Applied" : "Placed";
    setMutating(true);
    try { await updateDoc(doc(db, APPLICANTS_COL, applicant.id), { status: newStatus }); }
    catch (e) { setError(e.message); }
    finally { setMutating(false); }
  };

  // Logout
  const handleLogout = async () => {
    try {
      await signOut(auth);
      navigate("/");
    } catch (error) {
      setError(error.message);
    }
  };

  // ── Dashboard View ────────────────────────────────────────────────────────────
  const DashboardView = () => (
    <>
      {/* Stat Cards */}
      <div className="stats-grid">
        {STATS.map((s) => (
          <div key={s.label} className={`stat-card ${s.color}`}>
            <div className="stat-header">
              <div className="stat-icon">{s.icon}</div>
              <span className="stat-label">{s.label}</span>
            </div>
            <div className="stat-value">
              {(s.label === "Total Students" ? false : (loadingJobs || loadingApplicants))
                ? <Spinner /> : s.value}
            </div>
            <div className="stat-sub">{s.sub}</div>
          </div>
        ))}
      </div>

      {/* Total Students Input — saved to Firestore on blur */}
      <div className="panel">
        <div className="panel-title">Set Total Registered Students</div>
        <div className="inline-form">
          <input
            className="field-input"
            type="number"
            min="0"
            placeholder="Enter total student count"
            value={totalStudents === 0 ? "" : totalStudents}
            onChange={(e) => setTotalStudents(Math.max(0, parseInt(e.target.value) || 0))}
            onBlur={(e) => saveTotalStudents(Math.max(0, parseInt(e.target.value) || 0))}
          />
          <span className="inline-hint">Saved to Firestore automatically on blur.</span>
        </div>
      </div>

      <div className="cards-row">
        {/* Recent Jobs Panel */}
        <div className="panel">
          <div className="panel-title-row">
            <span className="panel-title">Recent Job Openings</span>
            <button className="btn-add" onClick={() => setShowAddJob(true)}>+ Add Job</button>
          </div>

          {loadingJobs ? (
            <div className="empty-state"><Spinner /></div>
          ) : jobs.length === 0 ? (
            <div className="empty-state">No jobs yet. Click "+ Add Job" to get started.</div>
          ) : (
            jobs.slice(0, 5).map((job) => (
              <div key={job.id} className="job-item">
                <div className="job-item-top">
                  <div className="job-title">
                    {job.title} <span>at {job.company}</span>
                  </div>
                  <div className="job-item-actions">
                    <button className="btn-edit" onClick={() => setEditingJob(job)} title="Edit">✏️</button>
                    <button className="btn-delete" onClick={() => handleDeleteJob(job.id)}>✕</button>
                  </div>
                </div>
                <div className="job-tags">
                  {(job.tags || []).map((t, idx) => t && (
                    <span 
                      key={t} 
                      className={`job-tag ${idx === (job.tags.length - 1) ? 'location-tag' : ''}`}
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            ))
          )}

          {jobs.length > 5 && (
            <button className="view-all-link" onClick={() => setActiveNav("jobs")}>
              View All {jobs.length} Jobs →
            </button>
          )}
        </div>

        {/* Recent Applications Panel */}
        <div className="panel">
          <div className="panel-title">Recent Applications</div>

          {loadingApplicants ? (
            <div className="empty-state"><Spinner /></div>
          ) : appliedStudents === 0 ? (
            <div className="empty-state">No applicants yet. Add from the Applicants tab.</div>
          ) : (
            <>
              <div className="applications-count">
                <span className="applications-num">{appliedStudents}</span>
                <span className="applications-label">Students Applied</span>
              </div>

              <div className="progress-bar-wrap">
                <div className="progress-label">
                  <span>Placement progress</span>
                  <span>{placedStudents} / {appliedStudents}</span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill purple-fill" style={{ width: `${placementPct}%` }} />
                </div>
              </div>

              <div className="progress-bar-wrap">
                <div className="progress-label">
                  <span>Application rate</span>
                  <span>{appliedStudents} / {totalStudents || "—"}</span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill green-fill" style={{ width: `${applicationPct}%` }} />
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );

  // ── Jobs View ─────────────────────────────────────────────────────────────────
  const JobsView = () => (
    <div className="panel">
      <div className="panel-title-row">
        <span className="panel-title">All Job Openings ({jobs.length})</span>
        <button className="btn-add" onClick={() => setShowAddJob(true)}>+ Add Job</button>
      </div>

      {loadingJobs ? (
        <div className="empty-state"><Spinner /></div>
      ) : jobs.length === 0 ? (
        <div className="empty-state">No jobs yet. Click "+ Add Job" to create one.</div>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>#</th><th>Job Title</th><th>Company</th><th>Tags</th><th>Action</th>
            </tr>
          </thead>
          <tbody>
            {jobs.map((job, i) => (
              <tr key={job.id}>
                <td>{i + 1}</td>
                <td>{job.title}</td>
                <td>{job.company}</td>
                <td>
                  <div className="job-tags">
                    {(job.tags || []).map((t, idx) => t && (
                      <span 
                        key={t} 
                        className={`job-tag ${idx === (job.tags.length - 1) ? 'location-tag' : ''}`}
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="action-cell">
                  <button className="btn-toggle" onClick={() => setEditingJob(job)}>
                    Edit
                  </button>
                  <button className="btn-delete-sm" onClick={() => handleDeleteJob(job.id)}>
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );

  // ── Applicants View ───────────────────────────────────────────────────────────
  const ApplicantsView = () => (
    <div className="panel">
      <div className="panel-title-row">
        <span className="panel-title">All Applicants ({applicants.length})</span>
        <button className="btn-add" onClick={() => setShowAddApplicant(true)}>+ Add Applicant</button>
      </div>

      {loadingApplicants ? (
        <div className="empty-state"><Spinner /></div>
      ) : applicants.length === 0 ? (
        <div className="empty-state">No applicants yet. Click "+ Add Applicant" to add one.</div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th><th>Student Name</th><th>Email</th><th>Phone</th><th>Role</th><th>Applied For</th><th>Status</th><th>Action</th>
              </tr>
            </thead>
            <tbody>
              {applicants.map((a, i) => (
                <tr key={a.id}>
                  <td>{i + 1}</td>
                  <td><strong>{a.name || a.studentName || "—"}</strong></td>
                  <td style={{ fontSize: "12px", color: "var(--text-muted)" }}>{a.email || a.studentEmail || "—"}</td>
                  <td style={{ fontSize: "12px", color: "var(--text-muted)" }}>{a.phone || a.studentPhone || "—"}</td>
                  <td style={{ fontSize: "12px" }}>{a.role || a.studentRole || "—"}</td>
                  <td>{a.job || "—"}</td>
                  <td>
                    <span className={`status-badge ${a.status === "Placed" ? "placed" : "applied"}`}>
                      {a.status}
                    </span>
                  </td>
                  <td className="action-cell">
                    <button className="btn-toggle" onClick={() => handleToggleStatus(a)}>
                      {a.status === "Placed" ? "Unplace" : "Mark Placed"}
                    </button>
                    <button className="btn-delete-sm" onClick={() => handleDeleteApplicant(a.id)}>
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  // ── Render ────────────────────────────────────────────────────────────────────
  return (
    <div className="portal-root">
      {/* Global error toast */}
      {error && (
        <div className="error-toast">
          ⚠️ {error}
          <button onClick={() => setError(null)}>✕</button>
        </div>
      )}

      {sidebarOpen && (
        <div className="overlay" onClick={() => setSidebarOpen(false)} />
      )}

      {(showAddJob || editingJob) && (
        <JobModal
          onClose={() => { setShowAddJob(false); setEditingJob(null); }}
          onAdd={handleAddJob}
          onEdit={handleEditJob}
          loading={mutating}
          editingJob={editingJob}
        />
      )}
      {showAddApplicant && (
        <AddApplicantModal
          onClose={() => setShowAddApplicant(false)}
          onAdd={handleAddApplicant}
          jobs={jobs}
          loading={mutating}
        />
      )}

      {/* SIDEBAR */}
      <aside className={`sidebar${sidebarOpen ? " open" : ""}`}>
        <div className="sidebar-logo">
          <div className="sidebar-logo-icon">🏛️</div>
          <span className="sidebar-logo-text">Placement Portal</span>
        </div>
        <nav className="sidebar-nav">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.key}
              className={`nav-item${activeNav === item.key ? " active" : ""}`}
              onClick={() => { setActiveNav(item.key); setSidebarOpen(false); }}
            >
              <span className="nav-icon">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <button className="nav-item" onClick={handleLogout}>
            <span className="nav-icon">⏻</span> Logout
          </button>
        </div>
      </aside>

      {/* MAIN */}
      <div className="main">
        <header className="topbar">
          <div className="topbar-left">
            <button className="hamburger" onClick={() => setSidebarOpen(true)}>☰</button>
            <h1 className="topbar-title">Placement Officer Dashboard</h1>
          </div>
          <div className="topbar-actions">
            {mutating && <div className="saving-pill">Saving…</div>}
            <div className="icon-btn">🔔<span className="badge" /></div>
            <div className="icon-btn">📍</div>
            <div className="avatar">PO</div>
          </div>
        </header>

        <main className="content">
          {activeNav === "dashboard"  && <DashboardView />}
          {activeNav === "jobs"       && <JobsView />}
          {activeNav === "applicants" && <ApplicantsView />}
        </main>

        <div className="bottom-bar">
          <button className="cta-btn" onClick={() => setActiveNav("applicants")}>
            👥 View All Applicants
          </button>
        </div>
      </div>
    </div>
  );
}