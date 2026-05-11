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
  Upload,
  Camera,
  X,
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

/* ─── Remote Access Dialog ───────────────────────────────────────── */
function RemoteAccessDialog({ camera }: { camera: Camera }) {
  const [tab, setTab] = useState<"portfwd" | "ezykam">("portfwd");
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Try to extract local IP from existing rtspUrl
  const localIp = (() => {
    if (!camera.rtspUrl) return "192.168.1.100";
    const m = camera.rtspUrl.match(/@([^:@/]+):/);
    return m ? m[1] : "192.168.1.100";
  })();

  const examplePublicUrl = camera.rtspUrl
    ? camera.rtspUrl.replace(localIp, "YOUR_PUBLIC_IP")
    : `rtsp://admin:PASSWORD@YOUR_PUBLIC_IP:554/live/ch0`;

  const copyUrl = () => {
    navigator.clipboard.writeText(examplePublicUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5 w-full">
          <Wifi className="h-3.5 w-3.5" />
          Remote Access
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Wifi className="h-5 w-5" /> Remote Camera Access
          </DialogTitle>
          <DialogDescription>
            Access your camera from anywhere — not just your home Wi-Fi.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 text-sm">
          {/* How it works banner */}
          <div className="rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 p-3 text-amber-800 dark:text-amber-300">
            <p className="font-semibold mb-1">Why can't the dashboard see my camera?</p>
            <p className="text-xs leading-relaxed">
              Your camera is hidden inside your home network. The internet can't reach it directly — just like nobody outside can ring your doorbell from the internet. You need to open a specific "door" (port) in your router to let the dashboard through.
            </p>
          </div>

          {/* Tabs */}
          <div className="flex rounded-lg border overflow-hidden text-xs font-medium">
            <button
              onClick={() => setTab("portfwd")}
              className={`flex-1 py-2 transition-colors ${tab === "portfwd" ? "bg-primary text-primary-foreground" : "bg-muted/50 text-muted-foreground"}`}
            >
              Port Forwarding (Recommended)
            </button>
            <button
              onClick={() => setTab("ezykam")}
              className={`flex-1 py-2 transition-colors ${tab === "ezykam" ? "bg-primary text-primary-foreground" : "bg-muted/50 text-muted-foreground"}`}
            >
              Via EzyKam+ Tips
            </button>
          </div>

          {tab === "portfwd" && (
            <div className="space-y-4">
              <div className="space-y-3">
                {[
                  {
                    n: 1,
                    title: "Find your home's public IP",
                    body: (
                      <>
                        <p className="text-xs text-muted-foreground">Open this on any device at home:</p>
                        <a
                          href="https://whatismyip.com"
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs bg-zinc-900 text-green-400 font-mono rounded px-3 py-1.5 mt-1"
                        >
                          whatismyip.com ↗
                        </a>
                        <p className="text-xs text-muted-foreground mt-1">Write down the IP — it looks like <code className="bg-muted px-1 rounded">203.0.113.42</code></p>
                      </>
                    ),
                  },
                  {
                    n: 2,
                    title: "Log into your router",
                    body: (
                      <p className="text-xs text-muted-foreground">
                        Open a browser at home and go to{" "}
                        <code className="bg-muted px-1 rounded">192.168.1.1</code> or{" "}
                        <code className="bg-muted px-1 rounded">192.168.0.1</code>. Log in (usually admin / admin or the password on the router sticker).
                      </p>
                    ),
                  },
                  {
                    n: 3,
                    title: 'Find "Port Forwarding"',
                    body: (
                      <p className="text-xs text-muted-foreground">
                        Look for a section called <strong>Port Forwarding</strong>, <strong>Virtual Server</strong>, or <strong>NAT</strong>. This is usually under Advanced Settings or Firewall.
                      </p>
                    ),
                  },
                  {
                    n: 4,
                    title: "Add a new rule",
                    body: (
                      <div className="text-xs text-muted-foreground space-y-1">
                        <p>Create a rule with these values:</p>
                        <div className="bg-muted rounded p-2 font-mono space-y-0.5 text-[11px]">
                          <p><span className="text-foreground font-medium">External Port:</span> 554</p>
                          <p><span className="text-foreground font-medium">Internal IP:</span> {localIp}</p>
                          <p><span className="text-foreground font-medium">Internal Port:</span> 554</p>
                          <p><span className="text-foreground font-medium">Protocol:</span> TCP</p>
                        </div>
                      </div>
                    ),
                  },
                  {
                    n: 5,
                    title: "Update your camera URL in the app",
                    body: (
                      <div className="space-y-2">
                        <p className="text-xs text-muted-foreground">
                          Edit this camera and replace the local IP with your public IP. Your new RTSP URL will be:
                        </p>
                        <div className="flex gap-2 items-start">
                          <code className="flex-1 bg-zinc-900 text-green-400 font-mono text-[10px] rounded px-2 py-1.5 break-all">
                            {examplePublicUrl}
                          </code>
                          <Button size="icon" variant="outline" className="shrink-0 h-7 w-7" onClick={copyUrl}>
                            {copiedUrl ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
                          </Button>
                        </div>
                        <p className="text-xs text-muted-foreground">Replace <code className="bg-muted px-1 rounded">YOUR_PUBLIC_IP</code> with the IP you found in Step 1.</p>
                      </div>
                    ),
                  },
                ].map(({ n, title, body }) => (
                  <div key={n} className="flex gap-3">
                    <div className="shrink-0 h-6 w-6 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center mt-0.5">
                      {n}
                    </div>
                    <div className="space-y-1 flex-1">
                      <p className="font-medium">{title}</p>
                      {body}
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-lg border border-green-200 bg-green-50 dark:bg-green-950/30 dark:border-green-800 p-3 text-green-800 dark:text-green-300 text-xs">
                <p className="font-semibold mb-1">Once port forwarding is set up</p>
                <p>Close this dialog, tap the pencil icon on your camera, and update the RTSP URL to use your public IP. Then tap <strong>View Live</strong> — it will work from anywhere.</p>
              </div>
            </div>
          )}

          {tab === "ezykam" && (
            <div className="space-y-4">
              <div className="rounded-lg border border-blue-200 bg-blue-50 dark:bg-blue-950/30 dark:border-blue-800 p-3 text-blue-800 dark:text-blue-300 text-xs space-y-2">
                <p className="font-semibold">EzyKam+ uses CP Plus's private cloud</p>
                <p>Unfortunately CP Plus does not provide a public API to access your camera stream through their app. EzyKam+ uses a proprietary P2P protocol that only works inside their own app.</p>
                <p>This means we can't tap into the EzyKam+ connection directly.</p>
              </div>

              <div className="space-y-2">
                <p className="font-medium">What you can do instead:</p>
                <div className="space-y-2 text-xs text-muted-foreground">
                  <div className="flex gap-2 p-2 rounded border">
                    <span className="text-lg leading-none">📡</span>
                    <div>
                      <p className="font-medium text-foreground">Port forwarding (best option)</p>
                      <p>Switch to the other tab for step-by-step instructions. Works permanently — no app needed.</p>
                    </div>
                  </div>
                  <div className="flex gap-2 p-2 rounded border">
                    <span className="text-lg leading-none">📱</span>
                    <div>
                      <p className="font-medium text-foreground">Leave a phone at home</p>
                      <p>Leave an old Android phone at home connected to your Wi-Fi. Install Termux, run the relay agent script (from the camera card), and the dashboard will receive live frames from anywhere.</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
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

/* ─── Upload Photo Dialog ─────────────────────────────────────────── */
type ScanResult = {
  sceneDescription: string;
  detections: { behaviorType: string; description: string; confidence: number }[];
  alerts: { id: number; message: string; severity: string }[];
};

function UploadPhotoDialog({
  camera,
  onResult,
}: {
  camera: Camera;
  onResult: (r: ScanResult) => void;
}) {
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleFile = (f: File) => {
    setFile(f);
    setError(null);
    const url = URL.createObjectURL(f);
    setPreview((prev) => { if (prev) URL.revokeObjectURL(prev); return url; });
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  };

  const reset = () => {
    setFile(null);
    setError(null);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const submit = async () => {
    if (!file) return;
    setScanning(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("image", file);
      const res = await fetch(`/api/cameras/${camera.id}/scan-upload`, {
        method: "POST",
        body: form,
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error ?? "Something went wrong. Try again.");
        return;
      }
      const result: ScanResult = await res.json();
      onResult(result);
      queryClient.invalidateQueries();
      setOpen(false);
      reset();

      if (result.detections.length === 0) {
        toast({ title: "All clear!", description: result.sceneDescription });
      } else {
        toast({
          title: `${result.detections.length} issue${result.detections.length > 1 ? "s" : ""} found`,
          description: result.sceneDescription,
          variant: "destructive",
        });
        if (Notification.permission === "granted") {
          new Notification("🚨 Classroom Alert", {
            body: result.detections.map((d) => d.description).join(" | "),
            icon: "/favicon.ico",
          });
        }
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setScanning(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) reset(); }}>
      <DialogTrigger asChild>
        <Button className="gap-2 w-full" size="sm">
          <Camera className="h-4 w-4" />
          Upload from EzyKam+
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Camera className="h-5 w-5" /> Scan from Screenshot
          </DialogTitle>
          <DialogDescription asChild>
            <div className="text-sm space-y-1 pt-1">
              <p className="font-medium text-foreground">How to use:</p>
              <ol className="list-decimal pl-4 space-y-0.5 text-muted-foreground text-xs">
                <li>Open <strong>EzyKam+</strong> on your phone</li>
                <li>View your classroom camera</li>
                <li>Take a <strong>screenshot</strong> (power + volume down)</li>
                <li>Come back here and upload that screenshot</li>
              </ol>
            </div>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {!preview ? (
            <div
              className="border-2 border-dashed rounded-xl flex flex-col items-center justify-center gap-3 py-8 cursor-pointer hover:bg-muted/50 transition-colors"
              onClick={() => inputRef.current?.click()}
              onDrop={handleDrop}
              onDragOver={(e) => e.preventDefault()}
            >
              <div className="bg-primary/10 rounded-full p-3">
                <Upload className="h-6 w-6 text-primary" />
              </div>
              <div className="text-center">
                <p className="text-sm font-medium">Tap to choose photo</p>
                <p className="text-xs text-muted-foreground mt-0.5">or drag and drop here</p>
              </div>
              <input
                ref={inputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
              />
            </div>
          ) : (
            <div className="space-y-2">
              <div className="relative rounded-lg overflow-hidden bg-zinc-900 aspect-video">
                <img src={preview} alt="Preview" className="w-full h-full object-contain" />
                <button
                  onClick={reset}
                  className="absolute top-2 right-2 bg-black/60 rounded-full p-1"
                >
                  <X className="h-4 w-4 text-white" />
                </button>
                {scanning && (
                  <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center gap-2 text-white">
                    <ScanLine className="h-8 w-8 animate-pulse text-primary" />
                    <span className="text-sm font-medium">AI is analyzing…</span>
                  </div>
                )}
              </div>
              <p className="text-xs text-muted-foreground truncate">{file?.name}</p>
            </div>
          )}

          {error && (
            <p className="text-xs text-destructive bg-destructive/10 rounded px-3 py-2">{error}</p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => { setOpen(false); reset(); }}>Cancel</Button>
          <Button onClick={submit} disabled={!file || scanning} className="gap-2">
            <ScanLine className="h-4 w-4" />
            {scanning ? "Scanning…" : "Scan with AI"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ─── Camera Card ─────────────────────────────────────────────────── */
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

        {/* Primary action — always visible for active cameras */}
        {camera.isActive && (
          <UploadPhotoDialog camera={camera} onResult={setLastScan} />
        )}

        {/* Secondary actions — only when RTSP is configured */}
        {camera.rtspUrl && camera.isActive && (
          <div className="grid grid-cols-2 gap-2">
            <LiveSnapshotDialog camera={camera} agentConnected={agentStatus.connected} />
            <RemoteAccessDialog camera={camera} />
          </div>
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
            Take a screenshot from EzyKam+ and upload it — AI will check your students instantly.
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
