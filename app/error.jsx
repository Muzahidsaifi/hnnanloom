"use client";
export default function ErrorPage({ reset }) {
  return (
    <section className="center">
      <small>HNNAN LOOM</small>
      <h2>Unable to load this page</h2>
      <button className="btn" onClick={reset}>
        Try again · ลองอีกครั้ง
      </button>
    </section>
  );
}
