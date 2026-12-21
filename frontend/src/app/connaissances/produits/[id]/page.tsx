import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ProductFormPage } from "../form-page";

export const metadata: Metadata = { title: "Modifier le produit" };

const UUID = /^[0-9a-f-]{36}$/;

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  return <ProductFormPage id={id} />;
}
