"use server";

import { revalidatePath } from "next/cache";

import { getApi } from "@/lib/api/client";

export async function markAllRead(): Promise<void> {
  const api = await getApi();
  await api.POST("/api/v1/notifications/read-all/");
  revalidatePath("/notifications");
}
