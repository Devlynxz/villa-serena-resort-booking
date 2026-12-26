import { createElement } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { sendEmail } from "../email/send";
import { resetEnvCache } from "../env";

const send = vi.hoisted(() => vi.fn(async () => ({ data: { id: "email_1" }, error: null })));
vi.mock("resend", () => ({
  Resend: class {
    emails = { send };
  },
}));

const message = { to: "guest@example.com", subject: "Your booking", react: createElement("p", null, "Hello") };

beforeEach(() => {
  vi.stubEnv("DATABASE_URL", "postgresql://user:pass@localhost:5432/reserva");
  vi.stubEnv("BETTER_AUTH_SECRET", "x".repeat(32));
  vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");
  vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3000");
  vi.stubEnv("RESEND_API_KEY", "re_123");
  vi.stubEnv("EMAIL_FROM", "Villa Serena <bookings@villaserena.example>");
  resetEnvCache();
});

afterEach(() => {
  vi.unstubAllEnvs();
  resetEnvCache();
  send.mockClear();
});

// The booking form tells demo visitors that no email is sent, so a key left in the
// environment must not change that.
it("never sends from a demo site, even with a key set", async () => {
  vi.stubEnv("DEMO_MODE", "true");
  resetEnvCache();
  expect(await sendEmail(message)).toEqual({ status: "skipped" });
  expect(send).not.toHaveBeenCalled();
});

it("sends from a real site", async () => {
  vi.stubEnv("DEMO_MODE", "false");
  resetEnvCache();
  expect(await sendEmail(message)).toEqual({ status: "sent", id: "email_1" });
});
