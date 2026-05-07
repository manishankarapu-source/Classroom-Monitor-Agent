import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, camerasTable } from "@workspace/db";
import {
  CreateCameraBody,
  UpdateCameraBody,
  UpdateCameraParams,
  DeleteCameraParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/cameras", async (_req, res): Promise<void> => {
  const cameras = await db.select().from(camerasTable).orderBy(camerasTable.createdAt);
  res.json(cameras);
});

router.post("/cameras", async (req, res): Promise<void> => {
  const parsed = CreateCameraBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [camera] = await db.insert(camerasTable).values(parsed.data).returning();
  res.status(201).json(camera);
});

router.patch("/cameras/:id", async (req, res): Promise<void> => {
  const params = UpdateCameraParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateCameraBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [camera] = await db
    .update(camerasTable)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(camerasTable.id, params.data.id))
    .returning();
  if (!camera) {
    res.status(404).json({ error: "Camera not found" });
    return;
  }
  res.json(camera);
});

router.delete("/cameras/:id", async (req, res): Promise<void> => {
  const params = DeleteCameraParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [camera] = await db
    .delete(camerasTable)
    .where(eq(camerasTable.id, params.data.id))
    .returning();
  if (!camera) {
    res.status(404).json({ error: "Camera not found" });
    return;
  }
  res.sendStatus(204);
});

export default router;
