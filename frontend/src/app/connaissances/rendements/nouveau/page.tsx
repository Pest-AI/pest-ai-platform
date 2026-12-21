import type { Metadata } from "next";

import { YieldFormPage } from "../form-page";

export const metadata: Metadata = { title: "Nouveau rendement de référence" };

export default function NewYieldPage() {
  return <YieldFormPage />;
}
