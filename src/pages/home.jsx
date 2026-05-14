import { useState } from "react";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { auth, db } from "../firebase";
import { useNavigate } from "react-router-dom";
import "../App.css";

const Home = () => {
  const [adminPwVisible, setAdminPwVisible] = useState(false);
  const [studentPwVisible, setStudentPwVisible] = useState(false);
  const [mounted] = useState(true);
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [studentEmail, setStudentEmail] = useState("");
  const [studentPassword, setStudentPassword] = useState("");
  const [studentName, setStudentName] = useState("");
  const [studentBranch, setStudentBranch] = useState("");
  const [studentSemester, setStudentSemester] = useState("");
  const [studentCourse, setStudentCourse] = useState("");
  const [studentCgpa, setStudentCgpa] = useState("");
  const [showStudentRegister, setShowStudentRegister] = useState(false);

  const navigate = useNavigate();

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    try {
      await signInWithEmailAndPassword(auth, adminEmail, adminPassword);
      navigate("/adminpage");
    } catch (error) {
      console.error("Error logging in:", error.message);
      alert(`Login failed: ${error.message}`);
    }
  };

  const handleStudentLogin = async (e) => {
    e.preventDefault();
    try {
      await signInWithEmailAndPassword(auth, studentEmail, studentPassword);
      navigate("/studentpage");
    } catch (error) {
      console.error("Student login error:", error.message);
      alert(`Login failed: ${error.message}`);
    }
  };

  const openStudentRegister = () => {
    setShowStudentRegister(true);
  };

  const closeStudentRegister = () => {
    setShowStudentRegister(false);
  };

  const handleStudentRegister = async () => {
    if (!studentEmail || !studentPassword || !studentName || !studentBranch || !studentSemester || !studentCourse || !studentCgpa) {
      alert("Please complete all student registration fields before submitting.");
      return;
    }

    try {
      const userCredential = await createUserWithEmailAndPassword(auth, studentEmail, studentPassword);
      const user = userCredential.user;

      await setDoc(doc(db, "students", user.uid), {
        name: studentName,
        email: studentEmail,
        branch: studentBranch,
        semester: studentSemester,
        course: studentCourse,
        cgpa: studentCgpa,
        createdAt: new Date().toISOString(),
      });

      alert("Student account created successfully.");
      navigate("/studentpage");
    } catch (error) {
      console.error("Student registration error:", error.message);
      alert(`Registration failed: ${error.message}`);
    }
  };

  return (
    <div className={`home-container ${mounted ? "mounted" : ""}`}>
      {/* Ambient background orbs */}
      <div className="orb orb-1" />
      <div className="orb orb-2" />
      <div className="orb orb-3" />
      <div className="grid-overlay" />

      {/* Header */}
      <header className="header">
        <div className="logo-title">
          {/* <div className="logo-wrap">
            <img src="/logo.png" alt="Logo" className="logo" />
          </div> */}
          <div className="title-group">
            <h1 className="site-title">Placement Portal</h1>
            <span className="site-sub">University Career & Recruitment</span>
          </div>
        </div>
        <div className="header-badge">
          <span className="badge-dot" />
          <span>Placements Open</span>
        </div>
      </header>

      {/* Main Content */}
      <main className="main">
        <div className="titles">
        <div className="title-1">Launch Your Career Journey</div>
        <div className="title-2">From campus to corporate</div>
        </div>
        <div className="cards-wrapper">

          {/* Admin Login */}
          <div className="card card--admin">
            <div className="card-accent" />
            <div className="card-header">
              <div className="card-icon card-icon--admin">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              </div>
              <div>
                <h2 className="card-title">Admin Login</h2>
                <p className="card-subtitle">Placement officer access</p>
              </div>
            </div>
            <form className="card-form" onSubmit={handleAdminLogin}>
              <div className="field-group">
                <label className="field-label">Officer Email</label>
                <div className="input-wrap">
                  <svg className="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                    <polyline points="22,6 12,13 2,6"/>
                  </svg>
                  <input type="email" placeholder="admin@university.edu" className="field-input" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} />
                </div>
              </div>
              <div className="field-group">
                <label className="field-label">Password</label>
                <div className="input-wrap">
                  <svg className="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                    <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                  </svg>
                  <input
                    type={adminPwVisible ? "text" : "password"}
                    placeholder="••••••••"
                    className="field-input"
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="pw-toggle"
                    onClick={() => setAdminPwVisible(!adminPwVisible)}
                    aria-label="Toggle password visibility"
                  >
                    {adminPwVisible ? (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/>
                        <line x1="1" y1="1" x2="23" y2="23"/>
                      </svg>
                    ) : (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                        <circle cx="12" cy="12" r="3"/>
                      </svg>
                    )}
                  </button>
                </div>
              </div>
              <p className="forgot">
                <a href="#" className="forgot-link">Forgot Password?</a>
              </p>
              <button type="submit" className="btn btn--primary">
                <span>Login as Admin</span>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <line x1="5" y1="12" x2="19" y2="12"/>
                  <polyline points="12 5 19 12 12 19"/>
                </svg>
              </button>
            </form>
          </div>

          {/* Divider (mobile hidden) */}
          <div className="cards-divider">
            <div className="divider-line" />
            <div className="divider-or">or</div>
            <div className="divider-line" />
          </div>

          {/* Student Login & Register */}
          <div className="card card--student">
            <div className="card-accent card-accent--student" />
            <div className="card-header">
              <div className="card-icon card-icon--student">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 10v6M2 10l10-5 10 5-10 5z"/>
                  <path d="M6 12v5c3 3 9 3 12 0v-5"/>
                </svg>
              </div>
              <div>
                <h2 className="card-title">Student Portal</h2>
                <p className="card-subtitle">Login or create an account</p>
              </div>
            </div>

            {!showStudentRegister ? (
              <>
                <form className="card-form" onSubmit={handleStudentLogin}>
                  <div className="field-group">
                    <label className="field-label">Student Email</label>
                    <div className="input-wrap">
                      <svg className="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                        <circle cx="12" cy="7" r="4"/>
                      </svg>
                      <input type="email" placeholder="roll@university.edu" className="field-input" value={studentEmail} onChange={(e) => setStudentEmail(e.target.value)} />
                    </div>
                  </div>
                  <div className="field-group">
                    <label className="field-label">Password</label>
                    <div className="input-wrap">
                      <svg className="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                        <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                      </svg>
                      <input
                        type={studentPwVisible ? "text" : "password"}
                        placeholder="••••••••"
                        className="field-input"
                        value={studentPassword}
                        onChange={(e) => setStudentPassword(e.target.value)}
                      />
                      <button
                        type="button"
                        className="pw-toggle"
                        onClick={() => setStudentPwVisible(!studentPwVisible)}
                        aria-label="Toggle password visibility"
                      >
                        {studentPwVisible ? (
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/>
                            <line x1="1" y1="1" x2="23" y2="23"/>
                          </svg>
                        ) : (
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                            <circle cx="12" cy="12" r="3"/>
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>
                  <button type="submit" className="btn btn--student">
                    <span>Login</span>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                      <line x1="5" y1="12" x2="19" y2="12"/>
                      <polyline points="12 5 19 12 12 19"/>
                    </svg>
                  </button>
                </form>

                <div className="register">
                  <div className="register-divider">
                    <span>Don't have an account?</span>
                  </div>
                  <button type="button" className="btn btn--register" onClick={openStudentRegister}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/>
                      <circle cx="9" cy="7" r="4"/>
                      <line x1="19" y1="8" x2="19" y2="14"/>
                      <line x1="22" y1="11" x2="16" y2="11"/>
                    </svg>
                    <span>Create Account</span>
                  </button>
                </div>
              </>
            ) : (
              <form className="card-form" onSubmit={(e) => { e.preventDefault(); handleStudentRegister(); }}>
                <div className="field-group">
                  <label className="field-label">Student Email</label>
                  <div className="input-wrap">
                    <input type="email" placeholder="roll@university.edu" className="field-input" value={studentEmail} onChange={(e) => setStudentEmail(e.target.value)} />
                  </div>
                </div>
                <div className="field-group">
                  <label className="field-label">Full Name</label>
                  <div className="input-wrap">
                    <input type="text" placeholder="Full Name" className="field-input" value={studentName} onChange={(e) => setStudentName(e.target.value)} />
                  </div>
                </div>
                <div className="field-group">
                  <label className="field-label">Branch</label>
                  <div className="input-wrap">
                    <input type="text" placeholder="e.g. Computer Science" className="field-input" value={studentBranch} onChange={(e) => setStudentBranch(e.target.value)} />
                  </div>
                </div>
                <div className="field-group">
                  <label className="field-label">Semester</label>
                  <div className="input-wrap">
                    <input type="text" placeholder="e.g. 6th Semester" className="field-input" value={studentSemester} onChange={(e) => setStudentSemester(e.target.value)} />
                  </div>
                </div>
                <div className="field-group">
                  <label className="field-label">Course</label>
                  <div className="input-wrap">
                    <input type="text" placeholder="e.g. B.Tech" className="field-input" value={studentCourse} onChange={(e) => setStudentCourse(e.target.value)} />
                  </div>
                </div>
                <div className="field-group">
                  <label className="field-label">CGPA</label>
                  <div className="input-wrap">
                    <input type="text" placeholder="e.g. 8.5" className="field-input" value={studentCgpa} onChange={(e) => setStudentCgpa(e.target.value)} />
                  </div>
                </div>
                <div className="field-group">
                  <label className="field-label">Password</label>
                  <div className="input-wrap">
                    <input
                      type={studentPwVisible ? "text" : "password"}
                      placeholder="••••••••"
                      className="field-input"
                      value={studentPassword}
                      onChange={(e) => setStudentPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      className="pw-toggle"
                      onClick={() => setStudentPwVisible(!studentPwVisible)}
                      aria-label="Toggle password visibility"
                    >
                      {studentPwVisible ? (
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/>
                          <line x1="1" y1="1" x2="23" y2="23"/>
                        </svg>
                      ) : (
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                          <circle cx="12" cy="12" r="3"/>
                        </svg>
                      )}
                    </button>
                  </div>
                </div>
                <div className="register-actions">
                  <button type="button" className="btn btn--secondary" onClick={closeStudentRegister}>
                    Back to Login
                  </button>
                  <button type="submit" className="btn btn--student">
                    <span>Register</span>
                  </button>
                </div>
              </form>
            )}
          </div>

        </div>
      </main>

      {/* Footer */}
      <footer className="footer">
        <span className="footer-copy">
          © {new Date().getFullYear()} University Placement Portal
        </span>
        <div className="footer-links">
          <a href="#" className="footer-link">About Us</a>
          <span className="footer-sep">·</span>
          <a href="#" className="footer-link">Contact</a>
          <span className="footer-sep">·</span>
          <a href="#" className="footer-link">Privacy Policy</a>
        </div>
      </footer>
    </div>
  );
};

export default Home;


