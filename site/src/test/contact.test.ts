import { describe, expect, it } from "vitest";
import { contactSchema } from "@/lib/contact";

const base = {
  fullName: "Awa Diop",
  email: "awa@exemple.sn",
  subject: "Partenariat",
  message: "Bonjour, parlons de notre projet.",
  source: "contact" as const,
};

describe("Contact form rules", () => {
  it("accepts a request with only the required fields", () => {
    expect(contactSchema.safeParse(base).success).toBe(true);
  });
  it("rejects an invalid e-mail", () => {
    expect(contactSchema.safeParse({ ...base, email: "awa@" }).success).toBe(false);
  });
  it("requires a message", () => {
    expect(contactSchema.safeParse({ ...base, message: "" }).success).toBe(false);
  });
  it("requires a subject from the list", () => {
    expect(contactSchema.safeParse({ ...base, subject: "Autre chose" }).success).toBe(false);
  });
});
