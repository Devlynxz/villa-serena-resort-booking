"use client";

// Last resort when the root layout itself fails (so no styles or fonts are guaranteed).
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", margin: 0, padding: "3rem 1rem", color: "#0b1f3f", background: "#ffffff" }}>
        <main style={{ maxWidth: 480, margin: "0 auto" }}>
          <h1 style={{ fontFamily: "Georgia, serif", fontWeight: 400, fontSize: 28 }}>The site is having trouble</h1>
          <p style={{ color: "#4c665e", lineHeight: 1.6 }}>Nothing was charged. Please try again in a few minutes.</p>
          <button
            type="button"
            onClick={reset}
            style={{ marginTop: 16, padding: "12px 18px", borderRadius: 8, border: "1px solid #8fa59d", background: "#fff", fontWeight: 600, cursor: "pointer" }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
