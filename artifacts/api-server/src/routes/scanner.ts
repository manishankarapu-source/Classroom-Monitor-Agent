import { Router, type IRouter } from "express";
import { z } from "zod";
import {
  getState,
  updateSettings,
  triggerNow,
} from "../services/auto-scanner";

const router: IRouter = Router();

router.get("/scanner/status", (_req, res): void => {
  res.json(getState());
});

const UpdateBody = z.object({
  enabled: z.boolean(),
  intervalMinutes: z.number().int().min(1).max(60),
});

router.post("/scanner/settings", async (req, res): Promise<void> => {
  const parsed = UpdateBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  await updateSettings(parsed.data.enabled, parsed.data.intervalMinutes);
  res.json(getState());
});

router.post("/scanner/trigger", async (_req, res): Promise<void> => {
  const state = getState();
  if (state.running) {
    res.status(409).json({ error: "Scan already in progress" });
    return;
  }
  triggerNow().catch(() => {});
  res.json({ started: true });
});

export default router;
