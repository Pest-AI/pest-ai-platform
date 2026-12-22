import type { Metadata } from "next";

import { ProductFormPage } from "../form-page";

export const metadata: Metadata = { title: "Nouveau produit homologué" };

export default function NewProductPage() {
  return <ProductFormPage />;
}
