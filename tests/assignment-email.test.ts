import { afterEach, expect, it, vi } from "vitest";
import { mailConfig, sendMail } from "@/lib/feedback/email";
import {
  assignmentMail,
  processAssignmentEmails,
  type AssignmentMessage,
} from "@/lib/notifications/assignment-email";

const origin = "https://crono.example.invalid";
const base: AssignmentMessage = {
  kind: "assigned",
  meetingId: "90000000-0000-4000-8000-000000000300",
  title: "Reunión general",
  date: "2099-01-04",
  time: "10:00",
  roles: ["Media · Operador de stream"],
};
const config = {
  sender: "crono@example.invalid",
  origin,
  apiKey: "fictitious-api-key-only",
};
const job = {
  id: "90000000-0000-4000-8000-000000000001",
  leaseToken: "90000000-0000-4000-8000-000000000002",
  recipient: "ana@example.invalid",
  sender: config.sender,
  origin,
  message: base,
};
afterEach(() => vi.restoreAllMocks());

it("is off unless its own switch is on", () => {
  const env = {
    FEEDBACK_EMAIL_ENABLED: "true",
    FEEDBACK_FROM_EMAIL: config.sender,
    BREVO_API_KEY: config.apiKey,
    APP_URL: origin,
  };
  expect(mailConfig(env, "ASSIGNMENT_EMAIL_ENABLED")).toBeNull();
  expect(
    mailConfig(
      { ...env, ASSIGNMENT_EMAIL_ENABLED: "true" },
      "ASSIGNMENT_EMAIL_ENABLED",
    ),
  ).not.toBeNull();
});

it.each([
  [
    base,
    "Te asignaron: Reunión general, domingo 4 de enero",
    `${origin}/bandeja?tab=responder`,
  ],
  [
    { ...base, kind: "schedule_changed", previousDate: "2098-12-28" },
    "Cambió el horario: Reunión general, domingo 4 de enero",
    `${origin}/bandeja?tab=responder`,
  ],
  [
    { ...base, kind: "removed" },
    "Cambio en tu participación: Reunión general, domingo 4 de enero",
    `${origin}/bandeja?tab=leer`,
  ],
  [
    {
      ...base,
      kind: "planner_unavailable_response",
      person: "Ana Ficticia",
    },
    "Alguien se bajó: Reunión general, domingo 4 de enero",
    `${origin}/bandeja?tab=responder`,
  ],
  [
    { ...base, kind: "meeting_cancelled" },
    "Se canceló: Reunión general, domingo 4 de enero",
    `${origin}/bandeja?tab=leer`,
  ],
] as const)("writes plain Spanish mail: %#", (message, subject, link) => {
  const mail = assignmentMail(message as AssignmentMessage, origin);
  expect(mail.subject).toBe(subject);
  expect(mail.text).toContain("domingo, 4 de enero");
  expect(mail.text).toContain("10:00");
  expect(mail.text).toContain(link);
});

it("sends each claimed job once through the simulated provider", async () => {
  const fetcher = vi.fn(async () =>
    Response.json({ messageId: "fictitious" }, { status: 201 }),
  );
  const rpc = vi.fn(async (name: string) => ({
    data: name === "claim_assignment_emails" ? [job] : null,
    error: null,
  }));
  const summary = await processAssignmentEmails(rpc, config, 5, fetcher);
  expect(summary).toEqual({
    processed: 1,
    accepted: 1,
    deferred: 0,
    failed: 0,
  });
  expect(fetcher).toHaveBeenCalledTimes(1);
  const body = JSON.parse(
    (fetcher.mock.calls[0] as unknown as [string, RequestInit])[1]
      .body as string,
  );
  expect(body.headers.idempotencyKey).toBe(job.id);
  expect(body.to).toEqual([{ email: job.recipient }]);
  expect(rpc).toHaveBeenCalledWith("finish_assignment_email", {
    p_id: job.id,
    p_lease: job.leaseToken,
    p_outcome: "accepted",
    p_message_id: "fictitious",
  });
});

it("never sends a job frozen for another sender", async () => {
  const fetcher = vi.fn();
  const rpc = vi.fn(async (name: string) => ({
    data:
      name === "claim_assignment_emails"
        ? [{ ...job, sender: "otro@example.invalid" }]
        : null,
    error: null,
  }));
  const summary = await processAssignmentEmails(rpc, config, 5, fetcher);
  expect(summary.deferred).toBe(1);
  expect(fetcher).not.toHaveBeenCalled();
});

it("ends every assignment mail with the link to choose which notices to get", () => {
  for (const kind of [
    "assigned",
    "schedule_changed",
    "removed",
    "planner_unavailable_response",
    "meeting_cancelled",
    "availability_asked",
  ] as const) {
    const { text } = assignmentMail({ ...base, kind }, origin);
    expect(
      text.endsWith(
        `Elegir qué avisos recibir: ${origin}/cuenta?abrir=notificaciones`,
      ),
    ).toBe(true);
  }
});

const responder = `${origin}/bandeja?tab=responder`;
const leer = `${origin}/bandeja?tab=leer`;
const choosePrefs = `${origin}/cuenta?abrir=notificaciones`;
const withPrevious = {
  ...base,
  kind: "schedule_changed" as const,
  previousDate: "2098-12-28",
  previousTime: "09:00",
};

it.each([
  ["assigned", base, "Te toca servir", `${responder}"`, "Responder si podés"],
  [
    "schedule_changed",
    withPrevious,
    "Cambió el horario",
    `${responder}"`,
    "Revisar si podés",
  ],
  [
    "meeting_cancelled",
    { ...base, kind: "meeting_cancelled" as const },
    "Se canceló",
    `${leer}"`,
    "Ver en tu Bandeja",
  ],
  [
    "removed",
    { ...base, kind: "removed" as const },
    "Ya no estás en este puesto",
    `${leer}"`,
    "Ver en tu Bandeja",
  ],
  [
    "planner_unavailable_response",
    { ...base, kind: "planner_unavailable_response" as const, person: "Ana" },
    "Falta alguien en Media · Operador de stream",
    `${responder}"`,
    "Buscar reemplazo",
  ],
  [
    "availability_asked",
    { ...base, kind: "availability_asked" as const, title: undefined },
    "¿Podés el domingo 4 de enero?",
    `${origin}/bandeja?tab=responder#disponibilidad"`,
    "Responder",
  ],
] as const)("%s carries the approved HTML", (_k, message, h1, href, label) => {
  const { html } = assignmentMail(message as AssignmentMessage, origin) as {
    html: string;
  };
  expect(html).toContain('lang="es"');
  expect(html).toContain(`>${h1}</h1>`);
  expect(html).toContain(`href="${href}`);
  expect(html).toContain(label);
  expect(html).toContain(`href="${choosePrefs}"`);
  expect(html).toContain("Elegir qué avisos recibir");
  expect(html).not.toMatch(/display:\s*flex/);
  // Gmail for Android keeps a cell's color only from a real bgcolor value.
  expect(html.match(/bgcolor=[^ >]+/g)?.length).toBeGreaterThan(2);
  for (const attr of html.match(/bgcolor=[^ >]+/g) ?? [])
    expect(attr).toMatch(/^bgcolor="#[0-9a-f]{6}"$/);
  expect(html).not.toMatch(/<div[^>]*background/);
  expect(html).not.toMatch(/<(svg|style|link)\b/i);
  // The logo is the only image (owner, 30/12/2026).
  const images = html.match(/<img[^>]*>/g);
  expect(images).toHaveLength(1);
  expect(images![0]).toMatch(/src="https:\/\/[^"?]+\/icons\/mail-mark\.png"/);
  expect(html).not.toMatch(/\sclass=/);
  expect(html).not.toContain("Dejar de recibir");
});

it("shows only AHORA when the previous date is unknown, both when known", () => {
  const known = assignmentMail(withPrevious, origin).html!;
  expect(known).toContain("ANTES");
  expect(known).toContain("AHORA");
  expect(known).toContain("Dom 28 dic · 09:00");
  expect(known).toContain("Dom 4 ene · 10:00");
  const unknown = assignmentMail(
    { ...base, kind: "schedule_changed" },
    origin,
  ).html!;
  expect(unknown).not.toContain("ANTES");
  expect(unknown).toContain("AHORA");
});

it("omits the task box when there are no roles", () => {
  expect(assignmentMail({ ...base, roles: [] }, origin).html).not.toContain(
    "Tu puesto",
  );
  expect(assignmentMail(base, origin).html).toContain("Tu puesto");
});

it("escapes everything people typed", () => {
  const title = `<b>"Hola" & 'chau'</b>`;
  for (const kind of [
    "assigned",
    "schedule_changed",
    "removed",
    "planner_unavailable_response",
    "meeting_cancelled",
  ] as const) {
    const { html } = assignmentMail(
      { ...base, kind, title, person: "<i>Ana", roles: ["Rol <x>"] },
      origin,
    );
    expect(html).not.toContain(title);
    expect(html).not.toContain("<b>");
    expect(html).not.toContain("<i>");
    expect(html).not.toContain("<x>");
    expect(html).toContain(
      "&lt;b&gt;&quot;Hola&quot; &amp; &#39;chau&#39;&lt;/b&gt;",
    );
  }
  const asked = assignmentMail(
    { ...base, kind: "availability_asked", roles: ["A<b>"] },
    origin,
  );
  expect(asked.html).not.toContain("A<b>");
  expect(asked.html).toContain("A&lt;b&gt;");
});

it("uses one ink band for every notice", () => {
  for (const kind of [
    "assigned",
    "schedule_changed",
    "removed",
    "planner_unavailable_response",
    "availability_asked",
    "meeting_cancelled",
  ] as const) {
    const { html } = assignmentMail({ ...base, kind }, origin);
    expect(html).toMatch(/bgcolor="#1b1b1f"/);
  }
});

it("names the month in every subject", () => {
  for (const kind of [
    "assigned",
    "schedule_changed",
    "removed",
    "planner_unavailable_response",
    "meeting_cancelled",
    "availability_asked",
  ] as const)
    expect(assignmentMail({ ...base, kind }, origin).subject).toContain(
      "enero",
    );
});

it("sends htmlContent next to textContent, and only when there is html", async () => {
  const envelope = {
    requestId: job.id,
    recipient: job.recipient,
    sender: job.sender,
    origin,
  };
  const bodyOf = async (mail: {
    subject: string;
    text: string;
    html?: string;
  }) => {
    const fetcher = vi.fn(async () =>
      Response.json({ messageId: "x" }, { status: 201 }),
    );
    await sendMail(envelope, mail, config.apiKey, fetcher);
    return JSON.parse(
      (fetcher.mock.calls[0] as unknown as [string, RequestInit])[1]
        .body as string,
    );
  };
  const withHtml = await bodyOf({ subject: "s", text: "t", html: "<p>h</p>" });
  expect(withHtml.htmlContent).toBe("<p>h</p>");
  expect(withHtml.textContent).toBe("t");
  const plain = await bodyOf({ subject: "s", text: "t" });
  expect("htmlContent" in plain).toBe(false);
  expect(plain.textContent).toBe("t");
});

it("opens schedule_changed with the new date, like assigned", () => {
  const html = assignmentMail(withPrevious, origin).html!;
  expect(html).toContain("Domingo 4 de enero");
  expect(html).toContain("Reunión general · 10:00");
});

it("keeps the date and the «title · time» line 4 px apart, in soft color", () => {
  for (const kind of [
    "assigned",
    "schedule_changed",
    "meeting_cancelled",
  ] as const) {
    const html = assignmentMail(
      { ...base, kind, previousDate: "2098-12-28" },
      origin,
    ).html!;
    expect(html).toMatch(
      /margin: 4px 0 0; font-size: 16px; line-height: 1.55; color: #4c4c54;">Reunión general · 10:00/,
    );
  }
});

it("stops the batch when the provider rejects the key or the credit", async () => {
  const fetcher = vi.fn(async () => new Response("{}", { status: 403 }));
  const rpc = vi.fn(async (name: string) => ({
    data: name === "claim_assignment_emails" ? [job, job] : null,
    error: null,
  }));
  expect(
    await processAssignmentEmails(
      rpc,
      config,
      5,
      fetcher as unknown as typeof fetch,
    ),
  ).toEqual({
    processed: 2,
    accepted: 0,
    deferred: 2,
    failed: 0,
    providerBlocked: true,
  });
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(
    (rpc.mock.calls as unknown as [string, { p_outcome?: string }][])
      .slice(1)
      .map((c) => c[1].p_outcome),
  ).toEqual(["provider_blocked", "provider_blocked"]);
});

const declined: AssignmentMessage = {
  ...base,
  kind: "planner_unavailable_response",
  person: "Martín Ficticio",
  roles: ["Sonido · Consola"],
};
const assignmentId = "90000000-0000-4000-8000-000000000500";
const choice = `${origin}/cronograma/${base.meetingId}/personas?asignar=${assignmentId}`;

it("«no puede» names who is free that day and opens the choice", () => {
  const mail = assignmentMail(
    {
      ...declined,
      replacement: {
        assignmentId,
        people: [
          { name: "Pablo Ríos", role: "Consola", answer: "can", times: 1 },
          { name: "Sofía Herrera", answer: "none", times: 3 },
        ],
        more: 2,
      },
    },
    origin,
  );
  for (const part of [mail.text, mail.html.replaceAll("\u00a0", " ")]) {
    expect(part).toContain("Pablo Ríos");
    expect(part).toContain("Hace Consola · Dijo que puede · 1 vez este mes");
    expect(part).toContain("3 veces este mes");
    expect(part).not.toContain("undefined");
    expect(part).toContain("Y 2 personas más.");
    expect(part).toContain(choice);
  }
  expect(mail.html).toContain("Elegir reemplazo");
});

it("«no puede» says so when nobody is free", () => {
  const mail = assignmentMail(
    { ...declined, replacement: { assignmentId, people: [], more: 0 } },
    origin,
  );
  for (const part of [mail.text, mail.html]) {
    expect(part).toContain(
      "No encontramos a nadie libre en el equipo ese día.",
    );
    expect(part).not.toMatch(/libres ese día/i);
    expect(part).toContain(choice);
  }
});

it("«no puede» without the list stays as it was", () => {
  const mail = assignmentMail(declined, origin);
  expect(mail.html).toContain("Buscar reemplazo");
  expect(mail.html).not.toContain("LIBRES");
  expect(mail.text).toContain(`${origin}/bandeja?tab=responder`);
  expect(mail.text).not.toContain("asignar=");
});
