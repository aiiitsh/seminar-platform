import { useEffect, useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, getErrorMessage } from "../api/client";
import { Badge, Empty, ErrorState, Loading, Panel, StatCard } from "../components/Ui";
import { useAuth } from "../context/AuthContext";
import { dateRange, money } from "../utils/format";

const accounts = [
  { label: "Learner", email: "learner@test.com", password: "123456" },
  { label: "Instructor", email: "instructor@test.com", password: "123456" },
  { label: "Admin", email: "admin@test.com", password: "123456" },
];

function useApi<T>(path: string, fallback: T) {
  const [data, setData] = useState<T>(fallback);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    setLoading(true);
    setError("");
    api
      .get(path)
      .then((response) => setData(response.data))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [path, version]);

  return { data, loading, error, reload: () => setVersion((value) => value + 1) };
}

function PageTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="page-title">
      <span className="eyebrow">{subtitle ?? "Website Offering Seminars"}</span>
      <h1>{title}</h1>
    </div>
  );
}

function DataTable({ rows, columns }: { rows: any[]; columns: { key: string; label: string; render?: (row: any) => ReactNode }[] }) {
  if (!rows.length) return <Empty />;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>{columns.map((column) => <th key={column.key}>{column.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id ?? JSON.stringify(row)}>
              {columns.map((column) => <td key={column.key}>{column.render ? column.render(row) : String(row[column.key] ?? "")}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState(accounts[0].email);
  const [password, setPassword] = useState("123456");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      await login(email, password);
      navigate("/");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <div>
          <span className="eyebrow">Ahmed Hesham · Database Systems Spring 2026</span>
          <h1>Website Offering Seminars</h1>
          <p className="muted">A full-stack web implementation with REST APIs, React, and an intentional mock database layer.</p>
          <div className="account-list">
            {accounts.map((account) => (
              <button
                className="secondary"
                key={account.email}
                onClick={() => {
                  setEmail(account.email);
                  setPassword(account.password);
                }}
              >
                <strong>{account.label}</strong>
                <br />
                {account.email} / {account.password}
              </button>
            ))}
          </div>
        </div>
        <form onSubmit={submit} className="grid">
          <h2>Login</h2>
          {error && <ErrorState message={error} />}
          <label>Email<input value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          <label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          <button disabled={loading}>{loading ? "Signing in..." : "Sign in"}</button>
          <Link to="/register">Create learner account</Link>
        </form>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ fullName: "", email: "", password: "" });
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!form.fullName || !form.email || !form.password) {
      setError("All fields are required.");
      return;
    }
    try {
      await register(form.fullName, form.email, form.password);
      navigate("/");
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  return (
    <div className="auth-screen">
      <form className="auth-card" onSubmit={submit}>
        <div>
          <h1>Register as learner</h1>
          <p className="muted">New accounts are learner accounts by design. Admin and instructor accounts are seeded for testing.</p>
        </div>
        <div className="grid">
          {error && <ErrorState message={error} />}
          <label>Full name<input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></label>
          <label>Email<input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
          <label>Password<input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
          <button>Create account</button>
          <Link to="/login">Back to login</Link>
        </div>
      </form>
    </div>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const offerings = useApi<any[]>("/offerings", []);
  const seminars = useApi<any[]>("/seminars", []);
  const categories = useApi<any[]>("/categories", []);
  const adminStats = useApi<any>(user?.role === "admin" ? "/admin/stats" : "/health", {});

  const publicStats = {
    totalCategories: categories.data.length,
    totalSeminarTemplates: seminars.data.length,
    totalOfferings: offerings.data.length,
    publishedOfferings: offerings.data.filter((item) => item?.status === "published").length,
  };

  return (
    <>
      <PageTitle title={`Welcome, ${user?.fullName ?? "Guest"}`} subtitle="Professional academic dashboard" />
      <div className="grid stats-grid">
        {user?.role === "admin" && !adminStats.error
          ? Object.entries(adminStats.data).slice(0, 12).map(([key, value]) => <StatCard key={key} label={key} value={String(value)} />)
          : Object.entries(publicStats).map(([key, value]) => <StatCard key={key} label={key} value={value} />)}
      </div>
      <Panel title="Featured seminar offerings">
        {offerings.loading ? <Loading /> : (
          <DataTable
            rows={offerings.data.slice(0, 5)}
            columns={[
              { key: "title", label: "Offering", render: (row) => <Link to={`/offerings/${row.id}`}>{row.title}</Link> },
              { key: "template", label: "Seminar", render: (row) => row.template?.title },
              { key: "price", label: "Price", render: (row) => money(row.price) },
              { key: "status", label: "Status", render: (row) => <Badge>{row.status}</Badge> },
              { key: "seatsRemaining", label: "Seats left" },
            ]}
          />
        )}
      </Panel>
    </>
  );
}

export function CategoriesPage() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useApi<any[]>("/categories", []);
  const [form, setForm] = useState({ name: "", description: "" });
  const [message, setMessage] = useState("");

  async function create(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    try {
      await api.post("/categories", form);
      setForm({ name: "", description: "" });
      reload();
    } catch (err) {
      setMessage(getErrorMessage(err));
    }
  }

  async function remove(id: string) {
    setMessage("");
    try {
      await api.delete(`/categories/${id}`);
      reload();
    } catch (err) {
      setMessage(getErrorMessage(err));
    }
  }

  return (
    <>
      <PageTitle title="Categories" subtitle="CATEGORY entity" />
      {message && <ErrorState message={message} />}
      {user?.role === "admin" && (
        <Panel title="Add category">
          <form className="form-grid" onSubmit={create}>
            <label>Name<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>
            <label>Description<input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
            <button>Add</button>
          </form>
        </Panel>
      )}
      <Panel title="Category list">
        {loading ? <Loading /> : error ? <ErrorState message={error} /> : (
          <DataTable
            rows={data}
            columns={[
              { key: "name", label: "Name" },
              { key: "description", label: "Description" },
              { key: "isActive", label: "Status", render: (row) => <Badge>{row.isActive ? "active" : "cancelled"}</Badge> },
              { key: "actions", label: "Actions", render: (row) => user?.role === "admin" ? <button className="danger" onClick={() => remove(row.id)}>Delete</button> : "Read only" },
            ]}
          />
        )}
      </Panel>
    </>
  );
}

export function SeminarsPage() {
  const [search, setSearch] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const query = `/seminars?search=${encodeURIComponent(search)}&difficulty=${encodeURIComponent(difficulty)}`;
  const { data, loading, error } = useApi<any[]>(query, []);

  return (
    <>
      <PageTitle title="Seminar templates" subtitle="SEMINAR_TEMPLATE entity" />
      <Panel title="Search and filters">
        <div className="form-grid">
          <label>Search<input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="database, SQL, React..." /></label>
          <label>Difficulty<select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}><option value="">All</option><option>beginner</option><option>intermediate</option><option>advanced</option></select></label>
        </div>
      </Panel>
      <Panel title="Templates">
        {loading ? <Loading /> : error ? <ErrorState message={error} /> : (
          <DataTable rows={data} columns={[
            { key: "title", label: "Title", render: (row) => <Link to={`/seminars/${row.id}`}>{row.title}</Link> },
            { key: "category", label: "Category", render: (row) => row.category?.name },
            { key: "difficulty", label: "Difficulty", render: (row) => <Badge>{row.difficulty}</Badge> },
            { key: "language", label: "Language" },
            { key: "estimatedDurationHours", label: "Duration", render: (row) => `${row.estimatedDurationHours} hours` },
          ]} />
        )}
      </Panel>
    </>
  );
}

export function SeminarDetailsPage() {
  const { id = "" } = useParams();
  const { data, loading, error } = useApi<any>(`/seminars/${id}`, null);
  if (loading) return <Loading />;
  if (error) return <ErrorState message={error} />;
  if (!data) return <Empty />;
  return (
    <>
      <PageTitle title={data.title} subtitle="Seminar details" />
      <Panel title="Template information">
        <p>{data.description}</p>
        <div className="actions"><Badge>{data.difficulty}</Badge><Badge>{data.language}</Badge><Badge>{data.certificateEligible ? "active" : "cancelled"}</Badge></div>
      </Panel>
      <Panel title="Available offerings">
        <DataTable rows={data.offerings ?? []} columns={[
          { key: "title", label: "Offering", render: (row) => <Link to={`/offerings/${row.id}`}>{row.title}</Link> },
          { key: "date", label: "Date range", render: (row) => dateRange(row.startDate, row.endDate) },
          { key: "price", label: "Price", render: (row) => money(row.price) },
          { key: "status", label: "Status", render: (row) => <Badge>{row.status}</Badge> },
        ]} />
      </Panel>
    </>
  );
}

export function OfferingsPage() {
  const { data, loading, error } = useApi<any[]>("/offerings", []);
  return (
    <>
      <PageTitle title="Scheduled offerings" subtitle="SEMINAR_OFFERING entity" />
      <Panel title="Offerings">
        {loading ? <Loading /> : error ? <ErrorState message={error} /> : (
          <DataTable rows={data} columns={[
            { key: "title", label: "Offering", render: (row) => <Link to={`/offerings/${row.id}`}>{row.title}</Link> },
            { key: "price", label: "Price", render: (row) => money(row.price) },
            { key: "capacity", label: "Capacity" },
            { key: "status", label: "Status", render: (row) => <Badge>{row.status}</Badge> },
            { key: "date", label: "Dates", render: (row) => dateRange(row.startDate, row.endDate) },
            { key: "registrationDeadline", label: "Deadline" },
          ]} />
        )}
      </Panel>
    </>
  );
}

export function OfferingDetailsPage() {
  const { id = "" } = useParams();
  const { user } = useAuth();
  const { data, loading, error } = useApi<any>(`/offerings/${id}/details`, null);
  if (loading) return <Loading />;
  if (error) return <ErrorState message={error} />;
  if (!data) return <Empty />;
  return (
    <>
      <PageTitle title={data.title} subtitle="Offering details" />
      <div className="grid cols-4">
        <StatCard label="Price" value={money(data.price)} />
        <StatCard label="Capacity" value={data.capacity} />
        <StatCard label="Confirmed" value={data.confirmedCount} />
        <StatCard label="Seats left" value={data.seatsRemaining} />
      </div>
      <Panel title="Full information">
        <p>{data.template?.description}</p>
        <div className="actions"><Badge>{data.status}</Badge><Badge>{data.locationType}</Badge><Badge>{dateRange(data.startDate, data.endDate)}</Badge></div>
      </Panel>
      <Panel title="Instructors (INSTRUCTOR_PROFILE + OFFERING_INSTRUCTOR)">
        <DataTable rows={data.instructors ?? []} columns={[
          { key: "fullName", label: "Instructor" },
          { key: "roleTitle", label: "Offering role" },
          { key: "expertise", label: "Expertise", render: (row) => row.expertise?.join(", ") },
        ]} />
      </Panel>
      <Panel title="Sessions and reviews">
        <div className="grid cols-2">
          <DataTable rows={data.sessions ?? []} columns={[
            { key: "title", label: "Session", render: (row) => <Link to={`/resources?session=${row.id}`}>{row.title}</Link> },
            { key: "sessionDate", label: "Date" },
            { key: "time", label: "Time", render: (row) => `${row.startTime}-${row.endTime}` },
          ]} />
          <DataTable rows={data.reviews ?? []} columns={[
            { key: "rating", label: "Rating" },
            { key: "comment", label: "Comment" },
          ]} />
        </div>
      </Panel>
      {user?.role === "learner" && <Link to={`/enroll/${data.id}`}><button>Enroll in this offering</button></Link>}
    </>
  );
}

export function EnrollmentPage() {
  const { offeringId = "" } = useParams();
  const navigate = useNavigate();
  const { data } = useApi<any>(`/offerings/${offeringId}/details`, null);
  const [couponCode, setCouponCode] = useState("");
  const [preview, setPreview] = useState<any>(null);
  const [error, setError] = useState("");

  async function validateCoupon() {
    setError("");
    try {
      const response = await api.post("/coupons/validate", { code: couponCode, offeringId });
      setPreview(response.data);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function enroll() {
    setError("");
    try {
      const response = await api.post("/enrollments", { offeringId, couponCode: couponCode || undefined });
      navigate(response.data.finalPrice > 0 ? `/payment/${response.data.id}` : "/my-enrollments");
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  return (
    <>
      <PageTitle title="Confirm enrollment" subtitle="ENROLLMENT + COUPON_REDEMPTION entities" />
      {error && <ErrorState message={error} />}
      <Panel title={data?.title ?? "Offering"}>
        <p>Original price: <strong>{money(data?.price)}</strong></p>
        {preview && <p className="success">Coupon valid. Discount: {money(preview.discountAmount)}. Final price: {money(preview.finalPrice)}.</p>}
        <div className="form-grid">
          <label>Optional coupon code<input value={couponCode} onChange={(e) => setCouponCode(e.target.value.toUpperCase())} placeholder="DB20" /></label>
          <button className="secondary" type="button" onClick={validateCoupon} disabled={!couponCode}>Validate coupon</button>
          <button type="button" onClick={enroll}>Confirm enrollment</button>
        </div>
      </Panel>
    </>
  );
}

export function PaymentPage() {
  const { enrollmentId = "" } = useParams();
  const { data, loading, error, reload } = useApi<any[]>(`/enrollments/${enrollmentId}/payments`, []);
  const [message, setMessage] = useState("");

  async function simulate(status: "successful" | "failed") {
    setMessage("");
    try {
      const response = await api.post("/payments/simulate", { enrollmentId, method: "card", forceStatus: status });
      setMessage(`Payment ${response.data.status}: ${response.data.transactionRef}`);
      reload();
    } catch (err) {
      setMessage(getErrorMessage(err));
    }
  }

  return (
    <>
      <PageTitle title="Payment simulation" subtitle="PAYMENT entity" />
      {message && <div className={message.includes("successful") ? "success" : "alert"}>{message}</div>}
      <Panel title="Payment attempts">
        {loading ? <Loading /> : error ? <ErrorState message={error} /> : (
          <DataTable rows={data} columns={[
            { key: "transactionRef", label: "Reference" },
            { key: "amount", label: "Amount", render: (row) => money(row.amount) },
            { key: "method", label: "Method" },
            { key: "status", label: "Status", render: (row) => <Badge>{row.status}</Badge> },
          ]} />
        )}
        <div className="actions">
          <button onClick={() => simulate("successful")}>Simulate successful payment</button>
          <button className="secondary" onClick={() => simulate("failed")}>Simulate failed payment</button>
        </div>
      </Panel>
    </>
  );
}

export function MyEnrollmentsPage() {
  const { data, loading, error } = useApi<any[]>("/enrollments/my", []);
  return (
    <>
      <PageTitle title="My enrollments" subtitle="Learner enrollment records" />
      <Panel title="Enrollment list">
        {loading ? <Loading /> : error ? <ErrorState message={error} /> : (
          <DataTable rows={data} columns={[
            { key: "template", label: "Seminar", render: (row) => row.template?.title },
            { key: "offering", label: "Offering", render: (row) => <Link to={`/offerings/${row.offeringId}`}>{row.offering?.title}</Link> },
            { key: "status", label: "Status", render: (row) => <Badge>{row.status}</Badge> },
            { key: "paymentStatus", label: "Payment", render: (row) => <Badge>{row.paymentStatus}</Badge> },
            { key: "certificateEligible", label: "Certificate", render: (row) => row.certificateEligible ? "Eligible" : "Not eligible" },
            { key: "pay", label: "Action", render: (row) => row.paymentStatus === "pending" ? <Link to={`/payment/${row.id}`}>Pay now</Link> : "No action" },
          ]} />
        )}
      </Panel>
    </>
  );
}

export function SessionsPage() {
  const { offeringId = "off-db-march" } = useParams();
  const { data, loading, error } = useApi<any[]>(`/offerings/${offeringId}/sessions`, []);
  return (
    <>
      <PageTitle title="Sessions" subtitle="SESSION entity" />
      <Panel title="Session schedule">
        {loading ? <Loading /> : error ? <ErrorState message={error} /> : (
          <DataTable rows={data} columns={[
            { key: "title", label: "Session" },
            { key: "sessionDate", label: "Date" },
            { key: "time", label: "Time", render: (row) => `${row.startTime} - ${row.endTime}` },
            { key: "meetingLink", label: "Meeting", render: (row) => <a href={row.meetingLink}>Open link</a> },
            { key: "recordingLink", label: "Recording", render: (row) => row.recordingLink ? <a href={row.recordingLink}>Recording</a> : "Pending" },
          ]} />
        )}
      </Panel>
    </>
  );
}

export function ResourcesPage() {
  const { data, loading, error } = useApi<any[]>("/resources", []);
  return (
    <>
      <PageTitle title="Session resources" subtitle="SESSION_RESOURCE entity" />
      <Panel title="Resources">
        {loading ? <Loading /> : error ? <ErrorState message={error} /> : (
          <DataTable rows={data} columns={[
            { key: "title", label: "Title" },
            { key: "sessionId", label: "Session ID" },
            { key: "type", label: "Type", render: (row) => <Badge>{row.type}</Badge> },
            { key: "url", label: "URL", render: (row) => <a href={row.url}>{row.url}</a> },
          ]} />
        )}
      </Panel>
    </>
  );
}

export function AttendancePage() {
  const { user } = useAuth();
  const [sessionId, setSessionId] = useState("ses-db-1");
  const [enrollmentId, setEnrollmentId] = useState("enr-1");
  const [status, setStatus] = useState("present");
  const { data, loading, error, reload } = useApi<any[]>(`/sessions/${sessionId}/attendance`, []);
  const sessions = useApi<any[]>("/offerings/off-db-march/sessions", []);
  const enrollments = useApi<any[]>("/enrollments", []);

  async function mark() {
    await api.post("/attendance", { sessionId, enrollmentId, status });
    reload();
  }

  return (
    <>
      <PageTitle title="Attendance" subtitle="SESSION_ATTENDANCE entity" />
      {user?.role !== "learner" && (
        <Panel title="Mark attendance">
          <div className="form-grid">
            <label>Session<select value={sessionId} onChange={(e) => setSessionId(e.target.value)}>{sessions.data.map((session) => <option key={session.id} value={session.id}>{session.title}</option>)}</select></label>
            <label>Enrollment<select value={enrollmentId} onChange={(e) => setEnrollmentId(e.target.value)}>{enrollments.data.map((enrollment) => <option key={enrollment.id} value={enrollment.id}>{enrollment.learner?.fullName ?? enrollment.id}</option>)}</select></label>
            <label>Status<select value={status} onChange={(e) => setStatus(e.target.value)}><option>present</option><option>late</option><option>absent</option></select></label>
            <button onClick={mark}>Mark attendance</button>
          </div>
        </Panel>
      )}
      <Panel title="Attendance records">
        {loading ? <Loading /> : error ? <ErrorState message={error} /> : (
          <DataTable rows={data} columns={[
            { key: "sessionId", label: "Session" },
            { key: "enrollmentId", label: "Enrollment" },
            { key: "status", label: "Status", render: (row) => <Badge>{row.status}</Badge> },
            { key: "markedAt", label: "Marked at" },
          ]} />
        )}
      </Panel>
    </>
  );
}

export function QuestionsPage() {
  const { user } = useAuth();
  const [sessionId, setSessionId] = useState("ses-db-2");
  const [enrollmentId, setEnrollmentId] = useState("enr-1");
  const [body, setBody] = useState("");
  const [answer, setAnswer] = useState("");
  const { data, loading, error, reload } = useApi<any[]>(`/sessions/${sessionId}/questions`, []);

  async function ask() {
    await api.post("/questions", { sessionId, enrollmentId, title: body.slice(0, 40) || "Question", body });
    setBody("");
    reload();
  }

  async function answerQuestion(questionId: string) {
    await api.post(`/questions/${questionId}/answers`, { body: answer || "Answered by instructor." });
    setAnswer("");
    reload();
  }

  return (
    <>
      <PageTitle title="Questions and answers" subtitle="SESSION_QUESTION + SESSION_ANSWER entities" />
      {user?.role === "learner" && (
        <Panel title="Ask a question">
          <div className="form-grid">
            <label>Session ID<input value={sessionId} onChange={(e) => setSessionId(e.target.value)} /></label>
            <label>Enrollment ID<input value={enrollmentId} onChange={(e) => setEnrollmentId(e.target.value)} /></label>
            <label>Question<textarea value={body} onChange={(e) => setBody(e.target.value)} /></label>
            <button onClick={ask}>Ask question</button>
          </div>
        </Panel>
      )}
      <Panel title="Question board">
        {loading ? <Loading /> : error ? <ErrorState message={error} /> : (
          <DataTable rows={data} columns={[
            { key: "title", label: "Question" },
            { key: "learner", label: "Learner", render: (row) => row.learner?.fullName },
            { key: "status", label: "Status", render: (row) => <Badge>{row.status}</Badge> },
            { key: "answers", label: "Answers", render: (row) => row.answers?.map((item: any) => item.body).join(" | ") || "No answer yet" },
            { key: "action", label: "Instructor action", render: (row) => user?.role !== "learner" ? <span className="actions"><input placeholder="Answer" value={answer} onChange={(e) => setAnswer(e.target.value)} /><button onClick={() => answerQuestion(row.id)}>Answer</button></span> : "" },
          ]} />
        )}
      </Panel>
    </>
  );
}

export function CertificatesPage() {
  const { data, loading, error } = useApi<any[]>("/certificates/my", []);
  return (
    <>
      <PageTitle title="Certificates" subtitle="CERTIFICATE entity" />
      <Panel title="Earned certificates">
        {loading ? <Loading /> : error ? <ErrorState message={error} /> : (
          <DataTable rows={data} columns={[
            { key: "certificateCode", label: "Code" },
            { key: "issuedAt", label: "Issued at" },
            { key: "verify", label: "Verification URL", render: (row) => `http://localhost:5173/certificates/verify/${row.certificateCode}` },
          ]} />
        )}
      </Panel>
    </>
  );
}

export function ReviewsPage() {
  const { data: enrollments } = useApi<any[]>("/enrollments/my", []);
  const [enrollmentId, setEnrollmentId] = useState("enr-1");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [message, setMessage] = useState("");

  async function submit() {
    setMessage("");
    try {
      await api.post("/reviews", { enrollmentId, rating, comment });
      setMessage("Review submitted.");
    } catch (err) {
      setMessage(getErrorMessage(err));
    }
  }

  return (
    <>
      <PageTitle title="Reviews" subtitle="REVIEW entity" />
      {message && <div className={message.includes("submitted") ? "success" : "alert"}>{message}</div>}
      <Panel title="Submit review after completion">
        <div className="form-grid">
          <label>Enrollment<select value={enrollmentId} onChange={(e) => setEnrollmentId(e.target.value)}>{enrollments.map((enrollment) => <option key={enrollment.id} value={enrollment.id}>{enrollment.offering?.title} ({enrollment.status})</option>)}</select></label>
          <label>Rating<input type="number" min={1} max={5} value={rating} onChange={(e) => setRating(Number(e.target.value))} /></label>
          <label>Comment<textarea value={comment} onChange={(e) => setComment(e.target.value)} /></label>
          <button onClick={submit}>Submit review</button>
        </div>
      </Panel>
    </>
  );
}

export function InstructorDashboardPage() {
  const { data, loading, error, reload } = useApi<any>("/instructor/dashboard", null);
  const [answer, setAnswer] = useState("");

  async function answerQuestion(questionId: string) {
    await api.post(`/questions/${questionId}/answers`, { body: answer || "Answered from instructor dashboard." });
    setAnswer("");
    reload();
  }

  if (loading) return <Loading />;
  if (error) return <ErrorState message={error} />;
  return (
    <>
      <PageTitle title="Instructor dashboard" subtitle="Assigned offerings, sessions, open questions" />
      <div className="grid cols-3">
        <StatCard label="Assigned offerings" value={data.offerings.length} />
        <StatCard label="Sessions" value={data.sessions.length} />
        <StatCard label="Open questions" value={data.openQuestions.length} />
      </div>
      <Panel title="Assigned offerings">
        <DataTable rows={data.offerings} columns={[
          { key: "title", label: "Offering", render: (row) => <Link to={`/offerings/${row.id}`}>{row.title}</Link> },
          { key: "status", label: "Status", render: (row) => <Badge>{row.status}</Badge> },
          { key: "seatsRemaining", label: "Seats left" },
        ]} />
      </Panel>
      <Panel title="Open questions">
        <DataTable rows={data.openQuestions} columns={[
          { key: "title", label: "Question" },
          { key: "body", label: "Details" },
          { key: "answer", label: "Answer", render: (row) => <span className="actions"><input value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Write answer" /><button onClick={() => answerQuestion(row.id)}>Answer</button></span> },
        ]} />
      </Panel>
    </>
  );
}

export function AdminDashboardPage() {
  const stats = useApi<any>("/admin/stats", {});
  const tables = useApi<any>("/admin/tables", {});
  const statsEntries = Object.entries(stats.data ?? {});
  const tableData = tables.data ?? {};

  return (
    <>
      <PageTitle title="Admin dashboard" subtitle="Administration and all database entities" />
      {stats.error && <ErrorState message={stats.error} />}
      <div className="grid stats-grid">
        {statsEntries.map(([key, value]) => <StatCard key={key} label={key} value={String(value)} />)}
      </div>
      {[
        ["USER_ACCOUNT", "users"],
        ["INSTRUCTOR_PROFILE", "instructorProfiles"],
        ["CATEGORY", "categories"],
        ["SEMINAR_TEMPLATE", "seminars"],
        ["SEMINAR_OFFERING", "offerings"],
        ["OFFERING_INSTRUCTOR", "offeringInstructors"],
        ["SESSION", "sessions"],
        ["ENROLLMENT", "enrollments"],
        ["PAYMENT", "payments"],
        ["COUPON", "coupons"],
        ["COUPON_REDEMPTION", "couponRedemptions"],
        ["SESSION_RESOURCE", "resources"],
        ["SESSION_ATTENDANCE", "attendance"],
        ["CERTIFICATE", "certificates"],
        ["REVIEW", "reviews"],
        ["SESSION_QUESTION", "questions"],
        ["SESSION_ANSWER", "answers"],
      ].map(([title, key]) => (
        <Panel key={key} title={title}>
          <DataTable rows={tableData[key] ?? []} columns={Object.keys((tableData[key] ?? [])[0] ?? { id: "" }).slice(0, 6).map((column) => ({
            key: column,
            label: column,
            render: (row: any) => typeof row[column] === "object" ? JSON.stringify(row[column]) : String(row[column] ?? ""),
          }))} />
        </Panel>
      ))}
    </>
  );
}

export function NotFoundPage() {
  return <ErrorState message="Page not found." />;
}
