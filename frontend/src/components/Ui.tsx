import type { ReactNode } from "react";

export function Badge({ children }: { children: ReactNode }) {
  const text = String(children).toLowerCase();
  return <span className={`badge badge-${text.replace(/\s+/g, "-")}`}>{children}</span>;
}

export function StatCard({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="stat-card">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export function Loading() {
  return <div className="state">Loading data...</div>;
}

export function Empty({ message = "No records found." }: { message?: string }) {
  return <div className="state muted">{message}</div>;
}

export function ErrorState({ message }: { message: string }) {
  return <div className="alert">{message}</div>;
}

export function Panel({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="panel">
      <div className="panel-header">
        <h2>{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}
