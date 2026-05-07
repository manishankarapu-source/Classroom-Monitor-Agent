import { Router, type IRouter } from "express";
import { eq, desc, gte, sql } from "drizzle-orm";
import { db, camerasTable, detectionsTable, alertsTable } from "@workspace/db";

const router: IRouter = Router();

router.get("/dashboard/summary", async (_req, res): Promise<void> => {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const [totalCamerasResult] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(camerasTable);

  const [activeCamerasResult] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(camerasTable)
    .where(eq(camerasTable.isActive, true));

  const [todayDetectionsResult] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(detectionsTable)
    .where(gte(detectionsTable.createdAt, todayStart));

  const [activeAlertsResult] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(alertsTable)
    .where(eq(alertsTable.isDismissed, false));

  const recentDetections = await db
    .select({
      id: detectionsTable.id,
      cameraId: detectionsTable.cameraId,
      cameraName: camerasTable.name,
      behaviorType: detectionsTable.behaviorType,
      confidence: detectionsTable.confidence,
      description: detectionsTable.description,
      rowNumber: detectionsTable.rowNumber,
      studentCount: detectionsTable.studentCount,
      createdAt: detectionsTable.createdAt,
    })
    .from(detectionsTable)
    .leftJoin(camerasTable, eq(detectionsTable.cameraId, camerasTable.id))
    .orderBy(desc(detectionsTable.createdAt))
    .limit(5);

  const recentAlerts = await db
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
    .where(eq(alertsTable.isDismissed, false))
    .orderBy(desc(alertsTable.createdAt))
    .limit(5);

  res.json({
    totalCameras: totalCamerasResult?.count ?? 0,
    activeCameras: activeCamerasResult?.count ?? 0,
    totalDetectionsToday: todayDetectionsResult?.count ?? 0,
    activeAlerts: activeAlertsResult?.count ?? 0,
    recentDetections,
    recentAlerts,
  });
});

export default router;
