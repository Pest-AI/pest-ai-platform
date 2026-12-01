/** Notifications de la personne connectée (cloche du Web OS). */
import "server-only";

import { cache } from "react";

import { getApi } from "@/lib/api/client";

export const getUnreadCount = cache(async () => {
  try {
    const api = await getApi();
    const { data } = await api.GET("/api/v1/notifications/count/");
    return data ?? { unread: 0, urgent: 0 };
  } catch {
    return { unread: 0, urgent: 0 };
  }
});
