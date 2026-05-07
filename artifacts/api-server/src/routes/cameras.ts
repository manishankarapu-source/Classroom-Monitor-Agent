import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { exec } from "child_process";
import { promisify } from "util";
import { readFile, unlink } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import { db, camerasTable } from "@workspace/db";
import {
  CreateCameraBody,
  UpdateCameraBody,
  UpdateCameraParams,
  DeleteCameraParams,
} from "@workspace/api-zod";

const execAsync = promisify(exec);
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

router.get("/cameras/:id/snapshot", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [camera] = await db.select().from(camerasTable).where(eq(camerasTable.id, id));
  if (!camera) { res.status(404).json({ error: "Camera not found" }); return; }
  if (!camera.rtspUrl) { res.status(422).json({ error: "No RTSP URL configured" }); return; }

  const tmpFile = join(tmpdir(), `snap_${id}_${Date.now()}.jpg`);
  try {
    await execAsync(
      `ffmpeg -y -rtsp_transport tcp -i "${camera.rtspUrl}" -vframes 1 -q:v 3 -timeout 10000000 "${tmpFile}"`,
      { timeout: 15000 }
    );
    const buf = await readFile(tmpFile);
    res.setHeader("Content-Type", "image/jpeg");
    res.setHeader("Cache-Control", "no-store");
    res.send(buf);
  } catch (err) {
    req.log.warn({ err }, "Snapshot failed");
    res.status(502).json({ error: "Could not connect to camera. Check RTSP URL and that the camera is online." });
  } finally {
    await unlink(tmpFile).catch(() => {});
  }
});

export default router;
