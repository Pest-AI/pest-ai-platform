import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ThresholdFormPage } from "../form-page";

export const metadata: Metadata = { title: "Modifier le seuil" };

const UUID = /^[0-9a-f-]{36}$/;

export default async function EditThresholdPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  return <ThresholdFormPage id={id} />;
}
