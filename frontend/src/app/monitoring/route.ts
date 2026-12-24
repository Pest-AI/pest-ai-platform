/**
 * POST /monitoring : relais des rapports d'erreur du navigateur vers Sentry (23/12/2026).
 * N'accepte que des envois destinés au projet configuré (NEXT_PUBLIC_SENTRY_DSN) : ce relais
 * ne peut servir à rien d'autre. Sans DSN, il répond 404.
 */
import { NextResponse } from "next/server";

const MAX_BYTES = 200_000;

export async function POST(request: Request) {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (!dsn) return new NextResponse(null, { status: 404 });
  const expected = new URL(dsn);
  const projectId = expected.pathname.replace(/^\//, "");
  const body = await request.text();
  if (body.length > MAX_BYTES) return new NextResponse(null, { status: 413 });
  const header = body.split("\n", 1)[0] ?? "";
  let sent: URL;
  try {
    sent = new URL(JSON.parse(header).dsn as string);
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  if (
    sent.hostname !== expected.hostname ||
    sent.pathname.replace(/^\//, "") !== projectId
  )
    return new NextResponse(null, { status: 400 });
  const upstream = await fetch(
    `https://${expected.hostname}/api/${projectId}/envelope/`,
    {
      method: "POST",
      body,
      headers: { "Content-Type": "application/x-sentry-envelope" },
    },
  );
  return new NextResponse(null, { status: upstream.status });
}
