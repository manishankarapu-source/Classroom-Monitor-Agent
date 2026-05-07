import { useState, useCallback, useEffect, useRef } from "react";
import {
  useListCameras,
  useCreateCamera,
  useUpdateCamera,
  useDeleteCamera,
  getListCamerasQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Video,
  Plus,
  Pencil,
  Trash2,
  VideoOff,
  MapPin,
  Info,
  Wrench,
  Copy,
  Check,
  ScanLine,
  CheckCircle2,
  AlertTriangle,
  Eye,
  RefreshCw,
  WifiOff,
  MonitorSmartphone,
  Wifi,
  Terminal,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";

const cameraSchema = z.object({
  name: z.string().min(1, "Name is required"),
  location: z.string().min(1, "Location is required"),
  rtspUrl: z.string().optional().or(z.literal("")),
  isActive: z.boolean().default(true),
});

type CameraFormValues = z.infer<typeof cameraSchema>;

type Camera = {
  id: number;
  name: string;
  location: string;
  rtspUrl: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

type AgentStatus = {
  connected: boolean;
  pushedAt: string | null;
  ageSeconds: number | null;
};

/* ─── RTSP Builder ────────────────────────────────────────────────── */
function RtspBuilder({ onUse }: { onUse: (url: string) => void }) {
  const [ip, setIp] = useState("");
  const [port, setPort] = useState("554");
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [channel, setChannel] = useState("ch0");
  const [copied, setCopied] = useState(false);

  const builtUrl = ip.trim()
    ? `rtsp://${username}:${password}@${ip.trim()}:${port}/live/${channel}`
    : "";

  const copy = () => {
    if (!builtUrl) return;
    navigator.clipboard.writeText(builtUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 p-3 text-sm text-amber-800 dark:text-amber-300">
        <p className="font-medium mb-1 flex items-center gap-1.5">
          <Info className="h-4 w-4 shrink-0" />
          How to find your camera's IP address
        </p>
        <ol className="list-decimal pl-5 space-y-1 text-amber-700 dark:text-amber-400">
          <li>Open <strong>EzyKam+</strong> app</li>
          <li>Tap your camera → tap the <strong>3-dot menu</strong> or <strong>Info icon</strong></li>
          <li>Look for <strong>IP Address</strong> or <strong>Device IP</strong></li>
          <li>Also note the <strong>password</strong> you set when adding the camera</li>
        </ol>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2 space-y-1">
          <Label>Camera IP Address <span className="text-destructive">*</span></Label>
          <Input placeholder="e.g. 192.168.1.100" value={ip} onChange={(e) => setIp(e.target.value)} />
          <p className="text-xs text-muted-foreground">Found in EzyKam+ device info</p>
        </div>
        <div className="space-y-1">
          <Label>Username</Label>
          <Input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="admin" />
          <p className="text-xs text-muted-foreground">Usually "admin"</p>
        </div>
        <div className="space-y-1">
          <Label>Password</Label>
          <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your password" />
        </div>
        <div className="space-y-1">
          <Label>Port</Label>
          <Input value={port} onChange={(e) => setPort(e.target.value)} placeholder="554" />
          <p className="text-xs text-muted-foreground">Default is 554</p>
        </div>
        <div className="space-y-1">
          <Label>Channel</Label>
          <Select value={channel} onValueChange={setChannel}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ch0">ch0 (Main camera)</SelectItem>
              <SelectItem value="ch1">ch1</SelectItem>
              <SelectItem value="ch2">ch2</SelectItem>
              <SelectItem value="ch3">ch3</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {builtUrl && (
        <div className="space-y-2">
          <Label>Generated RTSP URL</Label>
          <div className="flex gap-2 items-center">
            <div className="flex-1 font-mono text-xs bg-muted rounded px-3 py-2 break-all">{builtUrl}</div>
            <Button type="button" size="icon" variant="outline" onClick={copy} className="shrink-0">
              {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
            </Button>
          </div>
          <Button type="button" className="w-full" onClick={() => onUse(builtUrl)}>Use This URL</Button>
        </div>
      )}
    </div>
  );
}

/* ─── Camera Form ─────────────────────────────────────────────────── */
function CameraForm({
  defaultValues, onSubmit, isPending, onCancel,
}: {
  defaultValues: CameraFormValues;
  onSubmit: (data: CameraFormValues) => void;
  isPending: boolean;
  onCancel: () => void;
}) {
  const form = useForm<CameraFormValues>({ resolver: zodResolver(cameraSchema), defaultValues });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField control={form.control} name="name" render={({ field }) => (
          <FormItem>
            <FormLabel>Camera Name</FormLabel>
            <FormControl><Input placeholder="e.g. Front Classroom Camera" {...field} /></FormControl>
            <FormMessage />
          </FormItem>
        )} />
        <FormField control={form.control} name="location" render={({ field }) => (
          <FormItem>
            <FormLabel>Location</FormLabel>
            <FormControl><Input placeholder="e.g. Room 101 – Front Wall" {...field} /></FormControl>
            <FormMessage />
          </FormItem>
        )} />

        <div className="space-y-2">
          <Label>RTSP Stream URL</Label>
          <Tabs defaultValue="builder">
            <TabsList className="w-full">
              <TabsTrigger value="builder" className="flex-1 gap-1.5"><Wrench className="h-3.5 w-3.5" /> Build URL</TabsTrigger>
              <TabsTrigger value="manual" className="flex-1">Manual Entry</TabsTrigger>
            </TabsList>
            <TabsContent value="builder" className="pt-3">
              <RtspBuilder onUse={(url) => form.setValue("rtspUrl", url, { shouldValidate: true })} />
              {form.watch("rtspUrl") && (
                <div className="mt-3 p-2 rounded bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 text-xs text-green-700 dark:text-green-400 font-mono break-all">
                  ✓ URL set: {form.watch("rtspUrl")}
                </div>
              )}
            </TabsContent>
            <TabsContent value="manual" className="pt-3">
              <FormField control={form.control} name="rtspUrl" render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Input placeholder="rtsp://admin:password@192.168.1.100:554/live/ch0" className="font-mono text-sm" {...field} />
                  </FormControl>
                  <p className="text-xs text-muted-foreground">Paste a full RTSP URL if you already have it.</p>
                  <FormMessage />
                </FormItem>
              )} />
            </TabsContent>
          </Tabs>
        </div>

        <FormField control={form.control} name="isActive" render={({ field }) => (
          <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
            <div className="space-y-0.5">
              <FormLabel className="text-base">Enable Monitoring</FormLabel>
              <p className="text-sm text-muted-foreground">Start monitoring this camera immediately.</p>
            </div>
            <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
          </FormItem>
        )} />

        <DialogFooter>
          <Button variant="outline" type="button" onClick={onCancel}>Cancel</Button>
          <Button type="submit" disabled={isPending}>{isPending ? "Saving..." : "Save"}</Button>
        </DialogFooter>
      </form>
    </Form>
  );
}

/* ─── Add Camera Dialog ───────────────────────────────────────────── */
function AddCameraDialog() {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createCamera = useCreateCamera({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListCamerasQueryKey() });
        setOpen(false);
        toast({ title: "Camera added successfully" });
      },
      onError: () => toast({ title: "Failed to add camera", variant: "destructive" }),
    },
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2"><Plus className="h-4 w-4" /> Add Camera</Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add New Camera</DialogTitle>
          <DialogDescription>Use the URL builder — just enter your camera's IP and password.</DialogDescription>
        </DialogHeader>
        <CameraForm
          defaultValues={{ name: "", location: "", rtspUrl: "", isActive: true }}
          onSubmit={(data) => createCamera.mutate({ data })}
          isPending={createCamera.isPending}
          onCancel={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

/* ─── Edit Camera Dialog ─────────────────────────────────────────── */
function EditCameraDialog({ camera }: { camera: Camera }) {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const updateCamera = useUpdateCamera({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListCamerasQueryKey() });
        setOpen(false);
        toast({ title: "Camera updated" });
      },
      onError: () => toast({ title: "Failed to update camera", variant: "destructive" }),
    },
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8" title="Edit camera"><Pencil className="h-4 w-4" /></Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit — {camera.name}</DialogTitle>
          <DialogDescription>Update settings or connect this camera using the URL builder.</DialogDescription>
        </DialogHeader>
        <CameraForm
          defaultValues={{ name: camera.name, location: camera.location, rtspUrl: camera.rtspUrl ?? "", isActive: camera.isActive }}
          onSubmit={(data) => updateCamera.mutate({ id: camera.id, data })}
          isPending={updateCamera.isPending}
          onCancel={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

/* ─── Agent Setup Dialog ─────────────────────────────────────────── */
function AgentSetupDialog({ camera }: { camera: Camera }) {
  const [copied, setCopied] = useState(false);
  const serverUrl = window.location.origin;

  const script = `#!/usr/bin/env python3
"""
Classroom Monitor — Local Camera Agent
Runs on your home PC/laptop on the same network as the camera.
Pushes live frames to the dashboard so you can view and scan remotely.

Requirements: pip install requests
Also needs ffmpeg installed: https://ffmpeg.org/download.html
"""
import subprocess, requests, time, sys

CAMERA_ID  = ${camera.id}
RTSP_URL   = "${camera.rtspUrl ?? "rtsp://admin:PASSWORD@192.168.1.100:554/live/ch0"}"
SERVER_URL = "${serverUrl}"
INTERVAL   = 3  # seconds between frames

print(f"Starting agent for camera #{CAMERA_ID}")
print(f"Pushing frames to {SERVER_URL} every {INTERVAL}s")
print("Press Ctrl+C to stop\\n")

errors = 0
while True:
    try:
        result = subprocess.run([
            "ffmpeg", "-y",
            "-rtsp_transport", "tcp",
            "-i", RTSP_URL,
            "-vframes", "1",
            "-q:v", "3",
            "-f", "image2",
            "pipe:1"
        ], capture_output=True, timeout=10)

        if result.returncode == 0 and result.stdout:
            r = requests.post(
                f"{SERVER_URL}/api/cameras/{CAMERA_ID}/frame",
                data=result.stdout,
                headers={"Content-Type": "image/jpeg"},
                timeout=5
            )
            if r.ok:
                print(f"\\r✓ Frame pushed ({len(result.stdout)//1024}KB)", end="", flush=True)
                errors = 0
            else:
                print(f"\\nServer error: {r.status_code}")
        else:
            print(f"\\nCamera error (check RTSP URL)")
            errors += 1
    except KeyboardInterrupt:
        print("\\nAgent stopped.")
        sys.exit(0)
    except Exception as e:
        print(f"\\nError: {e}")
        errors += 1

    if errors > 10:
        print("\\nToo many errors. Check camera and network.")
        sys.exit(1)

    time.sleep(INTERVAL)
`;

  const copy = () => {
    navigator.clipboard.writeText(script);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5 w-full">
          <MonitorSmartphone className="h-3.5 w-3.5" />
          Connect PC
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Terminal className="h-5 w-5" /> Local Camera Agent
          </DialogTitle>
          <DialogDescription>
            Run this on your home PC/laptop to bridge your camera to the dashboard.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 text-sm">
          <div className="rounded-lg border border-blue-200 bg-blue-50 dark:bg-blue-950/30 dark:border-blue-800 p-3 text-blue-800 dark:text-blue-300 space-y-1">
            <p className="font-semibold">Why do I need this?</p>
            <p className="text-xs leading-relaxed">
              Your camera is on your home Wi-Fi, but this dashboard is in the cloud. The agent runs on your home PC, reads the camera locally, and sends live frames to the dashboard — so the AI can see your classroom from anywhere.
            </p>
          </div>

          <div className="space-y-2">
            <p className="font-medium">Step 1 — Install requirements (run once)</p>
            <div className="bg-zinc-900 text-green-400 font-mono text-xs rounded p-3 space-y-1">
              <p>pip install requests</p>
            </div>
            <p className="text-xs text-muted-foreground">Also make sure <strong>ffmpeg</strong> is installed on your PC. Download from <a href="https://ffmpeg.org/download.html" target="_blank" className="underline text-primary">ffmpeg.org</a></p>
          </div>

          <div className="space-y-2">
            <p className="font-medium">Step 2 — Copy & run this script</p>
            <div className="relative">
              <pre className="bg-zinc-900 text-green-300 font-mono text-[10px] rounded p-3 overflow-auto max-h-48 whitespace-pre-wrap break-all">
                {script}
              </pre>
              <Button
                size="sm"
                variant="secondary"
                className="absolute top-2 right-2 gap-1.5 text-xs"
                onClick={copy}
              >
                {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copied ? "Copied!" : "Copy"}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Save as <code className="bg-muted px-1 rounded">agent.py</code> and run with: <code className="bg-muted px-1 rounded">python agent.py</code>
            </p>
          </div>

          <div className="space-y-2">
            <p className="font-medium">Step 3 — Watch the live feed</p>
            <p className="text-xs text-muted-foreground">
              Once the agent is running, come back here and tap <strong>View Live</strong>. The camera feed will appear within a few seconds. You can then also tap <strong>Scan AI</strong> to analyze student behavior.
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ─── Live Snapshot Dialog ───────────────────────────────────────── */
function LiveSnapshotDialog({ camera, agentConnected }: { camera: Camera; agentConnected: boolean }) {
  const [open, setOpen] = useState(false);
  const [snapshotUrl, setSnapshotUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const fetchSnapshot = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // Prefer frame pushed by local agent; fall back to direct RTSP snapshot
      const endpoint = agentConnected
        ? `/api/cameras/${camera.id}/frame?t=${Date.now()}`
        : `/api/cameras/${camera.id}/snapshot?t=${Date.now()}`;

      const res = await fetch(endpoint);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error ?? "Could not load frame");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      setSnapshotUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
    } catch {
      setError("Network error — check camera connection");
    } finally {
      setLoading(false);
    }
  }, [camera.id, agentConnected]);

  useEffect(() => {
    if (!open) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      return;
    }
    fetchSnapshot();
    intervalRef.current = setInterval(fetchSnapshot, 3000);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [open, fetchSnapshot]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5 w-full" disabled={!camera.rtspUrl || !camera.isActive}>
          <Eye className="h-3.5 w-3.5" /> View Live
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg p-0 overflow-hidden">
        <DialogHeader className="px-4 pt-4 pb-2">
          <DialogTitle className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
            {camera.name} — Live View
          </DialogTitle>
          <DialogDescription className="text-xs">
            {agentConnected ? "Via local agent — refreshes every 3s" : "Direct RTSP snapshot — refreshes every 3s"} • {camera.location}
          </DialogDescription>
        </DialogHeader>

        <div className="relative bg-zinc-950 aspect-video flex items-center justify-center">
          {snapshotUrl && !error && (
            <img src={snapshotUrl} alt="Live snapshot" className="w-full h-full object-contain" />
          )}

          {loading && !snapshotUrl && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-white/60 gap-2">
              <RefreshCw className="h-7 w-7 animate-spin" />
              <span className="text-xs">Connecting to camera…</span>
            </div>
          )}

          {error && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center bg-zinc-950">
              <WifiOff className="h-8 w-8 text-red-400" />
              <p className="text-sm text-white/80 font-medium">Camera Unreachable</p>
              <p className="text-xs text-white/50">{error}</p>
              {!agentConnected && (
                <p className="text-xs text-blue-400">
                  💡 Run the local agent on your home PC to fix this — tap <strong>Connect PC</strong> on the camera card.
                </p>
              )}
              <Button size="sm" variant="secondary" onClick={fetchSnapshot} disabled={loading}>
                <RefreshCw className="h-3.5 w-3.5 mr-1.5" /> Retry
              </Button>
            </div>
          )}

          {snapshotUrl && loading && (
            <div className="absolute top-2 right-2">
              <RefreshCw className="h-4 w-4 text-white/50 animate-spin" />
            </div>
          )}

          {snapshotUrl && !error && (
            <div className="absolute top-2 left-2 flex gap-1.5">
              <Badge className="bg-red-600/90 text-white border-none text-[10px] gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-red-300 animate-pulse" /> LIVE
              </Badge>
              {agentConnected && (
                <Badge className="bg-blue-600/90 text-white border-none text-[10px] gap-1">
                  <Wifi className="h-2.5 w-2.5" /> Agent
                </Badge>
              )}
            </div>
          )}
        </div>

        <div className="px-4 py-3 bg-muted/30 flex items-center justify-between">
          <p className="text-xs text-muted-foreground font-mono truncate max-w-[250px]">{camera.rtspUrl}</p>
          <Button size="sm" variant="ghost" onClick={fetchSnapshot} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ─── Camera Card ─────────────────────────────────────────────────── */
type ScanResult = {
  sceneDescription: string;
  detections: { behaviorType: string; description: string; confidence: number }[];
  alerts: { id: number; message: string; severity: string }[];
};

function CameraCard({ camera }: { camera: Camera }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [scanning, setScanning] = useState(false);
  const [lastScan, setLastScan] = useState<ScanResult | null>(null);
  const [agentStatus, setAgentStatus] = useState<AgentStatus>({ connected: false, pushedAt: null, ageSeconds: null });

  // Poll agent status every 10s
  useEffect(() => {
    if (!camera.rtspUrl) return;
    const fetch_ = () =>
      fetch(`/api/cameras/${camera.id}/agent-status`)
        .then((r) => r.json())
        .then(setAgentStatus)
        .catch(() => {});
    fetch_();
    const id = setInterval(fetch_, 10000);
    return () => clearInterval(id);
  }, [camera.id, camera.rtspUrl]);

  const updateCamera = useUpdateCamera({
    mutation: {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getListCamerasQueryKey() }),
      onError: () => toast({ title: "Failed to update camera", variant: "destructive" }),
    },
  });

  const deleteCamera = useDeleteCamera({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListCamerasQueryKey() });
        toast({ title: "Camera removed" });
      },
    },
  });

  const scanCamera = useCallback(async () => {
    setScanning(true);
    setLastScan(null);
    try {
      const resp = await fetch(`/api/cameras/${camera.id}/scan`, { method: "POST" });
      if (!resp.ok) {
        const body = await resp.json().catch(() => ({}));
        toast({ title: "Scan failed", description: body.error ?? "Could not connect to camera.", variant: "destructive" });
        return;
      }
      const result: ScanResult = await resp.json();
      setLastScan(result);
      queryClient.invalidateQueries();

      if (result.detections.length === 0) {
        toast({ title: "Scan complete — All clear", description: result.sceneDescription });
      } else {
        toast({ title: `${result.detections.length} issue${result.detections.length > 1 ? "s" : ""} found`, description: result.sceneDescription, variant: "destructive" });
        if (Notification.permission === "granted") {
          new Notification("🚨 Classroom Alert", {
            body: result.detections.map((d) => d.description).join(" | "),
            icon: "/favicon.ico",
          });
        }
      }
    } catch {
      toast({ title: "Scan failed", description: "Network error", variant: "destructive" });
    } finally {
      setScanning(false);
    }
  }, [camera.id, queryClient, toast]);

  return (
    <Card className={`overflow-hidden transition-all duration-300 ${!camera.isActive ? "opacity-60" : "shadow-sm"}`}>
      {/* Preview */}
      <div className="relative aspect-video bg-zinc-900 flex items-center justify-center border-b">
        {scanning ? (
          <div className="flex flex-col items-center text-white/70 gap-2">
            <ScanLine className="h-8 w-8 animate-pulse text-primary" />
            <span className="text-[11px] uppercase tracking-widest">AI Scanning…</span>
          </div>
        ) : lastScan ? (
          <div className="w-full h-full flex flex-col items-center justify-center px-4 text-center gap-1">
            {lastScan.detections.length === 0 ? (
              <><CheckCircle2 className="h-7 w-7 text-green-400" /><span className="text-[11px] text-white/70">All clear</span></>
            ) : (
              <>
                <AlertTriangle className="h-7 w-7 text-amber-400" />
                <span className="text-[11px] text-white/80 font-medium">{lastScan.detections.length} issue{lastScan.detections.length > 1 ? "s" : ""} detected</span>
                <span className="text-[10px] text-white/50 line-clamp-2">{lastScan.sceneDescription}</span>
              </>
            )}
          </div>
        ) : camera.isActive ? (
          <div className="flex flex-col items-center text-white/40">
            <Video className="h-7 w-7 mb-1.5 animate-pulse" />
            <span className="text-[10px] uppercase tracking-widest">{camera.rtspUrl ? "Ready" : "No Stream URL"}</span>
          </div>
        ) : (
          <div className="flex flex-col items-center text-white/30">
            <VideoOff className="h-7 w-7 mb-1.5" />
            <span className="text-[10px] uppercase tracking-widest">Offline</span>
          </div>
        )}

        {/* Badges */}
        <div className="absolute top-2 left-2 flex gap-1.5">
          <Badge className={`text-[10px] border-none ${camera.isActive ? "bg-green-600/80 text-white" : "bg-zinc-700/80 text-white"}`}>
            {camera.isActive ? <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-green-300 animate-pulse" />Active</span> : "Inactive"}
          </Badge>
          {agentStatus.connected && (
            <Badge className="bg-blue-600/80 text-white border-none text-[10px] gap-1">
              <Wifi className="h-2.5 w-2.5" /> Agent Live
            </Badge>
          )}
        </div>

        {!camera.rtspUrl && (
          <div className="absolute bottom-2 right-2">
            <Badge className="bg-amber-500/90 text-white border-none text-[10px]">Needs URL</Badge>
          </div>
        )}
      </div>

      <CardHeader className="p-3 pb-1">
        <CardTitle className="text-base">{camera.name}</CardTitle>
        <div className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
          <MapPin className="h-3 w-3" /> {camera.location}
        </div>
      </CardHeader>

      <CardContent className="p-3 pt-1 space-y-2">
        {camera.rtspUrl ? (
          <div className="text-[11px] font-mono text-muted-foreground truncate bg-muted/60 px-2 py-1.5 rounded">
            {camera.rtspUrl}
          </div>
        ) : (
          <div className="text-xs text-amber-600 dark:text-amber-400 flex items-start gap-1.5 py-1">
            <Info className="h-3.5 w-3.5 mt-0.5 shrink-0" />
            Tap the pencil icon to connect this camera
          </div>
        )}

        {camera.rtspUrl && camera.isActive && (
          <div className="grid grid-cols-2 gap-2">
            <LiveSnapshotDialog camera={camera} agentConnected={agentStatus.connected} />
            <AgentSetupDialog camera={camera} />
          </div>
        )}

        {camera.rtspUrl && camera.isActive && (
          <Button className="gap-1.5 w-full" size="sm" onClick={scanCamera} disabled={scanning}>
            <ScanLine className="h-3.5 w-3.5" />
            {scanning ? "AI Scanning…" : "Scan for Behavior"}
          </Button>
        )}

        {lastScan && lastScan.detections.length > 0 && (
          <div className="space-y-1.5 pt-1">
            {lastScan.detections.map((d, i) => (
              <div key={i} className="flex items-start gap-2 text-xs bg-destructive/10 border border-destructive/20 rounded px-2 py-1.5">
                <AlertTriangle className="h-3.5 w-3.5 text-destructive mt-0.5 shrink-0" />
                <div>
                  <span className="font-medium capitalize">{d.behaviorType.replace("-", " ")}</span>
                  <span className="text-muted-foreground"> — {d.description}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <CardFooter className="p-3 pt-0 flex justify-between items-center">
        <div className="flex items-center gap-2">
          <Switch
            checked={camera.isActive}
            onCheckedChange={() => updateCamera.mutate({ id: camera.id, data: { isActive: !camera.isActive } })}
            disabled={updateCamera.isPending}
          />
          <Label className="text-xs">{camera.isActive ? "Active" : "Offline"}</Label>
        </div>
        <div className="flex gap-1">
          <EditCameraDialog camera={camera} />
          <Button variant="ghost" size="icon" className="h-8 w-8"
            onClick={() => { if (confirm("Remove this camera?")) deleteCamera.mutate({ id: camera.id }); }}>
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </div>
      </CardFooter>
    </Card>
  );
}

/* ─── Page ────────────────────────────────────────────────────────── */
export default function Cameras() {
  const { data: cameras, isLoading } = useListCameras();

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Cameras</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            Connect your camera via the local agent for live viewing and AI scanning.
          </p>
        </div>
        <AddCameraDialog />
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="animate-pulse h-[260px]">
              <CardHeader className="pb-2"><div className="h-5 w-1/2 bg-muted rounded" /></CardHeader>
              <CardContent><div className="aspect-video bg-muted rounded-md mb-4" /></CardContent>
            </Card>
          ))}
        </div>
      ) : cameras?.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-10 border border-dashed rounded-xl bg-muted/20 text-center">
          <div className="bg-primary/10 p-4 rounded-full mb-3"><VideoOff className="h-8 w-8 text-primary" /></div>
          <h3 className="text-lg font-semibold mb-1">No cameras yet</h3>
          <p className="text-muted-foreground text-sm max-w-xs mb-5">Add your first CP Plus camera using the URL builder.</p>
          <AddCameraDialog />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cameras?.map((camera) => <CameraCard key={camera.id} camera={camera} />)}
        </div>
      )}
    </div>
  );
}
