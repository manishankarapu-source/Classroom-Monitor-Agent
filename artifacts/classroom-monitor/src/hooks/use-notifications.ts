import { useEffect, useRef, useCallback } from "react";
import { useListAlerts } from "@workspace/api-client-react";

export function useAlertNotifications() {
  const { data: alerts } = useListAlerts(
    { dismissed: false },
    { refetchInterval: 15000 }
  );
  const seenIds = useRef<Set<number>>(new Set());
  const initialized = useRef(false);

  const requestPermission = useCallback(async () => {
    if (!("Notification" in window)) return "denied";
    if (Notification.permission === "granted") return "granted";
    if (Notification.permission === "denied") return "denied";
    return await Notification.requestPermission();
  }, []);

  // On first load, populate seen IDs so we don't spam old alerts
  useEffect(() => {
    if (!initialized.current && alerts) {
      alerts.forEach((a) => seenIds.current.add(a.id));
      initialized.current = true;
    }
  }, [alerts]);

  // Watch for new alerts and show browser notifications
  useEffect(() => {
    if (!initialized.current || !alerts) return;

    const newAlerts = alerts.filter((a) => !seenIds.current.has(a.id));
    if (newAlerts.length === 0) return;

    newAlerts.forEach((alert) => {
      seenIds.current.add(alert.id);

      if (Notification.permission !== "granted") return;

      const icon = "/favicon.ico";
      const badge = "/favicon.ico";
      const title =
        alert.severity === "high"
          ? "🚨 High Alert — Classroom Monitor"
          : alert.severity === "medium"
            ? "⚠️ Alert — Classroom Monitor"
            : "ℹ️ Notice — Classroom Monitor";

      new Notification(title, {
        body: alert.message ?? "New classroom alert",
        icon,
        badge,
        tag: `alert-${alert.id}`,
      });
    });
  }, [alerts]);

  return { requestPermission, permission: typeof window !== "undefined" ? Notification.permission : "default" };
}
