export function LoadingScreen() {
  return (
    <div
      className="flex h-screen w-screen items-center justify-center bg-canvas"
      role="status"
      aria-label="Loading PulseFlow"
    >
      <div className="flex flex-col items-center gap-4">
        <div
          className="h-10 w-10 rounded-full border-4 border-line border-t-action animate-spin"
          aria-hidden="true"
        />
        <span className="text-ink2 text-sm">Loading PulseFlow…</span>
      </div>
    </div>
  );
}
