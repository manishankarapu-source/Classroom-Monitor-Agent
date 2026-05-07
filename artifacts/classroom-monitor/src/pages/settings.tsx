import { useState, useEffect } from "react";
import { useHealthCheck } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Settings2, Server, Bell, ScanLine, Clock, PlayCircle, CheckCircle2, AlertTriangle, Loader2 } from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { useToast } from "@/hooks/use-toast";

type ScannerState = {
  enabled: boolean;
  intervalMinutes: number;
  running: boolean;
  lastScanAt: string | null;
  nextScanAt: string | null;
  lastError: string | null;
};

function useScannerStatus() {
  const [state, setState] = useState<ScannerState | null>(null);
  const [loading, setLoading] = useState(true);

  const fetch_ = () =>
    fetch("/api/scanner/status")
      .then((r) => r.json())
      .then(setState)
      .catch(() => {})
      .finally(() => setLoading(false));

  useEffect(() => {
    fetch_();
    const id = setInterval(fetch_, 10000);
    return () => clearInterval(id);
  }, []);

  return { state, loading, refresh: fetch_ };
}

export default function Settings() {
  const { data: health, isLoading: healthLoading } = useHealthCheck();
  const { state: scanner, loading: scannerLoading, refresh } = useScannerStatus();
  const { toast } = useToast();

  const [enabled, setEnabled] = useState(false);
  const [intervalMinutes, setIntervalMinutes] = useState(5);
  const [saving, setSaving] = useState(false);
  const [triggering, setTriggering] = useState(false);

  // Sync local state from server
  useEffect(() => {
    if (scanner) {
      setEnabled(scanner.enabled);
      setIntervalMinutes(scanner.intervalMinutes);
    }
  }, [scanner]);

  const saveSettings = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/scanner/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled, intervalMinutes }),
      });
      if (!res.ok) throw new Error("Failed to save");
      await refresh();
      toast({
        title: enabled ? `Auto-scan enabled — every ${intervalMinutes} min` : "Auto-scan disabled",
      });
    } catch {
      toast({ title: "Failed to save settings", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const triggerNow = async () => {
    setTriggering(true);
    try {
      const res = await fetch("/api/scanner/trigger", { method: "POST" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        toast({ title: body.error ?? "Could not trigger scan", variant: "destructive" });
        return;
      }
      toast({ title: "Scan started — checking all cameras with AI…" });
      // Poll for completion
      const poll = setInterval(async () => {
        await refresh();
      }, 3000);
      setTimeout(() => {
        clearInterval(poll);
        setTriggering(false);
        refresh();
      }, 60000);
    } catch {
      toast({ title: "Network error", variant: "destructive" });
      setTriggering(false);
    }
  };

  // Stop the triggering spinner when scan finishes
  useEffect(() => {
    if (scanner && !scanner.running && triggering) {
      setTriggering(false);
      refresh();
    }
  }, [scanner?.running]);

  return (
    <div className="space-y-6 max-w-2xl mx-auto animate-in fade-in duration-500">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground text-sm mt-0.5">Configure auto-scanning and system preferences.</p>
      </div>

      {/* Auto-scan card */}
      <Card className="border-primary/20">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <ScanLine className="h-5 w-5 text-primary" />
            Auto-Scan
          </CardTitle>
          <CardDescription>
            The AI automatically checks your cameras on a schedule and creates real alerts when it detects issues.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">

          {/* Status strip */}
          {!scannerLoading && scanner && (
            <div className="rounded-lg bg-muted/40 border p-3 space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Status</span>
                {scanner.running ? (
                  <Badge className="bg-blue-500/90 text-white border-none gap-1">
                    <Loader2 className="h-3 w-3 animate-spin" /> Scanning…
                  </Badge>
                ) : scanner.enabled ? (
                  <Badge className="bg-green-600/80 text-white border-none gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-green-300 animate-pulse" />
                    Active
                  </Badge>
                ) : (
                  <Badge variant="secondary">Off</Badge>
                )}
              </div>

              {scanner.lastScanAt && (
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Last scan</span>
                  <span className="font-medium">
                    {formatDistanceToNow(new Date(scanner.lastScanAt), { addSuffix: true })}
                  </span>
                </div>
              )}

              {scanner.nextScanAt && scanner.enabled && !scanner.running && (
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Next scan</span>
                  <span className="font-medium flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    {format(new Date(scanner.nextScanAt), "HH:mm:ss")}
                  </span>
                </div>
              )}

              {scanner.lastError && (
                <div className="flex items-start gap-2 text-destructive text-xs">
                  <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                  {scanner.lastError}
                </div>
              )}
            </div>
          )}

          {/* Enable toggle */}
          <div className="flex items-center justify-between">
            <div>
              <Label className="text-base font-medium">Enable Auto-Scan</Label>
              <p className="text-xs text-muted-foreground mt-0.5">
                AI will check your cameras automatically, even when you're not in the app.
              </p>
            </div>
            <Switch
              checked={enabled}
              onCheckedChange={setEnabled}
            />
          </div>

          <Separator />

          {/* Interval */}
          <div className="space-y-2">
            <Label>Scan Every</Label>
            <Select
              value={String(intervalMinutes)}
              onValueChange={(v) => setIntervalMinutes(parseInt(v, 10))}
              disabled={!enabled}
            >
              <SelectTrigger className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">1 minute</SelectItem>
                <SelectItem value="2">2 minutes</SelectItem>
                <SelectItem value="5">5 minutes</SelectItem>
                <SelectItem value="10">10 minutes</SelectItem>
                <SelectItem value="15">15 minutes</SelectItem>
                <SelectItem value="30">30 minutes</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Shorter intervals catch issues faster but use more AI credits.
            </p>
          </div>

          <div className="flex gap-3 pt-1">
            <Button onClick={saveSettings} disabled={saving || scannerLoading}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              {saving ? "Saving…" : "Save Settings"}
            </Button>
            <Button
              variant="outline"
              onClick={triggerNow}
              disabled={triggering || scanner?.running}
              className="gap-2"
            >
              {triggering || scanner?.running ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <PlayCircle className="h-4 w-4" />
              )}
              {triggering || scanner?.running ? "Scanning…" : "Scan Now"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* System health */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Server className="h-5 w-5" /> System Status
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {healthLoading ? (
            <div className="h-6 w-24 bg-muted rounded animate-pulse" />
          ) : health ? (
            <>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">API</span>
                <Badge variant="outline" className="border-green-500 text-green-600 bg-green-500/10 text-[10px] uppercase gap-1">
                  <CheckCircle2 className="h-3 w-3" /> {health.status}
                </Badge>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Version</span>
                <span className="font-mono text-xs">{health.version}</span>
              </div>
            </>
          ) : (
            <Badge variant="destructive">Connection Error</Badge>
          )}
        </CardContent>
      </Card>

      {/* Notifications reminder */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Bell className="h-5 w-5" /> Phone Notifications
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            When auto-scan finds an issue, you'll get a notification on your phone — even if the app is in the background.
          </p>
          {"Notification" in window ? (
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Permission</span>
              {Notification.permission === "granted" ? (
                <Badge variant="outline" className="border-green-500 text-green-600 bg-green-500/10 gap-1">
                  <CheckCircle2 className="h-3 w-3" /> Allowed
                </Badge>
              ) : Notification.permission === "denied" ? (
                <Badge variant="destructive">Blocked — enable in browser settings</Badge>
              ) : (
                <Button size="sm" variant="outline" onClick={() => Notification.requestPermission().then(() => window.location.reload())}>
                  Allow Notifications
                </Button>
              )}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Notifications not supported in this browser.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
