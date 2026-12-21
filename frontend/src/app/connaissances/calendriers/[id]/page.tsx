import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CalendarFormPage } from "../form-page";

export const metadata: Metadata = { title: "Modifier le calendrier" };

const UUID = /^[0-9a-f-]{36}$/;

export default async function EditCalendarPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  return <CalendarFormPage id={id} />;
}
