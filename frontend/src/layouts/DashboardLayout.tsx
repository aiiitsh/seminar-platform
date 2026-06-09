import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const baseLinks = [
  { to: "/", label: "Dashboard" },
  { to: "/categories", label: "Categories" },
  { to: "/seminars", label: "Seminars" },
  { to: "/offerings", label: "Offerings" },
  { to: "/my-enrollments", label: "My Enrollments" },
  { to: "/resources", label: "Resources" },
  { to: "/attendance", label: "Attendance" },
  { to: "/questions", label: "Questions" },
  { to: "/certificates", label: "Certificates" },
  { to: "/reviews", label: "Reviews" },
];

export function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const links = [
    ...baseLinks,
    ...(user?.role === "instructor" ? [{ to: "/instructor", label: "Instructor" }] : []),
    ...(user?.role === "admin" ? [{ to: "/admin", label: "Admin" }] : []),
  ];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">SP</div>
          <div>
            <strong>Seminar Platform</strong>
            <span>Database Systems</span>
          </div>
        </div>
        <nav>
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.to === "/"}>
              {link.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="content">
        <header className="topbar">
          <div>
            <span className="eyebrow">Bonus full-stack implementation</span>
            <h1>Website Offering Seminars</h1>
          </div>
          <div className="user-box">
            {user ? (
              <>
                <span>{user.fullName}</span>
                <span className="badge">{user.role}</span>
                <button
                  className="ghost"
                  onClick={() => {
                    logout();
                    navigate("/login");
                  }}
                >
                  Logout
                </button>
              </>
            ) : (
              <button onClick={() => navigate("/login")}>Login</button>
            )}
          </div>
        </header>
        <Outlet />
      </main>
    </div>
  );
}
