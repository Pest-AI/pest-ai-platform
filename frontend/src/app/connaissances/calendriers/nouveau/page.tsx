import type { Metadata } from "next";

import { CalendarFormPage } from "../form-page";

export const metadata: Metadata = { title: "Nouveau calendrier cultural" };

export default function NewCalendarPage() {
  return <CalendarFormPage />;
}
