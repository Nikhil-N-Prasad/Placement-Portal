import { useState, useEffect, useCallback } from "react";
import {
  collection,
  onSnapshot,
  addDoc,
  serverTimestamp,
  query,
  orderBy,
} from "firebase/firestore";
import { db } from "../firebase";

/* ─── helpers ─── */
function useLocalStorage(key, initial) {
  const [val, setVal] = useState(() => {
    try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : initial; }
    catch { return initial; }
  });
  const set = useCallback(v => {
    setVal(v);
    try { localStorage.setItem(key, JSON.stringify(v)); } catch {}
  }, [key]);
  return [val, set];
}

function today() { return new Date().toISOString().split("T")[0]; }
function timeAgo() { return new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit" }).format(new Date()); }
function initials(name) { if (!name) return "U"; return name.split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2); }
function avgMatch(jobs) {
  if (!jobs.length) return null;
  return Math.round(jobs.reduce((s, j) => s + Number(j.match || 0), 0) / jobs.length);
}
function scoreColor(s) { return s >= 70 ? "#22c55e" : s >= 40 ? "#f97316" : "#ef4444"; }
function scoreLabel(s) { return s >= 75 ? "Excellent Match" : s >= 50 ? "Good Match" : "Needs Improvement"; }

/* ─── sub-components ─── */
function ScoreRing({ score = 0, max = 100, size = 130, stroke = 10, color = "#22c55e" }) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (Math.min(score, max) / max) * circ;
  return (
    <div style={{ position: "relative", width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="#e5e7eb" strokeWidth={stroke} />
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={stroke}
          strokeDasharray={circ} strokeDashoffset={offset} strokeLinecap="round"
          style={{ transition: "stroke-dashoffset 0.9s cubic-bezier(.4,0,.2,1)" }} />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
        <span style={{ fontFamily: "'Sora',sans-serif", fontSize: 28, fontWeight: 700 }}>{score || "—"}</span>
        <span style={{ fontSize: 11, color: "var(--text-muted)" }}>/100</span>
      </div>
    </div>
  );
}

function MiniRing({ percent = 0, size = 72, color = "#22c55e" }) {
  const stroke = 7, r = (size - stroke) / 2, circ = 2 * Math.PI * r;
  const offset = circ - (Math.min(percent, 100) / 100) * circ;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: "rotate(-90deg)" }}>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="#e5e7eb" strokeWidth={stroke} />
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={stroke}
        strokeDasharray={circ} strokeDashoffset={offset} strokeLinecap="round"
        style={{ transition: "stroke-dashoffset 0.9s cubic-bezier(.4,0,.2,1)" }} />
    </svg>
  );
}

const STATUS_BADGE = {
  "Analyzed": "badge-analyzed", "Pending": "badge-pending",
  "Under Review": "badge-review", "Shortlisted": "badge-shortlisted",
  "Application Submitted": "badge-submitted", "Rejected": "badge-rejected",
  "Offer Received": "badge-analyzed",
};
function Badge({ status }) { return <span className={`badge ${STATUS_BADGE[status] || "badge-pending"}`}>{status}</span>; }
function Empty({ msg = "Nothing here yet." }) { return <div className="empty-state">{msg}</div>; }
function Toast({ message }) { return message ? <div className="toast show">{message}</div> : null; }

/* ─── Application Modal ─── */
function ApplyJobModal({ onClose, job, profile, onSubmit, loading }) {
  const [submitted, setSubmitted] = useState(false);

  const handleApply = async () => {
    if (!profile.name || !profile.email) {
      alert("Please complete your profile (name and email) before applying.");
      return;
    }
    await onSubmit({
      studentName: profile.name,
      studentEmail: profile.email,
      studentPhone: profile.phone || "",
      studentRole: profile.role || "",
      studentOrg: profile.org || "",
      jobTitle: job.title,
      jobCompany: job.company,
      job: `${job.title} at ${job.company}`,
      status: "Applied",
      createdAt: serverTimestamp(),
    });
    setSubmitted(true);
    setTimeout(() => onClose(), 1500);
  };

  if (submitted) {
    return (
      <div className="modal-backdrop" onClick={onClose}>
        <div className="modal" onClick={(e) => e.stopPropagation()}>
          <div style={{ padding: "40px", textAlign: "center" }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>✅</div>
            <h3 style={{ fontFamily: "'Sora',sans-serif", marginBottom: 8 }}>Application Submitted!</h3>
            <p style={{ color: "var(--text-muted)", fontSize: 13 }}>Good luck! The admin will review your application.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Apply for Job</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <div style={{ marginBottom: 16, padding: "12px", background: "var(--purple-light)", borderRadius: "8px" }}>
            <div style={{ fontWeight: 700, fontSize: 15, color: "var(--primary)" }}>{job.title}</div>
            <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 3 }}>{job.company}</div>
          </div>
          
          <div style={{ background: "var(--blue-light)", padding: "12px", borderRadius: "8px", marginBottom: 16 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: "var(--primary)", marginBottom: 6 }}>Your Details:</div>
            <div style={{ fontSize: 13 }}>
              <div><strong>Name:</strong> {profile.name || "—"}</div>
              <div><strong>Email:</strong> {profile.email || "—"}</div>
              <div><strong>Phone:</strong> {profile.phone || "Not provided"}</div>
              <div><strong>Role:</strong> {profile.role || "—"}</div>
              <div><strong>Institute:</strong> {profile.org || "—"}</div>
            </div>
          </div>

          <p style={{ fontSize: 12, color: "var(--text-muted)" }}>By applying, you agree to submit your profile to the hiring team for review.</p>
        </div>
        <div className="modal-footer">
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={handleApply} disabled={loading}>
            {loading ? "Applying…" : "Submit Application"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Posted Jobs Page ─── */
function PostedJobsPage({ firebaseJobs, profile, onApply, loading, showToast }) {
  const [selectedJob, setSelectedJob] = useState(null);

  if (selectedJob) {
    return (
      <ApplyJobModal
        job={selectedJob}
        profile={profile}
        onSubmit={onApply}
        loading={loading}
        onClose={() => setSelectedJob(null)}
      />
    );
  }

  return (
    <>
      <div className="welcome-header">
        <h1>Posted Job Opportunities</h1>
        <p>Browse and apply to job openings posted by the placement team.</p>
      </div>
      <div className="card">
        <div className="card-header"><span className="card-title">Available Jobs ({firebaseJobs.length})</span></div>
        {firebaseJobs.length === 0 ? (
          <div style={{ padding: "20px" }}><Empty msg="No job openings available yet. Check back soon!" /></div>
        ) : (
          <div style={{ padding: "0 20px 16px" }}>
            {firebaseJobs.map((job, idx) => (
              <div
                key={job.id}
                style={{
                  padding: "14px 0",
                  borderBottom: idx < firebaseJobs.length - 1 ? "1px solid var(--border)" : "none",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                  <div>
                    <div style={{ fontFamily: "'Sora',sans-serif", fontWeight: 700, fontSize: 15, color: "var(--primary)" }}>
                      {job.title}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{job.company}</div>
                  </div>
                  <button
                    className="btn-primary"
                    style={{ padding: "7px 14px", fontSize: 12 }}
                    onClick={() => setSelectedJob(job)}
                  >
                    Apply Now
                  </button>
                </div>
                {job.tags && job.tags.length > 0 && (
                  <div className="skills-chips" style={{ marginTop: 8 }}>
                    {job.tags.map((tag) => (
                      <span key={tag} className="chip" style={{ border: "1px solid var(--primary)", color: "var(--primary)", background: "var(--purple-light)" }}>
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}


/* ─── PAGES ─── */
function DashboardPage({ profile, resumes, jobs, apps, skillGaps, notifications, mockTests, analysis, setActivePage }) {
  const avg = avgMatch(jobs);
  const latestAnalysis = analysis[analysis.length - 1];
  const latestMock = mockTests[mockTests.length - 1];

  return (
    <>
      <div className="welcome-header">
        <h1>Welcome back, {profile.name || "there"}! 👋</h1>
        <p>Let's improve your resume and land your dream job.</p>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-card-top"><div className="stat-icon purple">📄</div><div><div className="stat-label">Resumes</div><div className="stat-value">{resumes.length}</div><div className="stat-sub">Uploaded</div></div></div>
          <button className="stat-link" onClick={() => setActivePage("resumes")}>View All →</button>
        </div>
        <div className="stat-card">
          <div className="stat-card-top"><div className="stat-icon green">💼</div><div><div className="stat-label">Job Applications</div><div className="stat-value">{apps.length}</div><div className="stat-sub">Applied</div></div></div>
          <button className="stat-link" onClick={() => setActivePage("applications")}>View All →</button>
        </div>
        <div className="stat-card">
          <div className="stat-card-top"><div className="stat-icon orange">📈</div><div><div className="stat-label">Match Score (Avg.)</div><div className="stat-value">{avg !== null ? `${avg}%` : "—"}</div><div className="stat-sub">Average</div></div></div>
          <button className="stat-link" onClick={() => setActivePage("jobs")}>View Details →</button>
        </div>
        <div className="stat-card">
          <div className="stat-card-top"><div className="stat-icon blue">🧪</div><div><div className="stat-label">Mock Test</div>
            {latestMock
              ? <div className="stat-value" style={{ color: scoreColor(Number(latestMock.score)) }}>{latestMock.score}/100</div>
              : <div className="stat-not-attempted">Not Attempted</div>}
          </div></div>
          <button className="stat-link" onClick={() => setActivePage("mock")}>{latestMock ? "View History →" : "Take Test →"}</button>
        </div>
      </div>

      <div className="dashboard-grid">
        {/* My Resumes */}
        <div className="card">
          <div className="card-header"><span className="card-title">My Resumes</span><button className="btn-primary" onClick={() => setActivePage("resumes")}>+ Upload New</button></div>
          <div className="resume-list">
            {resumes.length === 0 ? <Empty msg="No resumes yet. Add one in My Resumes." />
              : [...resumes].reverse().slice(0, 3).map((r, i) => (
                <div className="resume-item" key={i}>
                  <div className="pdf-icon">PDF</div>
                  <div className="resume-info"><div className="resume-name">{r.name}</div><div className="resume-date">Uploaded on {r.date}</div></div>
                  <Badge status={r.status} />
                </div>
              ))}
          </div>
          <div className="card-footer"><button className="stat-link" onClick={() => setActivePage("resumes")}>View All Resumes →</button></div>
        </div>

        {/* AI Analyzer */}
        <div className="card">
          <div className="card-header"><span className="card-title">AI Resume Analyzer</span></div>
          <div className="analyzer-body">
            {latestAnalysis ? (
              <>
                <ScoreRing score={Number(latestAnalysis.score)} color={scoreColor(Number(latestAnalysis.score))} />
                <div className="score-label" style={{ color: scoreColor(Number(latestAnalysis.score)) }}>{scoreLabel(Number(latestAnalysis.score))}</div>
                <div className="score-desc">{latestAnalysis.notes || "Keep improving!"}</div>
              </>
            ) : (
              <><ScoreRing score={0} color="#e5e7eb" />
                <div className="score-label" style={{ color: "var(--text-muted)" }}>No Analysis Yet</div>
                <div className="score-desc">Add a resume and log your analysis score.</div></>
            )}
            <button className="btn-outline" onClick={() => setActivePage("analyzer")}>View Full Analysis →</button>
          </div>
        </div>

        {/* Job Matching */}
        <div className="card">
          <div className="card-header"><span className="card-title">Job Matching</span></div>
          <div className="job-card-body">
            {jobs.length === 0 ? <Empty msg="No jobs added. Go to Job Matching." /> : (() => {
              const top = [...jobs].sort((a, b) => Number(b.match) - Number(a.match))[0];
              return (<>
                <div style={{ fontFamily: "'Sora',sans-serif", fontWeight: 700, fontSize: 16, color: "var(--primary)", marginBottom: 2 }}>{top.title}</div>
                <div className="job-company">{top.company}</div>
                <div className="job-match-row">
                  <div><div className="job-match-label">Match Score</div><div className="job-match-score" style={{ color: scoreColor(Number(top.match)) }}>{top.match}%</div></div>
                  <MiniRing percent={Number(top.match)} color={scoreColor(Number(top.match))} size={70} />
                </div>
                {top.skills && <><div className="skills-label">Top Matching Skills</div><div className="skills-chips">{top.skills.split(",").map(s => <span key={s} className="chip chip-match">{s.trim()}</span>)}</div></>}
                {top.missing && <><div className="skills-label">Missing Skills</div><div className="skills-chips">{top.missing.split(",").map(s => <span key={s} className="chip chip-missing">{s.trim()}</span>)}</div></>}
                <button className="btn-outline" style={{ marginTop: 10, width: "100%" }} onClick={() => setActivePage("jobs")}>View All Jobs →</button>
              </>);
            })()}
          </div>
        </div>

        {/* Applications */}
        <div className="card">
          <div className="card-header"><span className="card-title">My Applications</span></div>
          <div className="app-list">
            {apps.length === 0 ? <Empty msg="No applications yet." />
              : [...apps].reverse().slice(0, 4).map((a, i) => (
                <div className="app-item" key={i}>
                  <div><div className="app-title">{a.title}</div><div className="app-company">{a.company}</div></div>
                  <Badge status={a.status} />
                </div>
              ))}
          </div>
          <div className="card-footer"><button className="stat-link" onClick={() => setActivePage("applications")}>View All Applications →</button></div>
        </div>

        {/* Right Column */}
        <div className="right-col">
          <div className="card">
            <div className="card-header"><span className="card-title">Skill Gap Analyzer</span></div>
            <div className="skill-gap-body">
              <div className="skill-sub">Top Skill Gaps</div>
              {skillGaps.length === 0 ? <Empty msg="No skill gaps added." />
                : skillGaps.slice(0, 4).map((s, i) => {
                  const c = s.priority === "High" ? { bg: "var(--red-light)", color: "var(--red)" }
                    : s.priority === "Medium" ? { bg: "var(--orange-light)", color: "var(--orange)" }
                    : { bg: "var(--green-light)", color: "#15803d" };
                  return <div className="skill-gap-item" key={i}>
                    <span className="skill-priority" style={c}>{s.priority}</span>
                    <span className="skill-name">{s.name}</span>
                  </div>;
                })}
            </div>
            <div className="card-footer"><button className="btn-outline" style={{ width: "100%" }} onClick={() => setActivePage("skills")}>View Full Report →</button></div>
          </div>

          <div className="card">
            <div className="card-header"><span className="card-title">Notifications</span><button className="stat-link" onClick={() => setActivePage("notifications")}>View All →</button></div>
            <div className="notif-body">
              {notifications.length === 0 ? <Empty msg="No notifications yet." />
                : [...notifications].reverse().slice(0, 3).map((n, i) => (
                  <div className="notif-item" key={i}>
                    <div className="notif-dot" /><div className="notif-text">{n.text}</div><div className="notif-time">{n.time}</div>
                  </div>
                ))}
            </div>
          </div>

          <div className="card">
            <div className="card-header"><span className="card-title">Mock Test</span></div>
            <div className="mock-body">
              {mockTests.length > 0 ? (
                <><div className="mock-meta">{mockTests.length} test{mockTests.length > 1 ? "s" : ""} taken</div>
                  <div className="mock-desc">Last score: <strong>{latestMock.score}/100</strong>{latestMock.notes ? ` · ${latestMock.notes}` : ""}</div></>
              ) : (
                <><div className="mock-meta">No tests taken yet</div><div className="mock-desc">Test your skills and assess your preparation.</div></>
              )}
              <button className="btn-primary btn-primary-full" onClick={() => setActivePage("mock")}>{mockTests.length ? "Log Another Test →" : "Start Mock Test →"}</button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function ResumesPage({ resumes, setResumes, pushNotif, showToast }) {
  const [form, setForm] = useState({ name: "", date: today(), status: "Analyzed", score: "" });
  const f = (k, v) => setForm(p => ({ ...p, [k]: v }));
  function add() {
    if (!form.name.trim()) return showToast("Enter a resume name.");
    setResumes(r => [...r, { ...form, id: Date.now() }]);
    pushNotif(`Resume "${form.name}" added — ${form.status}.`);
    setForm({ name: "", date: today(), status: "Analyzed", score: "" });
    showToast("Resume added!");
  }
  function remove(id) { setResumes(r => r.filter(x => x.id !== id)); showToast("Deleted."); }
  return (
    <>
      <div className="welcome-header"><h1>My Resumes</h1><p>Upload and manage your resumes.</p></div>
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header"><span className="card-title">Add Resume</span></div>
        <div className="form-section">
          <div className="form-grid-2">
            <div className="form-row"><label className="form-label">Resume Name</label><input className="form-input" placeholder="e.g. Ananya_Resume_2024.pdf" value={form.name} onChange={e => f("name", e.target.value)} /></div>
            <div className="form-row"><label className="form-label">Upload Date</label><input className="form-input" type="date" value={form.date} onChange={e => f("date", e.target.value)} /></div>
          </div>
          <div className="form-grid-2">
            <div className="form-row"><label className="form-label">Status</label>
              <select className="form-input" value={form.status} onChange={e => f("status", e.target.value)}><option>Analyzed</option><option>Pending</option></select></div>
            <div className="form-row"><label className="form-label">AI Score (/100)</label><input className="form-input" placeholder="e.g. 78" value={form.score} onChange={e => f("score", e.target.value)} /></div>
          </div>
          <button className="btn-primary" onClick={add}>+ Add Resume</button>
        </div>
      </div>
      <div className="card">
        <div className="card-header"><span className="card-title">All Resumes ({resumes.length})</span></div>
        <div className="resume-list">
          {resumes.length === 0 ? <Empty msg="No resumes added yet." />
            : [...resumes].reverse().map(r => (
              <div className="resume-item" key={r.id}>
                <div className="pdf-icon">PDF</div>
                <div className="resume-info"><div className="resume-name">{r.name}</div><div className="resume-date">Uploaded {r.date}{r.score ? ` · Score: ${r.score}/100` : ""}</div></div>
                <Badge status={r.status} />
                <button className="icon-btn" onClick={() => remove(r.id)}>✕</button>
              </div>
            ))}
        </div>
      </div>
    </>
  );
}

function AnalyzerPage({ resumes, analysis, setAnalysis, showToast }) {
  const [form, setForm] = useState({ resume: "", score: "", notes: "" });
  const f = (k, v) => setForm(p => ({ ...p, [k]: v }));
  function save() {
    if (!form.score) return showToast("Enter a score.");
    setAnalysis(a => [...a, { ...form, id: Date.now() }]);
    setForm({ resume: "", score: "", notes: "" });
    showToast("Analysis saved!");
  }
  function remove(id) { setAnalysis(a => a.filter(x => x.id !== id)); showToast("Deleted."); }
  const latest = analysis[analysis.length - 1];
  return (
    <>
      <div className="welcome-header"><h1>AI Resume Analyzer</h1><p>Log and track your resume analysis scores.</p></div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18, marginBottom: 20 }}>
        <div className="card">
          <div className="card-header"><span className="card-title">Log Analysis</span></div>
          <div className="form-section">
            <div className="form-row"><label className="form-label">Select Resume</label>
              <select className="form-input" value={form.resume} onChange={e => f("resume", e.target.value)}>
                <option value="">-- Select Resume --</option>
                {resumes.map(r => <option key={r.id}>{r.name}</option>)}
              </select></div>
            <div className="form-row"><label className="form-label">Score (/100)</label><input className="form-input" placeholder="e.g. 78" value={form.score} onChange={e => f("score", e.target.value)} /></div>
            <div className="form-row"><label className="form-label">Feedback Notes</label><textarea className="form-input" rows={3} placeholder="e.g. Well-structured. Improve project section." value={form.notes} onChange={e => f("notes", e.target.value)} /></div>
            <button className="btn-primary" onClick={save}>Save Analysis</button>
          </div>
        </div>
        <div className="card">
          <div className="card-header"><span className="card-title">Latest Result</span></div>
          <div className="analyzer-body">
            {latest ? (
              <><ScoreRing score={Number(latest.score)} color={scoreColor(Number(latest.score))} />
                <div className="score-label" style={{ color: scoreColor(Number(latest.score)) }}>{scoreLabel(Number(latest.score))}</div>
                <div className="score-desc">{latest.notes || "Keep improving!"}</div>
                {latest.resume && <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>Resume: {latest.resume}</div>}</>
            ) : <><ScoreRing score={0} color="#e5e7eb" /><div className="score-desc" style={{ marginTop: 12 }}>No analysis logged yet.</div></>}
          </div>
        </div>
      </div>
      {analysis.length > 0 && (
        <div className="card">
          <div className="card-header"><span className="card-title">History</span></div>
          <div style={{ padding: "0 20px 16px" }}>
            {[...analysis].reverse().map(a => (
              <div key={a.id} style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 0", borderBottom: "1px solid var(--border)" }}>
                <div style={{ width: 50, height: 50, borderRadius: "50%", border: `3px solid ${scoreColor(Number(a.score))}`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Sora',sans-serif", fontWeight: 700, fontSize: 15, flexShrink: 0, color: scoreColor(Number(a.score)) }}>{a.score}</div>
                <div style={{ flex: 1 }}><div style={{ fontWeight: 600, fontSize: 13 }}>{a.resume || "—"}</div><div style={{ fontSize: 12, color: "var(--text-muted)" }}>{a.notes || "No notes"}</div></div>
                <button className="icon-btn" onClick={() => remove(a.id)}>✕</button>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

function SkillsPage({ skillGaps, setSkillGaps, showToast }) {
  const [form, setForm] = useState({ name: "", priority: "High" });
  function add() {
    if (!form.name.trim()) return showToast("Enter a skill name.");
    setSkillGaps(s => [...s, { ...form, id: Date.now() }]);
    setForm({ name: "", priority: "High" });
    showToast("Skill gap added!");
  }
  function remove(id) { setSkillGaps(s => s.filter(x => x.id !== id)); showToast("Deleted."); }
  const priColor = p => p === "High" ? { bg: "var(--red-light)", color: "var(--red)" } : p === "Medium" ? { bg: "var(--orange-light)", color: "var(--orange)" } : { bg: "var(--green-light)", color: "#15803d" };
  return (
    <>
      <div className="welcome-header"><h1>Skill Gap Analyzer</h1><p>Track skills you need for your target roles.</p></div>
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header"><span className="card-title">Add Skill Gap</span></div>
        <div className="form-section">
          <div className="form-grid-2">
            <div className="form-row"><label className="form-label">Skill Name</label><input className="form-input" placeholder="e.g. System Design" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} /></div>
            <div className="form-row"><label className="form-label">Priority</label>
              <select className="form-input" value={form.priority} onChange={e => setForm(p => ({ ...p, priority: e.target.value }))}><option>High</option><option>Medium</option><option>Low</option></select></div>
          </div>
          <button className="btn-primary" onClick={add}>+ Add Skill</button>
        </div>
      </div>
      <div className="card">
        <div className="card-header"><span className="card-title">All Skill Gaps ({skillGaps.length})</span></div>
        <div className="skill-gap-body">
          {skillGaps.length === 0 ? <Empty msg="No skill gaps recorded yet." />
            : skillGaps.map(s => (
              <div className="skill-gap-item" key={s.id}>
                <span className="skill-priority" style={priColor(s.priority)}>{s.priority}</span>
                <span className="skill-name" style={{ flex: 1 }}>{s.name}</span>
                <button className="icon-btn" onClick={() => remove(s.id)}>✕</button>
              </div>
            ))}
        </div>
      </div>
    </>
  );
}

function JobsPage({ jobs, setJobs, pushNotif, showToast }) {
  const [form, setForm] = useState({ title: "", company: "", match: "", skills: "", missing: "" });
  const f = (k, v) => setForm(p => ({ ...p, [k]: v }));
  function add() {
    if (!form.title.trim() || !form.company.trim()) return showToast("Enter job title and company.");
    setJobs(j => [...j, { ...form, id: Date.now() }]);
    pushNotif(`New job: ${form.title} at ${form.company} (${form.match || 0}% match).`);
    setForm({ title: "", company: "", match: "", skills: "", missing: "" });
    showToast("Job added!");
  }
  function remove(id) { setJobs(j => j.filter(x => x.id !== id)); showToast("Deleted."); }
  return (
    <>
      <div className="welcome-header"><h1>Job Matching</h1><p>Add jobs and track your compatibility.</p></div>
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header"><span className="card-title">Add Job</span></div>
        <div className="form-section">
          <div className="form-grid-2">
            <div className="form-row"><label className="form-label">Job Title</label><input className="form-input" placeholder="e.g. Software Engineer" value={form.title} onChange={e => f("title", e.target.value)} /></div>
            <div className="form-row"><label className="form-label">Company</label><input className="form-input" placeholder="e.g. Company XYZ" value={form.company} onChange={e => f("company", e.target.value)} /></div>
          </div>
          <div className="form-grid-2">
            <div className="form-row"><label className="form-label">Match Score (%)</label><input className="form-input" placeholder="e.g. 85" value={form.match} onChange={e => f("match", e.target.value)} /></div>
            <div className="form-row"><label className="form-label">Matching Skills (comma-sep)</label><input className="form-input" placeholder="Java, SQL, OOPs" value={form.skills} onChange={e => f("skills", e.target.value)} /></div>
          </div>
          <div className="form-row"><label className="form-label">Missing Skills (comma-sep)</label><input className="form-input" placeholder="System Design, AWS, Docker" value={form.missing} onChange={e => f("missing", e.target.value)} /></div>
          <button className="btn-primary" onClick={add}>+ Add Job</button>
        </div>
      </div>
      <div className="card">
        <div className="card-header"><span className="card-title">All Jobs ({jobs.length})</span></div>
        <div style={{ padding: "0 20px 16px" }}>
          {jobs.length === 0 ? <Empty msg="No jobs added yet." />
            : [...jobs].reverse().map(j => (
              <div key={j.id} style={{ padding: "14px 0", borderBottom: "1px solid var(--border)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                  <div><div style={{ fontFamily: "'Sora',sans-serif", fontWeight: 700, fontSize: 15, color: "var(--primary)" }}>{j.title}</div><div style={{ fontSize: 12, color: "var(--text-muted)" }}>{j.company}</div></div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div style={{ textAlign: "right" }}><div style={{ fontSize: 11, color: "var(--text-muted)" }}>Match</div><div style={{ fontFamily: "'Sora',sans-serif", fontSize: 22, fontWeight: 700, color: scoreColor(Number(j.match)) }}>{j.match || 0}%</div></div>
                    <MiniRing percent={Number(j.match)} color={scoreColor(Number(j.match))} size={58} />
                    <button className="icon-btn" onClick={() => remove(j.id)}>✕</button>
                  </div>
                </div>
                {j.skills && <div className="skills-chips" style={{ marginBottom: 4 }}>{j.skills.split(",").map(s => <span key={s} className="chip chip-match">{s.trim()}</span>)}</div>}
                {j.missing && <div className="skills-chips">{j.missing.split(",").map(s => <span key={s} className="chip chip-missing">{s.trim()}</span>)}</div>}
              </div>
            ))}
        </div>
      </div>
    </>
  );
}

function ApplicationsPage({ apps, setApps, pushNotif, showToast }) {
  const [form, setForm] = useState({ title: "", company: "", status: "Under Review", date: today() });
  const f = (k, v) => setForm(p => ({ ...p, [k]: v }));
  const STATUSES = ["Under Review", "Shortlisted", "Application Submitted", "Rejected", "Offer Received"];
  function add() {
    if (!form.title.trim() || !form.company.trim()) return showToast("Enter job title and company.");
    setApps(a => [...a, { ...form, id: Date.now() }]);
    pushNotif(`Application for ${form.title} at ${form.company} — ${form.status}.`);
    setForm({ title: "", company: "", status: "Under Review", date: today() });
    showToast("Application added!");
  }
  function updateStatus(id, status) { setApps(a => a.map(x => x.id === id ? { ...x, status } : x)); }
  function remove(id) { setApps(a => a.filter(x => x.id !== id)); showToast("Deleted."); }
  return (
    <>
      <div className="welcome-header"><h1>My Applications</h1><p>Track every job application and its status.</p></div>
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header"><span className="card-title">Add Application</span></div>
        <div className="form-section">
          <div className="form-grid-2">
            <div className="form-row"><label className="form-label">Job Title</label><input className="form-input" placeholder="e.g. Software Engineer" value={form.title} onChange={e => f("title", e.target.value)} /></div>
            <div className="form-row"><label className="form-label">Company</label><input className="form-input" placeholder="e.g. Company XYZ" value={form.company} onChange={e => f("company", e.target.value)} /></div>
          </div>
          <div className="form-grid-2">
            <div className="form-row"><label className="form-label">Status</label>
              <select className="form-input" value={form.status} onChange={e => f("status", e.target.value)}>{STATUSES.map(s => <option key={s}>{s}</option>)}</select></div>
            <div className="form-row"><label className="form-label">Applied Date</label><input className="form-input" type="date" value={form.date} onChange={e => f("date", e.target.value)} /></div>
          </div>
          <button className="btn-primary" onClick={add}>+ Add Application</button>
        </div>
      </div>
      <div className="card">
        <div className="card-header"><span className="card-title">All Applications ({apps.length})</span></div>
        <div style={{ padding: "0 20px 16px" }}>
          {apps.length === 0 ? <Empty msg="No applications added yet." />
            : [...apps].reverse().map(a => (
              <div className="app-item" key={a.id}>
                <div><div className="app-title">{a.title}</div><div className="app-company">{a.company}{a.date ? ` · ${a.date}` : ""}</div></div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <select className="form-input" style={{ padding: "4px 8px", fontSize: 12, width: "auto" }} value={a.status} onChange={e => updateStatus(a.id, e.target.value)}>{STATUSES.map(s => <option key={s}>{s}</option>)}</select>
                  <Badge status={a.status} />
                  <button className="icon-btn" onClick={() => remove(a.id)}>✕</button>
                </div>
              </div>
            ))}
        </div>
      </div>
    </>
  );
}

function MockTestPage({ mockTests, setMockTests, pushNotif, showToast }) {
  const [form, setForm] = useState({ score: "", date: today(), notes: "" });
  const f = (k, v) => setForm(p => ({ ...p, [k]: v }));
  function add() {
    if (!form.score) return showToast("Enter a score.");
    setMockTests(m => [...m, { ...form, id: Date.now() }]);
    pushNotif(`Mock test logged: ${form.score}/100.`);
    setForm({ score: "", date: today(), notes: "" });
    showToast("Test result logged!");
  }
  function remove(id) { setMockTests(m => m.filter(x => x.id !== id)); showToast("Deleted."); }
  const avg = mockTests.length ? Math.round(mockTests.reduce((s, m) => s + Number(m.score), 0) / mockTests.length) : null;
  const best = mockTests.length ? Math.max(...mockTests.map(m => Number(m.score))) : null;
  const latest = mockTests[mockTests.length - 1];
  return (
    <>
      <div className="welcome-header"><h1>Mock Test</h1><p>Record and track your mock test performance.</p></div>
      {mockTests.length > 0 && (
        <div className="stat-grid" style={{ marginBottom: 20 }}>
          <div className="stat-card"><div className="stat-card-top"><div className="stat-icon green">🏆</div><div><div className="stat-label">Best Score</div><div className="stat-value" style={{ color: scoreColor(best) }}>{best}/100</div></div></div></div>
          <div className="stat-card"><div className="stat-card-top"><div className="stat-icon purple">📊</div><div><div className="stat-label">Average Score</div><div className="stat-value" style={{ color: scoreColor(avg) }}>{avg}/100</div></div></div></div>
          <div className="stat-card"><div className="stat-card-top"><div className="stat-icon blue">🧪</div><div><div className="stat-label">Tests Taken</div><div className="stat-value">{mockTests.length}</div></div></div></div>
          <div className="stat-card"><div className="stat-card-top"><div className="stat-icon orange">📈</div><div><div className="stat-label">Last Score</div><div className="stat-value" style={{ color: scoreColor(Number(latest.score)) }}>{latest.score}/100</div></div></div></div>
        </div>
      )}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header"><span className="card-title">Log Test Result</span></div>
        <div className="form-section">
          <div className="form-grid-2">
            <div className="form-row"><label className="form-label">Score (/100)</label><input className="form-input" placeholder="e.g. 72" value={form.score} onChange={e => f("score", e.target.value)} /></div>
            <div className="form-row"><label className="form-label">Date</label><input className="form-input" type="date" value={form.date} onChange={e => f("date", e.target.value)} /></div>
          </div>
          <div className="form-row"><label className="form-label">Notes (optional)</label><input className="form-input" placeholder="e.g. Weak in DSA section" value={form.notes} onChange={e => f("notes", e.target.value)} /></div>
          <button className="btn-primary" onClick={add}>Log Result</button>
        </div>
      </div>
      <div className="card">
        <div className="card-header"><span className="card-title">Test History</span></div>
        <div style={{ padding: "0 20px 16px" }}>
          {mockTests.length === 0 ? <Empty msg="No tests logged yet." />
            : [...mockTests].reverse().map(m => (
              <div key={m.id} style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 0", borderBottom: "1px solid var(--border)" }}>
                <div style={{ width: 50, height: 50, borderRadius: "50%", border: `3px solid ${scoreColor(Number(m.score))}`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Sora',sans-serif", fontWeight: 700, fontSize: 15, flexShrink: 0, color: scoreColor(Number(m.score)) }}>{m.score}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ height: 6, background: "#e5e7eb", borderRadius: 3, overflow: "hidden", marginBottom: 4 }}>
                    <div style={{ height: "100%", width: `${m.score}%`, background: scoreColor(Number(m.score)), borderRadius: 3, transition: "width 0.6s ease" }} />
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{m.date}{m.notes ? ` · ${m.notes}` : ""}</div>
                </div>
                <button className="icon-btn" onClick={() => remove(m.id)}>✕</button>
              </div>
            ))}
        </div>
      </div>
    </>
  );
}

function NotificationsPage({ notifications, setNotifications, showToast }) {
  const [text, setText] = useState("");
  function add() {
    if (!text.trim()) return showToast("Enter a message.");
    setNotifications(n => [...n, { text, time: timeAgo(), id: Date.now() }]);
    setText("");
    showToast("Notification added!");
  }
  function remove(id) { setNotifications(n => n.filter(x => x.id !== id)); }
  function clearAll() { setNotifications([]); showToast("All cleared."); }
  return (
    <>
      <div className="welcome-header"><h1>Notifications</h1><p>All your career activity updates.</p></div>
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header"><span className="card-title">Add Notification</span></div>
        <div className="form-section">
          <div style={{ display: "flex", gap: 10 }}>
            <input className="form-input" style={{ flex: 1 }} placeholder="Notification message..." value={text} onChange={e => setText(e.target.value)} onKeyDown={e => e.key === "Enter" && add()} />
            <button className="btn-primary" onClick={add}>Add</button>
          </div>
        </div>
      </div>
      <div className="card">
        <div className="card-header">
          <span className="card-title">All Notifications ({notifications.length})</span>
          {notifications.length > 0 && <button className="stat-link" onClick={clearAll}>Clear All</button>}
        </div>
        <div className="notif-body">
          {notifications.length === 0 ? <Empty msg="No notifications yet." />
            : [...notifications].reverse().map(n => (
              <div className="notif-item" key={n.id}>
                <div className="notif-dot" />
                <div className="notif-text">{n.text}</div>
                <div className="notif-time">{n.time}</div>
                <button className="icon-btn" onClick={() => remove(n.id)}>✕</button>
              </div>
            ))}
        </div>
      </div>
    </>
  );
}

function ProfilePage({ profile, setProfile, showToast }) {
  const [form, setForm] = useState(profile);
  useEffect(() => setForm(profile), [profile]);
  const f = (k, v) => setForm(p => ({ ...p, [k]: v }));
  function save() { setProfile(form); showToast("Profile saved!"); }
  return (
    <>
      <div className="welcome-header"><h1>Profile</h1><p>Your personal information.</p></div>
      <div className="card">
        <div className="card-header">
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div className="avatar" style={{ width: 52, height: 52, fontSize: 18 }}>{initials(form.name)}</div>
            <div><div style={{ fontFamily: "'Sora',sans-serif", fontWeight: 700, fontSize: 17 }}>{form.name || "Your Name"}</div><div style={{ fontSize: 13, color: "var(--text-muted)" }}>{form.role || "Student"}</div></div>
          </div>
        </div>
        <div className="form-section">
          <div className="form-grid-2">
            <div className="form-row"><label className="form-label">Full Name</label><input className="form-input" placeholder="e.g. Ananya S." value={form.name} onChange={e => f("name", e.target.value)} /></div>
            <div className="form-row"><label className="form-label">Email</label><input className="form-input" placeholder="ananya@email.com" value={form.email} onChange={e => f("email", e.target.value)} /></div>
          </div>
          <div className="form-grid-2">
            <div className="form-row"><label className="form-label">Phone</label><input className="form-input" placeholder="+91 XXXXXXXXXX" value={form.phone} onChange={e => f("phone", e.target.value)} /></div>
            <div className="form-row"><label className="form-label">Degree / Role</label><input className="form-input" placeholder="e.g. B.Tech CSE" value={form.role} onChange={e => f("role", e.target.value)} /></div>
          </div>
          <div className="form-grid-2">
            <div className="form-row"><label className="form-label">College / Company</label><input className="form-input" placeholder="e.g. IIT Delhi" value={form.org} onChange={e => f("org", e.target.value)} /></div>
            <div className="form-row"><label className="form-label">Target Role</label><input className="form-input" placeholder="e.g. Software Engineer" value={form.target} onChange={e => f("target", e.target.value)} /></div>
          </div>
          <button className="btn-primary" onClick={save}>Save Profile</button>
        </div>
      </div>
    </>
  );
}

/* ─── MAIN APP ─── */
const NAV = [
  { id: "dashboard", icon: "🏠", label: "Dashboard" },
  { id: "posted-jobs", icon: "💼", label: "Job Openings" },
  { id: "resumes", icon: "📄", label: "My Resumes" },
  { id: "analyzer", icon: "✨", label: "AI Resume Analyzer" },
  { id: "skills", icon: "📊", label: "Skill Gap Analyzer" },
  { id: "jobs", icon: "🎯", label: "Job Matching" },
  { id: "applications", icon: "📋", label: "My Applications" },
  { id: "mock", icon: "🧪", label: "Mock Test" },
  { id: "notifications", icon: "🔔", label: "Notifications" },
  { id: "profile", icon: "👤", label: "Profile" },
  { id: "settings", icon: "⚙️", label: "Settings" },
];

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Sora:wght@400;600;700&family=DM+Sans:wght@400;500;600&display=swap');
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
:root{
  --primary:#4f35e8;--primary-dark:#3a22c4;
  --bg:#f4f6fb;--card-bg:#ffffff;
  --text-primary:#18181b;--text-secondary:#6b7280;--text-muted:#9ca3af;
  --border:#e5e7eb;
  --green:#22c55e;--green-light:#dcfce7;
  --orange:#f97316;--orange-light:#fff7ed;
  --red:#ef4444;--red-light:#fee2e2;
  --blue:#3b82f6;--blue-light:#eff6ff;
  --purple-light:#ede9fe;
  --radius:14px;--radius-sm:8px;
  --shadow:0 1px 3px rgba(0,0,0,.07),0 4px 16px rgba(0,0,0,.05);
  --shadow-hover:0 4px 24px rgba(79,53,232,.12);
  --t:.18s cubic-bezier(.4,0,.2,1);
  --sw:240px;
}
body{font-family:'DM Sans',sans-serif;background:var(--bg);color:var(--text-primary)}
.layout{display:flex;min-height:100vh}
.sidebar{width:var(--sw);background:linear-gradient(160deg,#2d1fa3 0%,#1e1470 100%);display:flex;flex-direction:column;position:fixed;top:0;left:0;bottom:0;z-index:100;transition:transform var(--t),width var(--t);overflow:hidden}
.sidebar.collapsed{width:68px}
.sidebar-logo{display:flex;align-items:center;gap:10px;padding:20px 16px;border-bottom:1px solid rgba(255,255,255,.08);min-height:66px;position:relative}
.logo-icon{width:34px;height:34px;border-radius:10px;background:var(--primary);display:flex;align-items:center;justify-content:center;font-size:17px;flex-shrink:0}
.logo-text{font-family:'Sora',sans-serif;font-weight:700;font-size:16px;color:#fff;white-space:nowrap;transition:opacity var(--t)}
.collapsed .logo-text,.collapsed .nav-label{opacity:0;pointer-events:none}
.toggle-btn{position:absolute;right:8px;top:50%;transform:translateY(-50%);background:rgba(255,255,255,.1);border:none;color:#fff;width:26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:12px;flex-shrink:0;transition:background var(--t)}
.toggle-btn:hover{background:rgba(255,255,255,.22)}
.sidebar-nav{flex:1;padding:10px 8px;display:flex;flex-direction:column;gap:2px;overflow-y:auto}
.nav-item{display:flex;align-items:center;gap:12px;padding:10px 11px;border-radius:10px;color:rgba(255,255,255,.72);cursor:pointer;font-size:14px;font-weight:500;border:none;background:none;width:100%;white-space:nowrap;transition:background var(--t),color var(--t)}
.nav-item:hover{background:rgba(255,255,255,.08);color:#fff}
.nav-item.active{background:var(--primary);color:#fff;box-shadow:0 2px 12px rgba(79,53,232,.45)}
.nav-icon{font-size:17px;width:21px;text-align:center;flex-shrink:0}
.sidebar-footer{padding:10px 8px;border-top:1px solid rgba(255,255,255,.08)}
.main{flex:1;margin-left:var(--sw);transition:margin-left var(--t);display:flex;flex-direction:column;min-height:100vh}
.main.collapsed{margin-left:68px}
.topbar{position:sticky;top:0;z-index:50;background:rgba(244,246,251,.94);backdrop-filter:blur(12px);border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:flex-end;padding:0 26px;height:62px;gap:14px}
.mobile-btn{display:none;background:none;border:none;cursor:pointer;font-size:21px;color:var(--text-primary);margin-right:auto}
.notif-btn{position:relative;width:38px;height:38px;border-radius:50%;background:var(--card-bg);border:1px solid var(--border);display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:17px;transition:box-shadow var(--t)}
.notif-btn:hover{box-shadow:var(--shadow-hover)}
.notif-badge{position:absolute;top:3px;right:3px;background:var(--red);color:#fff;border-radius:50%;width:15px;height:15px;font-size:9px;font-weight:700;display:flex;align-items:center;justify-content:center;border:2px solid var(--bg)}
.user-chip{display:flex;align-items:center;gap:9px;background:var(--card-bg);border:1px solid var(--border);border-radius:22px;padding:5px 12px 5px 5px;cursor:pointer;transition:box-shadow var(--t)}
.user-chip:hover{box-shadow:var(--shadow-hover)}
.avatar{width:30px;height:30px;border-radius:50%;background:var(--primary);color:#fff;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;font-family:'Sora',sans-serif;flex-shrink:0}
.user-name{font-size:13px;font-weight:600}
.user-role{font-size:11px;color:var(--text-secondary)}
.content{padding:26px;flex:1}
.welcome-header{margin-bottom:22px}
.welcome-header h1{font-family:'Sora',sans-serif;font-size:24px;font-weight:700}
.welcome-header p{color:var(--text-secondary);font-size:14px;margin-top:3px}
.stat-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-bottom:22px}
.stat-card{background:var(--card-bg);border-radius:var(--radius);padding:18px;box-shadow:var(--shadow);border:1px solid var(--border);transition:box-shadow var(--t),transform var(--t);animation:fadeUp .4s ease both}
.stat-card:hover{box-shadow:var(--shadow-hover);transform:translateY(-2px)}
.stat-card:nth-child(1){animation-delay:.05s}.stat-card:nth-child(2){animation-delay:.1s}.stat-card:nth-child(3){animation-delay:.15s}.stat-card:nth-child(4){animation-delay:.2s}
.stat-card-top{display:flex;align-items:flex-start;gap:12px;margin-bottom:12px}
.stat-icon{width:42px;height:42px;border-radius:11px;display:flex;align-items:center;justify-content:center;font-size:20px;flex-shrink:0}
.stat-icon.purple{background:var(--purple-light)}.stat-icon.green{background:var(--green-light)}.stat-icon.orange{background:var(--orange-light)}.stat-icon.blue{background:var(--blue-light)}
.stat-label{font-size:12px;color:var(--text-secondary);font-weight:500}
.stat-value{font-family:'Sora',sans-serif;font-size:26px;font-weight:700;margin:2px 0}
.stat-sub{font-size:11.5px;color:var(--text-muted)}
.stat-not-attempted{font-size:14px;color:var(--primary);font-weight:700;margin:4px 0 8px}
.stat-link{font-size:12.5px;color:var(--primary);font-weight:600;cursor:pointer;background:none;border:none;font-family:inherit;padding:0}
.stat-link:hover{text-decoration:underline}
.dashboard-grid{display:grid;grid-template-columns:1fr 1fr 300px;gap:18px}
.card{background:var(--card-bg);border-radius:var(--radius);border:1px solid var(--border);box-shadow:var(--shadow);overflow:hidden;animation:fadeUp .4s ease .22s both}
.card-header{display:flex;align-items:center;justify-content:space-between;padding:16px 20px 12px}
.card-title{font-family:'Sora',sans-serif;font-size:15px;font-weight:700}
.card-footer{padding:12px 20px;border-top:1px solid var(--border)}
.btn-primary{background:var(--primary);color:#fff;border:none;border-radius:var(--radius-sm);padding:9px 15px;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit;transition:background var(--t),box-shadow var(--t)}
.btn-primary:hover{background:var(--primary-dark);box-shadow:0 4px 14px rgba(79,53,232,.4)}
.btn-primary-full{width:100%;text-align:center}
.btn-outline{background:none;border:1.5px solid var(--border);border-radius:var(--radius-sm);padding:8px 15px;font-size:13px;font-weight:600;cursor:pointer;color:var(--primary);font-family:inherit;transition:border-color var(--t),background var(--t);display:inline-block}
.btn-outline:hover{border-color:var(--primary);background:var(--purple-light)}
.resume-list{padding:0 20px}
.resume-item{display:flex;align-items:center;gap:10px;padding:11px 0;border-bottom:1px solid var(--border)}
.resume-item:last-child{border-bottom:none}
.pdf-icon{width:36px;height:36px;border-radius:8px;background:var(--red-light);color:var(--red);font-size:9px;font-weight:700;display:flex;align-items:center;justify-content:center;flex-shrink:0}
.resume-info{flex:1;min-width:0}
.resume-name{font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.resume-date{font-size:11px;color:var(--text-muted);margin-top:1px}
.badge{padding:3px 9px;border-radius:20px;font-size:11.5px;font-weight:600;white-space:nowrap}
.badge-analyzed{background:var(--green-light);color:#15803d}
.badge-pending{background:var(--purple-light);color:#4c1d95}
.badge-review{background:var(--blue-light);color:#1e40af}
.badge-shortlisted{background:var(--green-light);color:#15803d}
.badge-submitted{background:var(--orange-light);color:#9a3412}
.badge-rejected{background:var(--red-light);color:#991b1b}
.app-list{padding:0 20px}
.app-item{display:flex;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--border);gap:8px}
.app-item:last-child{border-bottom:none}
.app-title{font-size:13px;font-weight:600}
.app-company{font-size:11.5px;color:var(--text-muted)}
.analyzer-body{padding:16px 20px;display:flex;flex-direction:column;align-items:center}
.score-label{font-size:15px;font-weight:700;margin:10px 0 4px;text-align:center}
.score-desc{font-size:12.5px;color:var(--text-secondary);text-align:center;margin-bottom:14px}
.job-card-body{padding:0 20px 18px}
.job-company{font-size:12.5px;color:var(--text-muted);margin-bottom:10px}
.job-match-row{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}
.job-match-label{font-size:12px;color:var(--text-muted);font-weight:500}
.job-match-score{font-family:'Sora',sans-serif;font-size:26px;font-weight:800}
.skills-label{font-size:12px;font-weight:600;color:var(--text-secondary);margin:8px 0 5px}
.skills-chips{display:flex;flex-wrap:wrap;gap:5px}
.chip{padding:3px 9px;border-radius:20px;font-size:12px;font-weight:500;border:1.5px solid}
.chip-match{border-color:var(--green);color:#15803d;background:var(--green-light)}
.chip-missing{border-color:var(--red);color:#991b1b;background:var(--red-light)}
.right-col{display:flex;flex-direction:column;gap:18px}
.skill-gap-body{padding:0 20px 16px}
.skill-sub{font-size:12px;color:var(--text-muted);font-weight:600;margin-bottom:10px}
.skill-gap-item{display:flex;align-items:center;gap:9px;margin-bottom:8px}
.skill-priority{padding:2px 9px;border-radius:20px;font-size:11px;font-weight:700}
.skill-name{font-size:13px;font-weight:500}
.notif-body{padding:0 20px 14px}
.notif-item{display:flex;align-items:flex-start;gap:9px;padding:9px 0;border-bottom:1px solid var(--border)}
.notif-item:last-child{border-bottom:none}
.notif-dot{width:7px;height:7px;border-radius:50%;background:var(--primary);flex-shrink:0;margin-top:5px}
.notif-text{font-size:12.5px;flex:1;line-height:1.45}
.notif-time{font-size:11px;color:var(--text-muted);white-space:nowrap}
.mock-body{padding:0 20px 18px}
.mock-meta{font-size:12px;color:var(--text-muted);margin-bottom:4px}
.mock-desc{font-size:13px;color:var(--text-secondary);margin-bottom:14px}
.form-section{padding:0 20px 20px}
.form-row{display:flex;flex-direction:column;gap:5px;margin-bottom:13px}
.form-label{font-size:12px;color:var(--text-secondary);font-weight:600}
.form-input{padding:9px 11px;border:1.5px solid var(--border);border-radius:var(--radius-sm);background:var(--bg);color:var(--text-primary);font-size:13px;font-family:inherit;transition:border-color var(--t);width:100%}
.form-input:focus{outline:none;border-color:var(--primary)}
.form-grid-2{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.icon-btn{background:none;border:none;cursor:pointer;color:var(--text-muted);font-size:13px;padding:3px 6px;border-radius:5px;transition:background var(--t),color var(--t);flex-shrink:0}
.icon-btn:hover{background:var(--red-light);color:var(--red)}
.empty-state{text-align:center;padding:22px 16px;color:var(--text-muted);font-size:13px}
.overlay{display:none;position:fixed;inset:0;background:rgba(0,0,0,.4);z-index:99}
.overlay.show{display:block}
.modal-backdrop{display:flex;align-items:center;justify-content:center;position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:100;animation:fadeIn .2s ease}
.modal{background:var(--card-bg);border-radius:var(--radius);max-width:500px;max-height:80vh;overflow:auto;box-shadow:0 20px 60px rgba(0,0,0,.15);animation:slideUp .3s ease}
.modal-header{display:flex;align-items:center;justify-content:space-between;padding:18px 22px;border-bottom:1px solid var(--border);position:sticky;top:0;background:var(--card-bg)}
.modal-header h3{font-family:'Sora',sans-serif;font-size:16px;font-weight:700;margin:0}
.modal-close{background:none;border:none;font-size:18px;cursor:pointer;color:var(--text-muted);padding:2px 6px;border-radius:5px;transition:background .2s}
.modal-close:hover{background:var(--border)}
.modal-body{padding:20px 22px}
.modal-footer{padding:14px 22px;border-top:1px solid var(--border);display:flex;gap:10px;justify-content:flex-end;background:var(--bg)}
.btn-secondary{background:var(--card-bg);border:1.5px solid var(--border);color:var(--text-primary);border-radius:var(--radius-sm);padding:9px 15px;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit;transition:border-color .2s}
.btn-secondary:hover{border-color:var(--primary)}
.toast{position:fixed;bottom:22px;right:22px;background:var(--text-primary);color:var(--card-bg);padding:10px 18px;border-radius:var(--radius-sm);font-size:13px;z-index:999;opacity:0;transition:opacity .3s;pointer-events:none}
.toast.show{opacity:1}
@keyframes fadeUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:translateY(0)}}
@keyframes fadeIn{from{opacity:0}to{opacity:1}}
@keyframes slideUp{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}}
@media(max-width:1150px){.dashboard-grid{grid-template-columns:1fr 1fr}.right-col{grid-column:1/-1;display:grid;grid-template-columns:repeat(3,1fr)}}
@media(max-width:900px){.stat-grid{grid-template-columns:1fr 1fr}.dashboard-grid{grid-template-columns:1fr}.right-col{display:flex;flex-direction:column}.form-grid-2{grid-template-columns:1fr}}
@media(max-width:640px){.sidebar{transform:translateX(-100%)}.sidebar.mobile-open{transform:translateX(0)}.main{margin-left:0!important}.mobile-btn{display:block}.content{padding:16px}.topbar{padding:0 16px}.welcome-header h1{font-size:20px}}
@media(max-width:480px){.stat-grid{grid-template-columns:1fr 1fr}}
`;

export default function CareerBuddyDashboard() {
  const [activePage, setActivePage] = useState("dashboard");
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [applyingToJob, setApplyingToJob] = useState(false);

  const [profile, setProfile]           = useLocalStorage("cb_profile", { name: "", email: "", phone: "", role: "", org: "", target: "" });
  const [resumes, setResumes]           = useLocalStorage("cb_resumes", []);
  const [analysis, setAnalysis]         = useLocalStorage("cb_analysis", []);
  const [skillGaps, setSkillGaps]       = useLocalStorage("cb_skills", []);
  const [jobs, setJobs]                 = useLocalStorage("cb_jobs", []);
  const [apps, setApps]                 = useLocalStorage("cb_apps", []);
  const [mockTests, setMockTests]       = useLocalStorage("cb_mock", []);
  const [notifications, setNotifications] = useLocalStorage("cb_notifs", []);

  // Firebase jobs
  const [firebaseJobs, setFirebaseJobs] = useState([]);
  const [loadingJobs, setLoadingJobs] = useState(true);

  // Fetch Firebase jobs
  useEffect(() => {
    const q = query(collection(db, "jobs"), orderBy("createdAt", "desc"));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setFirebaseJobs(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setLoadingJobs(false);
      },
      (err) => {
        console.error("Error fetching jobs:", err);
        setLoadingJobs(false);
      }
    );
    return () => unsub();
  }, []);

  const handleApplyJob = async (applicationData) => {
    setApplyingToJob(true);
    try {
      await addDoc(collection(db, "applicants"), applicationData);
      showToast("✅ Application submitted successfully!");
    } catch (err) {
      console.error("Error applying:", err);
      showToast("❌ Failed to submit application. Try again.");
    } finally {
      setApplyingToJob(false);
    }
  };

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(""), 2500); };
  const pushNotif = (text) => setNotifications(n => [...n, { text, time: timeAgo(), id: Date.now() }]);

  function navigate(id) { setActivePage(id); setMobileOpen(false); }

  const shared = { profile, resumes, setResumes, analysis, setAnalysis, skillGaps, setSkillGaps, jobs, setJobs, apps, setApps, mockTests, setMockTests, notifications, setNotifications, pushNotif, showToast, setActivePage: navigate };

  return (
    <>
      <style>{CSS}</style>
      <Toast message={toast} />

      <div className="layout">
        {mobileOpen && <div className="overlay show" onClick={() => setMobileOpen(false)} />}

        <aside className={`sidebar ${collapsed ? "collapsed" : ""} ${mobileOpen ? "mobile-open" : ""}`}>
          <div className="sidebar-logo">
            <div className="logo-icon">🎯</div>
            <span className="logo-text">CareerBuddy</span>
            <button className="toggle-btn" onClick={() => setCollapsed(c => !c)}>{collapsed ? "›" : "‹"}</button>
          </div>
          <nav className="sidebar-nav">
            {NAV.map(item => (
              <button key={item.id} className={`nav-item ${activePage === item.id ? "active" : ""}`} onClick={() => navigate(item.id)}>
                <span className="nav-icon">{item.icon}</span>
                <span className="nav-label">{item.label}</span>
              </button>
            ))}
          </nav>
          <div className="sidebar-footer">
            <button className="nav-item"><span className="nav-icon">🚪</span><span className="nav-label">Logout</span></button>
          </div>
        </aside>

        <div className={`main ${collapsed ? "collapsed" : ""}`}>
          <header className="topbar">
            <button className="mobile-btn" onClick={() => setMobileOpen(o => !o)}>☰</button>
            <button className="notif-btn" onClick={() => navigate("notifications")}>
              🔔
              {notifications.length > 0 && <span className="notif-badge">{notifications.length}</span>}
            </button>
            <div className="user-chip" onClick={() => navigate("profile")}>
              <div className="avatar">{initials(profile.name)}</div>
              <div><div className="user-name">{profile.name || "Set your name"}</div><div className="user-role">{profile.role || "Student"}</div></div>
              <span style={{ fontSize: 12, color: "var(--text-muted)", marginLeft: 2 }}>▾</span>
            </div>
          </header>

          <main className="content">
            {activePage === "dashboard"     && <DashboardPage {...shared} />}
            {activePage === "posted-jobs"   && <PostedJobsPage firebaseJobs={firebaseJobs} profile={profile} onApply={handleApplyJob} loading={applyingToJob} showToast={showToast} />}
            {activePage === "resumes"       && <ResumesPage {...shared} />}
            {activePage === "analyzer"      && <AnalyzerPage {...shared} />}
            {activePage === "skills"        && <SkillsPage {...shared} />}
            {activePage === "jobs"          && <JobsPage {...shared} />}
            {activePage === "applications"  && <ApplicationsPage {...shared} />}
            {activePage === "mock"          && <MockTestPage {...shared} />}
            {activePage === "notifications" && <NotificationsPage {...shared} />}
            {activePage === "profile"       && <ProfilePage profile={profile} setProfile={setProfile} showToast={showToast} />}
            {activePage === "settings"      && (
              <>
                <div className="welcome-header"><h1>Settings</h1><p>Configure your CareerBuddy experience.</p></div>
                <div className="card">
                  <div className="card-header"><span className="card-title">Data Management</span></div>
                  <div className="form-section">
                    <p style={{ fontSize: 13.5, color: "var(--text-secondary)", marginBottom: 16 }}>All your data is stored locally in your browser. You can reset everything below.</p>
                    <button className="btn-outline" style={{ borderColor: "var(--red)", color: "var(--red)" }}
                      onClick={() => {
                        if (window.confirm("Clear ALL CareerBuddy data? This cannot be undone.")) {
                          ["cb_profile","cb_resumes","cb_analysis","cb_skills","cb_jobs","cb_apps","cb_mock","cb_notifs"].forEach(k => localStorage.removeItem(k));
                          window.location.reload();
                        }
                      }}>
                      Clear All Data
                    </button>
                  </div>
                </div>
              </>
            )}
          </main>
        </div>
      </div>
    </>
  );
} 