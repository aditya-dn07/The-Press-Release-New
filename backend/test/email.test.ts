import { afterEach, describe, expect, it, vi } from "vitest";
import { env } from "../src/config/env.js";
import {
  emailTransport,
  sendContactMessage,
  sendOrganisationVerified,
  sendReleaseApproved,
  sendReleaseRejected,
  sendWithBrevo,
  type Email,
} from "../src/services/email.service.js";

// The Brevo transport (TRD 10) is tested with a mocked fetch: no real email is ever sent.

const email: Email = {
  to: { email: "jo@example.com", name: "Jo" },
  subject: "Hello",
  html: "<p>Hello</p>",
  text: "Hello",
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Brevo transport", () => {
  it("posts one JSON request with the API key, sender, recipient and both bodies", async () => {
    const fetchMock = vi.fn(async () => new Response("{}", { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    const saved = { ...env };
    Object.assign(env, {
      BREVO_API_KEY: "test-api-key",
      MAIL_FROM_EMAIL: "no-reply@example.com",
      MAIL_FROM_NAME: "The Press Release",
    });
    try {
      await sendWithBrevo({ ...email, replyTo: { email: "sender@example.com" } });
    } finally {
      Object.assign(env, saved);
    }
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.brevo.com/v3/smtp/email");
    expect(init.method).toBe("POST");
    expect(init.headers).toMatchObject({
      "api-key": "test-api-key",
      "content-type": "application/json",
      accept: "application/json",
    });
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(JSON.parse(init.body as string)).toEqual({
      sender: { email: "no-reply@example.com", name: "The Press Release" },
      to: [{ email: "jo@example.com", name: "Jo" }],
      replyTo: { email: "sender@example.com" },
      subject: "Hello",
      htmlContent: "<p>Hello</p>",
      textContent: "Hello",
    });
  });

  it("treats a non-2xx response or a network failure as a failed send", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("bad key", { status: 401 })),
    );
    await expect(sendWithBrevo(email)).rejects.toThrow(/401/);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new DOMException("timed out", "TimeoutError");
      }),
    );
    await expect(sendWithBrevo(email)).rejects.toThrow();
  });

  it("is used by the transport when MAIL_TRANSPORT=brevo, and a failure does not throw", async () => {
    const fetchMock = vi.fn(async () => new Response("oops", { status: 500 }));
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const saved = env.MAIL_TRANSPORT;
    env.MAIL_TRANSPORT = "brevo";
    try {
      await expect(emailTransport.send(email)).rejects.toThrow();
      // The message helpers log and report false instead of throwing (TRD 10).
      await expect(
        sendOrganisationVerified({ email: "jo@example.com", name: "Jo" }, { name: "Org" }),
      ).resolves.toBe(false);
    } finally {
      env.MAIL_TRANSPORT = saved;
    }
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("message content", () => {
  it("builds each Phase 1 message with an escaped HTML body and a plain-text body", async () => {
    const sent: Email[] = [];
    vi.spyOn(emailTransport, "send").mockImplementation(async (e) => {
      sent.push(e);
    });
    const to = { email: "jo@example.com", name: "Jo <b>" };
    await sendReleaseApproved(to, {
      title: "Big & bold",
      slug: "big-and-bold",
      organisationSlug: "kiwi-ltd",
    });
    await sendReleaseRejected(
      to,
      { code: "ab3k9mtp", title: "Big news today" },
      "Please fix the <script> tag",
    );
    await sendOrganisationVerified(to, { name: "Kiwi Ltd" });
    await sendContactMessage({
      name: "Sam",
      email: "sam@example.com",
      subject: "Question",
      message: "First paragraph.\n\nSecond paragraph.",
    });
    expect(sent.map((e) => e.subject)).toEqual([
      "Published: Big & bold",
      "Changes needed: Big news today",
      "Kiwi Ltd is verified",
      "Contact form: Question",
    ]);
    expect(sent[0].text).toContain("/releases/kiwi-ltd/big-and-bold");
    expect(sent[0].html).toContain("Jo &#60;b&#62;");
    expect(sent[1].html).not.toContain("<script>");
    expect(sent[1].text).toContain("Please fix the <script> tag");
    expect(sent[1].text).toContain("/dashboard/releases/big-news-today-ab3k9mtp/edit");
    expect(sent[3].to.email).toBe(env.CONTACT_RECIPIENT);
    expect(sent[3].replyTo).toEqual({ email: "sam@example.com", name: "Sam" });
    expect(sent[3].text).toContain("Second paragraph.");
  });
});
