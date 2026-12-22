import type { Metadata } from "next";

import { ThresholdFormPage } from "../form-page";

export const metadata: Metadata = { title: "Nouveau seuil de sol" };

export default function NewThresholdPage() {
  return <ThresholdFormPage />;
}
