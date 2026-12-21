import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { YieldFormPage } from "../form-page";

export const metadata: Metadata = { title: "Modifier le rendement" };

const UUID = /^[0-9a-f-]{36}$/;

export default async function EditYieldPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  return <YieldFormPage id={id} />;
}
