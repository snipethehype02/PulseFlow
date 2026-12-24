export function LoadingScreen() {
  return (
    <div style={{
      display: "flex",
      height: "100vh",
      width: "100vw",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "var(--pf-canvas)",
    }}
      role="status"
      aria-label="Loading PulseFlow"
    >
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "16px" }}>
        <div style={{
          width: "40px",
          height: "40px",
          borderRadius: "50%",
          border: "4px solid var(--pf-line)",
          borderTopColor: "var(--pf-action)",
          animation: "spin 1s linear infinite",
        }} aria-hidden="true" />
        <span style={{ color: "var(--pf-ink2)", fontSize: "14px" }}>Loading PulseFlow…</span>
      </div>
    </div>
  );
}
