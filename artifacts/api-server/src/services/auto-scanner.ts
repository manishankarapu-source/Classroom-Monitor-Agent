import { exec } from "child_process";
import { promisify } from "util";
import { readFile, unlink } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import { eq } from "drizzle-orm";
import {
  db,
  camerasTable,
  detectionsTable,
  alertsTable,
  settingsTable,
} from "@workspace/db";
import { openai } from "@workspace/integrations-openai-ai-server";
import { logger } from "../lib/logger";

const execAsync = promisify(exec);

export type ScannerState = {
  enabled: boolean;
  intervalMinutes: number;
  running: boolean;
  lastScanAt: Date | null;
  nextScanAt: Date | null;
  lastError: string | null;
};

const state: ScannerState = {
  enabled: false,
  intervalMinutes: 5,
  running: false,
  lastScanAt: null,
  nextScanAt: null,
  lastError: null,
};

let timer: NodeJS.Timeout | null = null;

async function captureFrame(rtspUrl: string): Promise<Buffer> {
  const tmpFile = join(tmpdir(), `autoscan_${Date.now()}.jpg`);
  try {
    await execAsync(
      `ffmpeg -y -rtsp_transport tcp -i "${rtspUrl}" -vframes 1 -q:v 2 -timeout 10000000 "${tmpFile}"`,
      { timeout: 15000 }
    );
    return await readFile(tmpFile);
  } finally {
    await unlink(tmpFile).catch(() => {});
  }
}

async function scanCamera(cameraId: number, cameraName: string, rtspUrl: string) {
  let frameBuffer: Buffer;
  try {
    frameBuffer = await captureFrame(rtspUrl);
  } catch (err) {
    logger.warn({ cameraId, err }, "Auto-scan: failed to capture frame");
    return;
  }

  const base64Image = frameBuffer.toString("base64");

  const aiResponse = await openai.chat.completions.create({
    model: "gpt-5-mini",
    max_completion_tokens: 1024,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `You are an AI classroom monitoring assistant. Analyze this classroom camera frame and detect student behavior issues.

Look specifically for:
- phone-use: students using mobile phones
- sleeping: students with head down or sleeping
- chit-chatting: students talking to each other during class
- off-task: students looking away, distracted, not paying attention
- cheating: suspicious behavior suggesting exam cheating
- standing: students standing up without permission

Respond ONLY with valid JSON in this exact format (no markdown, no explanation):
{
  "detections": [
    {
      "behaviorType": "phone-use" | "sleeping" | "chit-chatting" | "off-task" | "cheating" | "standing",
      "confidence": 0.0-1.0,
      "description": "Brief description of what you see",
      "rowNumber": 1-10 or null,
      "studentCount": number of students involved
    }
  ],
  "sceneDescription": "One sentence describing the overall classroom scene"
}

If the classroom looks fine with no issues, return an empty detections array.
If the image is unclear or not a classroom, return an empty detections array.`,
          },
          {
            type: "image_url",
            image_url: {
              url: `data:image/jpeg;base64,${base64Image}`,
              detail: "high",
            },
          },
        ],
      },
    ],
  });

  const rawContent = aiResponse.choices[0]?.message?.content ?? "{}";
  let parsed: {
    detections: {
      behaviorType: string;
      confidence: number;
      description: string;
      rowNumber: number | null;
      studentCount: number;
    }[];
  };

  try {
    parsed = JSON.parse(rawContent);
  } catch {
    logger.warn({ rawContent }, "Auto-scan: failed to parse AI response");
    return;
  }

  const validBehaviors = [
    "phone-use",
    "sleeping",
    "chit-chatting",
    "off-task",
    "cheating",
    "standing",
  ];

  for (const det of parsed.detections ?? []) {
    const behaviorType = validBehaviors.includes(det.behaviorType)
      ? det.behaviorType
      : "off-task";
    const confidence = Math.min(1, Math.max(0, det.confidence ?? 0.5));

    const [detection] = await db
      .insert(detectionsTable)
      .values({
        cameraId,
        behaviorType,
        confidence: String(confidence),
        description: det.description ?? "",
        rowNumber: det.rowNumber ?? null,
        studentCount: det.studentCount ?? 1,
      })
      .returning();

    if (confidence > 0.6) {
      const severity =
        confidence > 0.85 ? "high" : confidence > 0.7 ? "medium" : "low";
      const row = det.rowNumber ? ` in Row ${det.rowNumber}` : "";
      await db.insert(alertsTable).values({
        message: `[Auto] ${behaviorType}${row} detected at ${cameraName}: ${det.description}`,
        severity,
        cameraId,
        detectionId: detection.id,
        isDismissed: false,
      });
    }
  }

  if ((parsed.detections ?? []).length > 0) {
    logger.info(
      { cameraId, count: parsed.detections.length },
      "Auto-scan: detections found"
    );
  }
}

async function runScanCycle() {
  if (state.running) return;
  state.running = true;
  state.lastError = null;

  try {
    const cameras = await db
      .select()
      .from(camerasTable)
      .where(eq(camerasTable.isActive, true));

    const withUrl = cameras.filter((c) => c.rtspUrl);
    logger.info({ count: withUrl.length }, "Auto-scan cycle started");

    for (const cam of withUrl) {
      try {
        await scanCamera(cam.id, cam.name, cam.rtspUrl!);
      } catch (err) {
        logger.error({ cameraId: cam.id, err }, "Auto-scan: error scanning camera");
      }
    }

    state.lastScanAt = new Date();
  } catch (err) {
    state.lastError = err instanceof Error ? err.message : "Unknown error";
    logger.error({ err }, "Auto-scan cycle failed");
  } finally {
    state.running = false;
    if (state.enabled) {
      state.nextScanAt = new Date(
        Date.now() + state.intervalMinutes * 60 * 1000
      );
    }
  }
}

function scheduleNext() {
  if (timer) clearTimeout(timer);
  if (!state.enabled) return;
  const ms = state.intervalMinutes * 60 * 1000;
  state.nextScanAt = new Date(Date.now() + ms);
  timer = setTimeout(async () => {
    await runScanCycle();
    scheduleNext();
  }, ms);
}

export async function loadSettings() {
  try {
    const rows = await db.select().from(settingsTable);
    const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    state.enabled = map["autoScanEnabled"] === "true";
    state.intervalMinutes = parseInt(map["autoScanIntervalMinutes"] ?? "5", 10);
    if (state.enabled) {
      scheduleNext();
      logger.info(
        { intervalMinutes: state.intervalMinutes },
        "Auto-scan enabled at startup"
      );
    }
  } catch (err) {
    logger.warn({ err }, "Could not load scanner settings");
  }
}

export async function updateSettings(enabled: boolean, intervalMinutes: number) {
  state.enabled = enabled;
  state.intervalMinutes = intervalMinutes;

  if (timer) {
    clearTimeout(timer);
    timer = null;
  }

  await db
    .insert(settingsTable)
    .values({ key: "autoScanEnabled", value: String(enabled) })
    .onConflictDoUpdate({
      target: settingsTable.key,
      set: { value: String(enabled), updatedAt: new Date() },
    });

  await db
    .insert(settingsTable)
    .values({
      key: "autoScanIntervalMinutes",
      value: String(intervalMinutes),
    })
    .onConflictDoUpdate({
      target: settingsTable.key,
      set: { value: String(intervalMinutes), updatedAt: new Date() },
    });

  if (enabled) {
    scheduleNext();
    logger.info({ intervalMinutes }, "Auto-scan enabled");
  } else {
    state.nextScanAt = null;
    logger.info("Auto-scan disabled");
  }
}

export function getState(): ScannerState {
  return { ...state };
}

export async function triggerNow() {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  await runScanCycle();
  if (state.enabled) scheduleNext();
}
