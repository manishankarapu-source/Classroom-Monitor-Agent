import { useState } from "react";
import { 
  useListAlerts, 
  useDismissAlert,
  getListAlertsQueryKey,
  getGetDashboardSummaryQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { 
  Card, 
  CardContent, 
  CardHeader, 
  CardTitle,
  CardDescription
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertTriangle, CheckCircle2, Clock, Trash2, ShieldCheck, Eye } from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { useToast } from "@/hooks/use-toast";

export default function Alerts() {
  const [activeTab, setActiveTab] = useState("active");
  const isDismissed = activeTab === "resolved";
  
  const { data: alerts, isLoading } = useListAlerts({ dismissed: isDismissed });
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const dismissAlert = useDismissAlert({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListAlertsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
        toast({ title: "Alert marked as resolved" });
      }
    }
  });

  const handleDismiss = (id: number) => {
    dismissAlert.mutate({ id });
  };

  const highSeverityCount = alerts?.filter(a => a.severity === 'high' && !a.isDismissed).length || 0;

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">System Alerts</h1>
          <p className="text-muted-foreground mt-1">Critical notifications requiring teacher intervention.</p>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <div className="flex items-center justify-between border-b pb-2">
          <TabsList className="bg-transparent p-0">
            <TabsTrigger 
              value="active" 
              className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-4 py-2"
            >
              Active Needs Review
              {highSeverityCount > 0 && activeTab !== "active" && (
                <span className="ml-2 h-2 w-2 rounded-full bg-destructive inline-block animate-pulse"></span>
              )}
            </TabsTrigger>
            <TabsTrigger 
              value="resolved"
              className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-4 py-2"
            >
              Resolved History
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="active" className="m-0 focus-visible:outline-none">
          {isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map(i => (
                <Card key={i} className="animate-pulse">
                  <CardContent className="p-6">
                    <div className="h-6 w-1/3 bg-muted rounded mb-2"></div>
                    <div className="h-4 w-1/2 bg-muted rounded"></div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : alerts?.length === 0 ? (
            <Card className="border-dashed bg-muted/10">
              <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                <div className="h-16 w-16 bg-green-500/10 rounded-full flex items-center justify-center mb-4">
                  <ShieldCheck className="h-8 w-8 text-green-500" />
                </div>
                <h3 className="text-xl font-semibold mb-2">All Clear</h3>
                <p className="text-muted-foreground max-w-md">There are no active alerts requiring your attention at this moment.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {alerts?.map(alert => (
                <Card 
                  key={alert.id} 
                  className={`overflow-hidden transition-all border-l-4 ${
                    alert.severity === 'high' ? 'border-l-destructive shadow-sm' :
                    alert.severity === 'medium' ? 'border-l-orange-500' :
                    'border-l-blue-500'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row">
                    <div className="p-6 flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <Badge variant="outline" className={`
                          ${alert.severity === 'high' ? 'border-destructive text-destructive bg-destructive/5' : ''}
                          ${alert.severity === 'medium' ? 'border-orange-500 text-orange-500 bg-orange-500/5' : ''}
                          ${alert.severity === 'low' ? 'border-blue-500 text-blue-500 bg-blue-500/5' : ''}
                        `}>
                          <AlertTriangle className="h-3 w-3 mr-1" />
                          {alert.severity.toUpperCase()}
                        </Badge>
                        <span className="text-sm text-muted-foreground flex items-center gap-1.5">
                           <Clock className="h-3.5 w-3.5" />
                           {formatDistanceToNow(new Date(alert.createdAt), { addSuffix: true })}
                        </span>
                      </div>
                      <h3 className="text-lg font-semibold">{alert.message}</h3>
                      <p className="text-muted-foreground flex items-center gap-1.5 mt-2">
                        <Eye className="h-4 w-4" /> Source: {alert.cameraName}
                      </p>
                    </div>
                    <div className="bg-muted/30 p-4 sm:p-6 sm:border-l flex flex-row sm:flex-col items-center sm:justify-center gap-3">
                       <Button 
                         onClick={() => handleDismiss(alert.id)}
                         disabled={dismissAlert.isPending}
                         className="w-full sm:w-auto"
                       >
                         <CheckCircle2 className="h-4 w-4 mr-2" />
                         Mark Resolved
                       </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="resolved" className="m-0 focus-visible:outline-none">
          {isLoading ? (
            <div className="space-y-4">
              {[1, 2].map(i => <div key={i} className="h-24 bg-muted rounded-xl animate-pulse"></div>)}
            </div>
          ) : alerts?.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              No resolved alerts found.
            </div>
          ) : (
             <div className="space-y-3 opacity-70">
              {alerts?.map(alert => (
                <div key={alert.id} className="flex items-center justify-between p-4 rounded-lg border bg-card/50">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
                      <span className="line-through">{alert.severity} alert</span>
                      <span>•</span>
                      <span>{format(new Date(alert.createdAt), "MMM d, yyyy HH:mm")}</span>
                    </div>
                    <p className="font-medium">{alert.message}</p>
                  </div>
                  <Badge variant="secondary" className="bg-muted text-muted-foreground border-none">
                    <CheckCircle2 className="h-3 w-3 mr-1" /> Resolved
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
