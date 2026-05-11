import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { exec } from "child_process";
import { promisify } from "util";
import { writeFile, unlink, readFile } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import multer from "multer";
import { db, camerasTable, detectionsTable, alertsTable } from "@workspace/db";
import { openai } from "@workspace/integrations-openai-ai-server";

const execAsync = promisify(exec);
const router: IRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

async function captureFrame(rtspUrl: string): Promise<Buffer> {
  const tmpFile = join(tmpdir(), `frame_${Date.now()}.jpg`);
  try {
    // Grab a single frame from the RTSP stream, 10s timeout
    await execAsync(
      `ffmpeg -y -rtsp_transport tcp -i "${rtspUrl}" -vframes 1 -q:v 2 -timeout 10000000 "${tmpFile}"`,
      { timeout: 15000 }
    );
    const buf = await readFile(tmpFile);
    return buf;
  } finally {
    await unlink(tmpFile).catch(() => {});
  }
}

router.post("/cameras/:id/scan", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid camera id" });
    return;
  }

  const [camera] = await db
    .select()
    .from(camerasTable)
    .where(eq(camerasTable.id, id));

  if (!camera) {
    res.status(404).json({ error: "Camera not found" });
    return;
  }

  if (!camera.rtspUrl) {
    res.status(422).json({ error: "Camera has no RTSP URL configured" });
    return;
  }

  let frameBuffer: Buffer;
  try {
    frameBuffer = await captureFrame(camera.rtspUrl);
  } catch (err) {
    req.log.error({ err }, "Failed to capture frame from camera");
    res.status(502).json({
      error:
        "Could not connect to camera. Check that the RTSP URL is correct and the camera is online.",
    });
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
    sceneDescription: string;
  };

  try {
    parsed = JSON.parse(rawContent);
  } catch {
    req.log.error({ rawContent }, "Failed to parse AI response");
    res.status(502).json({ error: "AI returned an unexpected response" });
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

  const createdDetections = [];
  const createdAlerts = [];

  for (const det of parsed.detections ?? []) {
    const behaviorType = validBehaviors.includes(det.behaviorType)
      ? det.behaviorType
      : "off-task";
    const confidence = Math.min(1, Math.max(0, det.confidence ?? 0.5));

    const [detection] = await db
      .insert(detectionsTable)
      .values({
        cameraId: camera.id,
        behaviorType,
        confidence: String(confidence),
        description: det.description ?? "",
        rowNumber: det.rowNumber ?? null,
        studentCount: det.studentCount ?? 1,
      })
      .returning();

    createdDetections.push(detection);

    if (confidence > 0.6) {
      const severity =
        confidence > 0.85 ? "high" : confidence > 0.7 ? "medium" : "low";
      const row = det.rowNumber ? ` in Row ${det.rowNumber}` : "";
      const [alert] = await db
        .insert(alertsTable)
        .values({
          message: `${behaviorType}${row} detected at ${camera.name}: ${det.description}`,
          severity,
          cameraId: camera.id,
          detectionId: detection.id,
          isDismissed: false,
        })
        .returning();
      createdAlerts.push(alert);
    }
  }

  res.json({
    sceneDescription: parsed.sceneDescription ?? "",
    detections: createdDetections,
    alerts: createdAlerts,
  });
});

// Shared AI analysis logic — accepts a raw image buffer
async function analyzeImageBuffer(
  frameBuffer: Buffer,
  mimeType: string,
  camera: { id: number; name: string },
  req: { log: { error: (...args: unknown[]) => void } },
  res: { status: (n: number) => { json: (b: unknown) => void }; json: (b: unknown) => void }
) {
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
            text: `You are an AI classroom monitoring assistant. Analyze this classroom image and detect student behavior issues.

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
              url: `data:${mimeType};base64,${base64Image}`,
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
    sceneDescription: string;
  };

  try {
    parsed = JSON.parse(rawContent);
  } catch {
    req.log.error({ rawContent }, "Failed to parse AI response");
    res.status(502).json({ error: "AI returned an unexpected response" });
    return;
  }

  const validBehaviors = ["phone-use", "sleeping", "chit-chatting", "off-task", "cheating", "standing"];
  const createdDetections = [];
  const createdAlerts = [];

  for (const det of parsed.detections ?? []) {
    const behaviorType = validBehaviors.includes(det.behaviorType) ? det.behaviorType : "off-task";
    const confidence = Math.min(1, Math.max(0, det.confidence ?? 0.5));

    const [detection] = await db
      .insert(detectionsTable)
      .values({
        cameraId: camera.id,
        behaviorType,
        confidence: String(confidence),
        description: det.description ?? "",
        rowNumber: det.rowNumber ?? null,
        studentCount: det.studentCount ?? 1,
      })
      .returning();

    createdDetections.push(detection);

    if (confidence > 0.6) {
      const severity = confidence > 0.85 ? "high" : confidence > 0.7 ? "medium" : "low";
      const row = det.rowNumber ? ` in Row ${det.rowNumber}` : "";
      const [alert] = await db
        .insert(alertsTable)
        .values({
          message: `${behaviorType}${row} detected at ${camera.name}: ${det.description}`,
          severity,
          cameraId: camera.id,
          detectionId: detection.id,
          isDismissed: false,
        })
        .returning();
      createdAlerts.push(alert);
    }
  }

  res.json({
    sceneDescription: parsed.sceneDescription ?? "",
    detections: createdDetections,
    alerts: createdAlerts,
  });
}

// Upload a photo (e.g. EzyKam+ screenshot) for AI analysis
router.post("/cameras/:id/scan-upload", upload.single("image"), async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid camera id" }); return; }

  const [camera] = await db.select().from(camerasTable).where(eq(camerasTable.id, id));
  if (!camera) { res.status(404).json({ error: "Camera not found" }); return; }

  const file = req.file;
  if (!file) { res.status(400).json({ error: "No image uploaded" }); return; }

  const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
  if (!allowedTypes.includes(file.mimetype)) {
    res.status(400).json({ error: "Please upload a JPEG, PNG, or WebP image" });
    return;
  }

  await analyzeImageBuffer(file.buffer, file.mimetype, camera, req as Parameters<typeof analyzeImageBuffer>[3], res as Parameters<typeof analyzeImageBuffer>[4]);
});

export default router;
