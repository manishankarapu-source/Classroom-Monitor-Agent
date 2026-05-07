import { useHealthCheck } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Settings2, Server, Shield, Bell } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export default function Settings() {
  const { data: health, isLoading } = useHealthCheck();

  return (
    <div className="space-y-8 max-w-4xl mx-auto animate-in fade-in duration-500">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">System Settings</h1>
        <p className="text-muted-foreground mt-1">Configure global application behavior and preferences.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-12">
        <div className="md:col-span-4 space-y-2 flex flex-col">
          <Card className="bg-muted/20 border-none shadow-none">
            <CardContent className="p-4 space-y-4">
               <div className="flex items-center gap-3 text-sm font-medium p-2 rounded-md bg-secondary text-secondary-foreground">
                 <Settings2 className="h-4 w-4" /> General Options
               </div>
               <div className="flex items-center gap-3 text-sm font-medium p-2 rounded-md hover:bg-muted/50 cursor-pointer transition-colors text-muted-foreground">
                 <Bell className="h-4 w-4" /> Notification Rules
               </div>
               <div className="flex items-center gap-3 text-sm font-medium p-2 rounded-md hover:bg-muted/50 cursor-pointer transition-colors text-muted-foreground">
                 <Shield className="h-4 w-4" /> Security & Privacy
               </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Server className="h-4 w-4" /> System Health
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-2">
              {isLoading ? (
                <div className="h-6 w-24 bg-muted rounded animate-pulse"></div>
              ) : health ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">API Status</span>
                    <Badge variant="outline" className="border-green-500 text-green-600 bg-green-500/10 uppercase text-[10px]">
                      {health.status}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Version</span>
                    <span className="text-xs font-mono">{health.version}</span>
                  </div>
                </div>
              ) : (
                <Badge variant="destructive">Connection Error</Badge>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="md:col-span-8 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Alert Preferences</CardTitle>
              <CardDescription>Control how and when the system notifies you.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label className="text-base">High Severity Alerts</Label>
                    <p className="text-sm text-muted-foreground">Require explicit dismissal in the dashboard.</p>
                  </div>
                  <Switch defaultChecked />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label className="text-base">Medium Severity Alerts</Label>
                    <p className="text-sm text-muted-foreground">Log to dashboard without active notification.</p>
                  </div>
                  <Switch defaultChecked />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label className="text-base">Low Severity Alerts</Label>
                    <p className="text-sm text-muted-foreground">Auto-resolve after 24 hours.</p>
                  </div>
                  <Switch />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Global Analysis Settings</CardTitle>
              <CardDescription>Tuning parameters for the AI detection model.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label>Minimum Confidence Threshold</Label>
                <div className="flex items-center gap-4">
                  <Select defaultValue="0.75">
                    <SelectTrigger className="w-[180px]">
                      <SelectValue placeholder="Select threshold" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="0.90">High (90%+)</SelectItem>
                      <SelectItem value="0.75">Standard (75%+)</SelectItem>
                      <SelectItem value="0.50">Lenient (50%+)</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-sm text-muted-foreground">
                    Events below this threshold will not generate alerts.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Retention Period</Label>
                <div className="flex items-center gap-4">
                  <Select defaultValue="30">
                    <SelectTrigger className="w-[180px]">
                      <SelectValue placeholder="Select period" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="7">7 Days</SelectItem>
                      <SelectItem value="30">30 Days</SelectItem>
                      <SelectItem value="90">90 Days</SelectItem>
                      <SelectItem value="never">Indefinitely</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
            <div className="p-4 border-t bg-muted/20 flex justify-end">
              <Button>Save Preferences</Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
