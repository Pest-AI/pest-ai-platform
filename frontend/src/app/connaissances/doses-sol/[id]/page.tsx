import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { DoseFormPage } from "../form-page";

export const metadata: Metadata = { title: "Modifier la dose" };

const UUID = /^[0-9a-f-]{36}$/;

export default async function EditDosePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  return <DoseFormPage id={id} />;
}
