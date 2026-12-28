import { describe, expect, it } from "vitest";
import { contactKind, contactSchema } from "@/lib/contact";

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
  it("accepts a phone number with its country code instead of an e-mail", () => {
    expect(
      contactSchema.safeParse({ ...base, email: "", phone: "+221 77 123 45 67" }).success,
    ).toBe(true);
  });
  it("requires an e-mail or a phone number", () => {
    expect(contactSchema.safeParse({ ...base, email: "", phone: "" }).success).toBe(false);
  });
  it("rejects a phone number without its country code", () => {
    expect(contactSchema.safeParse({ ...base, email: "", phone: "77 123 45 67" }).success).toBe(
      false,
    );
  });
  it("tells an e-mail from a phone number in the home page field", () => {
    expect(contactKind("awa@coop.sn")).toBe("email");
    expect(contactKind("+221 77 123 45 67")).toBe("phone");
    expect(contactKind("771234567")).toBeNull();
    expect(contactKind("bonjour")).toBeNull();
  });
});
