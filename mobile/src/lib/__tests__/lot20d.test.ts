import { type DiagLite, type HelpLite, buildThreads, loadSeen, markThreadSeen, unreadCount } from "../producer-messages";

jest.mock("../storage", () => {
  const mem = new Map<string, string>();
  return {
    store: {
      get: async (k: string) => mem.get(k) ?? null,
      set: async (k: string, v: string) => void mem.set(k, v),
      remove: async (k: string) => void mem.delete(k),
    },
  };
});

const help = (over: Partial<HelpLite>): HelpLite => ({
  id: "h1",
  topic: "water",
  message: "",
  status: "open",
  reply: "",
  has_audio: false,
  has_reply_audio: false,
  handled_by: "",
  handled_at: null,
  created_at: "2026-12-01T08:00:00Z",
  ...over,
});
const diag = (over: Partial<DiagLite>): DiagLite => ({
  id: "d1",
  status: "to_review",
  crop: "Oignon",
  parcel: { local_name: "Casier 31" },
  created_at: "2026-12-02T08:00:00Z",
  ...over,
});
const name = (c: string) => ({ water: "Eau, irrigation", plant: "Plante malade, insectes" })[c] ?? c;

describe("messages du producteur", () => {
  it("met la nouvelle la plus récente en haut, demandes et diagnostics ensemble", () => {
    const out = buildThreads(
      [help({ id: "a", created_at: "2026-12-01T08:00:00Z" }), help({ id: "b", status: "handled", handled_by: "Awa Ndiaye", reply: "Je passe demain", handled_at: "2026-12-03T09:00:00Z" })],
      [diag({})],
      name,
      {},
    );
    expect(out.map((t) => t.key)).toEqual(["help:b", "diag:d1", "help:a"]);
    expect(out[0]).toMatchObject({ title: "Eau, irrigation", preview: "Awa Ndiaye : Je passe demain", unread: true, href: "/message/b" });
    expect(out[1]).toMatchObject({ title: "Photo de la plante · Oignon · Casier 31", preview: "L'agronome regarde votre photo", unread: false, href: "/diagnostic/d1" });
    expect(out[2]).toMatchObject({ preview: "En attente de réponse", unread: false });
  });

  it("une réponse lue n'a plus de point, une nouvelle réponse en remet un", () => {
    const h = help({ status: "handled", has_reply_audio: true, handled_at: "2026-12-03T09:00:00Z" });
    const d = diag({ status: "validated", issue: { name_fr: "Thrips" }, reviewed_at: "2026-12-04T10:00:00Z" });
    const seen = { "help:h1": "2026-12-03T09:00:00Z", "diag:d1": "2026-12-01T00:00:00Z" };
    const out = buildThreads([h], [d], name, seen);
    expect(out.find((t) => t.kind === "help")).toMatchObject({ preview: "Votre agent vous a laissé un message vocal", unread: false });
    expect(out.find((t) => t.kind === "diagnostic")).toMatchObject({ preview: "Réponse de l'agronome : Thrips", unread: true });
    expect(unreadCount(out)).toBe(1);
  });

  it("montre ce que le producteur a envoyé tant qu'il n'y a pas de réponse", () => {
    expect(buildThreads([help({ message: "Pompe en panne" })], [], name, {})[0]?.preview).toBe("Vous : Pompe en panne");
    expect(buildThreads([help({ has_audio: true })], [], name, {})[0]?.preview).toBe("Vous : message vocal");
    expect(buildThreads([], [diag({ provisional: { issue: "Mildiou" } })], name, {})[0]?.preview).toBe("Premiers gestes : Mildiou");
  });
});

describe("réponses lues", () => {
  it("garde la dernière réponse lue de chaque conversation", async () => {
    await markThreadSeen("help:h1", "2026-12-03T09:00:00Z");
    await markThreadSeen("diag:d1", "2026-12-04T10:00:00Z");
    expect(await loadSeen()).toEqual({ "help:h1": "2026-12-03T09:00:00Z", "diag:d1": "2026-12-04T10:00:00Z" });
  });
});
