import type { Metadata } from "next";

import { DoseFormPage } from "../form-page";

export const metadata: Metadata = { title: "Nouvelle dose" };

export default function NewDosePage() {
  return <DoseFormPage />;
}
