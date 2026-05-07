import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, alertsTable, camerasTable } from "@workspace/db";
import { DismissAlertParams, ListAlertsQueryParams } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/alerts", async (req, res): Promise<void> => {
  const parsed = ListAlertsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { dismissed = false } = parsed.data;

  const rows = await db
    .select({
      id: alertsTable.id,
      message: alertsTable.message,
      severity: alertsTable.severity,
      cameraId: alertsTable.cameraId,
      cameraName: camerasTable.name,
      detectionId: alertsTable.detectionId,
      isDismissed: alertsTable.isDismissed,
      createdAt: alertsTable.createdAt,
    })
    .from(alertsTable)
    .leftJoin(camerasTable, eq(alertsTable.cameraId, camerasTable.id))
    .where(eq(alertsTable.isDismissed, dismissed))
    .orderBy(desc(alertsTable.createdAt))
    .limit(100);

  res.json(rows);
});

router.patch("/alerts/:id/dismiss", async (req, res): Promise<void> => {
  const params = DismissAlertParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [alert] = await db
    .update(alertsTable)
    .set({ isDismissed: true })
    .where(eq(alertsTable.id, params.data.id))
    .returning();

  if (!alert) {
    res.status(404).json({ error: "Alert not found" });
    return;
  }

  const [row] = await db
    .select({
      id: alertsTable.id,
      message: alertsTable.message,
      severity: alertsTable.severity,
      cameraId: alertsTable.cameraId,
      cameraName: camerasTable.name,
      detectionId: alertsTable.detectionId,
      isDismissed: alertsTable.isDismissed,
      createdAt: alertsTable.createdAt,
    })
    .from(alertsTable)
    .leftJoin(camerasTable, eq(alertsTable.cameraId, camerasTable.id))
    .where(eq(alertsTable.id, alert.id));

  res.json(row);
});

export default router;
