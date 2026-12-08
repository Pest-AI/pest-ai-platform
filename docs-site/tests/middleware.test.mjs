// Test du contrôle d'accès de la documentation : node --test tests/
import assert from "node:assert/strict";
import { test } from "node:test";

import middleware, { checkAccess } from "../middleware.js";

const env = { DOCS_USER: "pestai", DOCS_PASSWORD: "mot-de-passe-equipe-2026" };
const ask = (auth) =>
  new Request("https://docs.pestai.africa/reference", auth ? { headers: { authorization: auth } } : {});
const basic = (user, pwd) => "Basic " + btoa(`${user}:${pwd}`);

test("sans identifiants : 401 et demande de mot de passe", () => {
  const res = checkAccess(ask(), env);
  assert.equal(res.status, 401);
  assert.match(res.headers.get("www-authenticate"), /^Basic /);
});

test("mauvais mot de passe ou mauvais identifiant : 401", () => {
  assert.equal(checkAccess(ask(basic("pestai", "faux")), env).status, 401);
  assert.equal(checkAccess(ask(basic("autre", env.DOCS_PASSWORD)), env).status, 401);
  assert.equal(checkAccess(ask("Bearer abc"), env).status, 401);
  assert.equal(checkAccess(ask("Basic !!!"), env).status, 401);
});

test("bons identifiants : la page est servie", () => {
  const res = checkAccess(ask(basic("pestai", env.DOCS_PASSWORD)), env);
  assert.equal(res.headers.get("x-middleware-next"), "1");
});

test("mot de passe absent ou trop court : site fermé", () => {
  assert.equal(checkAccess(ask(basic("pestai", "")), {}).status, 503);
  assert.equal(checkAccess(ask(basic("pestai", "court")), { DOCS_PASSWORD: "court" }).status, 503);
});

test("un mot de passe contenant « : » fonctionne", () => {
  const e = { DOCS_PASSWORD: "abc:def:ghi-jkl-mno" };
  assert.equal(checkAccess(ask(basic("pestai", e.DOCS_PASSWORD)), e).headers.get("x-middleware-next"), "1");
});

test("appel par Vercel (request, contexte) : le mot de passe vient de process.env", () => {
  const before = process.env.DOCS_PASSWORD;
  process.env.DOCS_PASSWORD = env.DOCS_PASSWORD;
  try {
    const contexte = { waitUntil() {} };
    const res = middleware(ask(basic("pestai", env.DOCS_PASSWORD)), contexte);
    assert.equal(res.headers.get("x-middleware-next"), "1");
  } finally {
    if (before === undefined) delete process.env.DOCS_PASSWORD;
    else process.env.DOCS_PASSWORD = before;
  }
});
