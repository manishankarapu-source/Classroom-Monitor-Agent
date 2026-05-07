import { Router, type IRouter } from "express";
import { eq, desc, sql, gte, and } from "drizzle-orm";
import { db, detectionsTable, camerasTable, alertsTable } from "@workspace/db";
import { CreateDetectionBody, ListDetectionsQueryParams } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/detections/summary", async (_req, res): Promise<void> => {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const weekStart = new Date(todayStart);
  weekStart.setDate(weekStart.getDate() - 7);

  const [totalResult] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(detectionsTable);

  const [todayResult] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(detectionsTable)
    .where(gte(detectionsTable.createdAt, todayStart));

  const [weekResult] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(detectionsTable)
    .where(gte(detectionsTable.createdAt, weekStart));

  const byBehavior = await db
    .select({
      behaviorType: detectionsTable.behaviorType,
      count: sql<number>`count(*)::int`,
    })
    .from(detectionsTable)
    .groupBy(detectionsTable.behaviorType)
    .orderBy(desc(sql`count(*)`));

  res.json({
    total: totalResult?.count ?? 0,
    today: todayResult?.count ?? 0,
    thisWeek: weekResult?.count ?? 0,
    byBehavior,
  });
});

router.get("/detections", async (req, res): Promise<void> => {
  const parsed = ListDetectionsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { cameraId, limit = 50 } = parsed.data;

  const rows = await db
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
    .where(cameraId != null ? eq(detectionsTable.cameraId, cameraId) : undefined)
    .orderBy(desc(detectionsTable.createdAt))
    .limit(limit);

  res.json(rows);
});

router.post("/detections", async (req, res): Promise<void> => {
  const parsed = CreateDetectionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [detection] = await db.insert(detectionsTable).values(parsed.data).returning();

  // Auto-create alert for high-confidence detections
  if (parsed.data.confidence > 0.7) {
    const severity =
      parsed.data.confidence > 0.9 ? "high" : parsed.data.confidence > 0.8 ? "medium" : "low";
    let cameraName: string | null = null;
    if (parsed.data.cameraId) {
      const [cam] = await db
        .select({ name: camerasTable.name })
        .from(camerasTable)
        .where(eq(camerasTable.id, parsed.data.cameraId));
      cameraName = cam?.name ?? null;
    }
    const location = cameraName ? ` (${cameraName})` : "";
    const row = parsed.data.rowNumber ? ` in Row ${parsed.data.rowNumber}` : "";
    await db.insert(alertsTable).values({
      message: `${parsed.data.behaviorType}${row} detected${location}: ${parsed.data.description}`,
      severity,
      cameraId: parsed.data.cameraId ?? null,
      detectionId: detection.id,
      isDismissed: false,
    });
  }

  const [row] = await db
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
    .where(eq(detectionsTable.id, detection.id));

  res.status(201).json(row);
});

export default router;
