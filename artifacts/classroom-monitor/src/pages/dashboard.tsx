import { useState } from "react";
import { Link } from "wouter";
import { useGetDashboardSummary } from "@workspace/api-client-react";
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardHeader, 
  CardTitle 
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  Video, 
  Activity, 
  AlertTriangle, 
  CheckCircle2, 
  Eye, 
  Clock,
  Users
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";

export default function Dashboard() {
  const { data: summary, isLoading, error } = useGetDashboardSummary();

  if (isLoading) {
    return (
      <div className="space-y-6 animate-in fade-in duration-500">
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map(i => (
            <Card key={i} className="animate-pulse">
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <div className="h-4 w-24 bg-muted rounded"></div>
                <div className="h-4 w-4 bg-muted rounded"></div>
              </CardHeader>
              <CardContent>
                <div className="h-8 w-16 bg-muted rounded mb-1"></div>
                <div className="h-3 w-32 bg-muted rounded"></div>
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7">
          <Card className="lg:col-span-4 h-[400px] animate-pulse">
            <CardHeader>
              <div className="h-5 w-32 bg-muted rounded"></div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {[1, 2, 3, 4].map(i => <div key={i} className="h-12 w-full bg-muted rounded"></div>)}
              </div>
            </CardContent>
          </Card>
          <Card className="lg:col-span-3 h-[400px] animate-pulse">
            <CardHeader>
              <div className="h-5 w-32 bg-muted rounded"></div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {[1, 2, 3, 4].map(i => <div key={i} className="h-12 w-full bg-muted rounded"></div>)}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (error || !summary) {
    return (
      <div className="flex flex-col items-center justify-center h-[50vh] text-center animate-in fade-in zoom-in duration-500">
        <AlertTriangle className="h-12 w-12 text-destructive mb-4" />
        <h2 className="text-xl font-semibold mb-2">Failed to load dashboard</h2>
        <p className="text-muted-foreground mb-4">Could not retrieve system summary data.</p>
        <button onClick={() => window.location.reload()} className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors">
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-700">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Overview</h1>
        <p className="text-muted-foreground mt-1">Live monitoring status and recent activity.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <Card className="hover-elevate transition-all border-l-4 border-l-primary">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">Active Cameras</CardTitle>
            <Video className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary.activeCameras} <span className="text-muted-foreground text-sm font-normal">/ {summary.totalCameras}</span></div>
            <p className="text-xs text-muted-foreground mt-1">
              Currently streaming
            </p>
          </CardContent>
        </Card>
        
        <Card className="hover-elevate transition-all border-l-4 border-l-blue-500">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">Detections Today</CardTitle>
            <Activity className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary.totalDetectionsToday}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Logged events
            </p>
          </CardContent>
        </Card>

        <Card className="hover-elevate transition-all border-l-4 border-l-destructive">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">Active Alerts</CardTitle>
            <AlertTriangle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary.activeAlerts}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Require attention
            </p>
          </CardContent>
        </Card>

        <Card className="hover-elevate transition-all border-l-4 border-l-green-500">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">System Status</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-500">Healthy</div>
            <p className="text-xs text-muted-foreground mt-1">
              All services online
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7">
        <Card className="lg:col-span-4 flex flex-col">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Recent Detections</CardTitle>
                <CardDescription>Latest behavior events across all cameras.</CardDescription>
              </div>
              <Link href="/detections" className="text-sm text-primary hover:underline font-medium">
                View all
              </Link>
            </div>
          </CardHeader>
          <CardContent className="flex-1">
            {summary.recentDetections && summary.recentDetections.length > 0 ? (
              <div className="space-y-4">
                {summary.recentDetections.map((detection) => (
                  <div key={detection.id} className="flex items-start gap-4 p-3 rounded-lg border bg-card hover:bg-muted/50 transition-colors">
                    <div className="bg-primary/10 p-2 rounded-md">
                      <Eye className="h-4 w-4 text-primary" />
                    </div>
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium leading-none">
                          {detection.behaviorType.replace("-", " ").replace(/\b\w/g, l => l.toUpperCase())}
                        </p>
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatDistanceToNow(new Date(detection.createdAt), { addSuffix: true })}
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {detection.cameraName} • {(detection.confidence * 100).toFixed(0)}% confidence
                      </p>
                      {detection.studentCount && (
                        <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                           <Users className="h-3 w-3" /> {detection.studentCount} students involved
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
                <Activity className="h-8 w-8 mb-2 opacity-50" />
                <p>No recent detections</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-3 flex flex-col">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Active Alerts</CardTitle>
                <CardDescription>System notifications needing review.</CardDescription>
              </div>
              <Link href="/alerts" className="text-sm text-primary hover:underline font-medium">
                View all
              </Link>
            </div>
          </CardHeader>
          <CardContent className="flex-1">
            {summary.recentAlerts && summary.recentAlerts.length > 0 ? (
              <div className="space-y-4">
                {summary.recentAlerts.map((alert) => (
                  <div key={alert.id} className="flex items-start gap-4 p-3 rounded-lg border bg-card hover:bg-muted/50 transition-colors">
                     <div className={`p-2 rounded-md ${
                        alert.severity === 'high' ? 'bg-destructive/10 text-destructive' :
                        alert.severity === 'medium' ? 'bg-orange-500/10 text-orange-500' :
                        'bg-blue-500/10 text-blue-500'
                     }`}>
                      <AlertTriangle className="h-4 w-4" />
                    </div>
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium leading-none">
                          {alert.message}
                        </p>
                        <Badge variant="outline" className={
                           alert.severity === 'high' ? 'border-destructive text-destructive' :
                           alert.severity === 'medium' ? 'border-orange-500 text-orange-500' :
                           'border-blue-500 text-blue-500'
                        }>
                          {alert.severity}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground flex items-center justify-between">
                        <span>{alert.cameraName}</span>
                        <span className="text-xs">{formatDistanceToNow(new Date(alert.createdAt), { addSuffix: true })}</span>
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-48 text-muted-foreground bg-green-500/5 rounded-lg border border-green-500/20">
                <CheckCircle2 className="h-8 w-8 mb-2 text-green-500" />
                <p className="text-green-700 dark:text-green-400 font-medium">All clear</p>
                <p className="text-sm mt-1 text-green-600/70 dark:text-green-400/70">No active alerts at this time.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
