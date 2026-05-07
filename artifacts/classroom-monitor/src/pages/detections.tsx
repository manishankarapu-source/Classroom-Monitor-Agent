import { useState } from "react";
import { 
  useListDetections, 
  useGetDetectionSummary 
} from "@workspace/api-client-react";
import { 
  Card, 
  CardContent, 
  CardHeader, 
  CardTitle 
} from "@/components/ui/card";
import { 
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Activity, Search, Filter, Clock, Eye, Users } from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";

export default function Detections() {
  const { data: detections, isLoading: isLoadingDetections } = useListDetections({ limit: 100 });
  const { data: summary, isLoading: isLoadingSummary } = useGetDetectionSummary();
  const [searchTerm, setSearchTerm] = useState("");

  const filteredDetections = detections?.filter(d => 
    d.behaviorType.toLowerCase().includes(searchTerm.toLowerCase()) ||
    d.cameraName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (d.description && d.description.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Detection Feed</h1>
        <p className="text-muted-foreground mt-1">Live history of behavioral events recorded by the system.</p>
      </div>

      {!isLoadingSummary && summary && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card className="bg-primary text-primary-foreground">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium opacity-90">Total Detections</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{summary.total}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Today</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{summary.today}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">This Week</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{summary.thisWeek}</div>
            </CardContent>
          </Card>
          <Card className="col-span-1 lg:col-span-1">
             <CardHeader className="pb-2 pt-4 px-4">
              <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Top Behaviors</CardTitle>
               <div className="space-y-2">
                 {summary.byBehavior.slice(0, 3).map(b => (
                   <div key={b.behaviorType} className="flex justify-between items-center text-sm">
                     <span className="capitalize truncate pr-2">{b.behaviorType.replace("-", " ")}</span>
                     <span className="font-mono bg-muted px-1.5 rounded text-xs">{b.count}</span>
                   </div>
                 ))}
               </div>
            </CardHeader>
          </Card>
        </div>
      )}

      <Card className="flex flex-col">
        <div className="p-4 border-b flex flex-col sm:flex-row gap-4 justify-between bg-muted/10">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Filter detections..."
              className="pl-9 w-full bg-background"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="flex gap-2">
             <Badge variant="outline" className="cursor-pointer hover:bg-muted">
               <Filter className="h-3 w-3 mr-1" /> Type
             </Badge>
             <Badge variant="outline" className="cursor-pointer hover:bg-muted">
               <Filter className="h-3 w-3 mr-1" /> Camera
             </Badge>
          </div>
        </div>
        <CardContent className="p-0 flex-1 overflow-auto">
          {isLoadingDetections ? (
            <div className="space-y-4 p-8">
              {[1, 2, 3, 4, 5].map(i => (
                <div key={i} className="flex items-center gap-4 animate-pulse">
                  <div className="h-10 w-10 rounded bg-muted"></div>
                  <div className="space-y-2 flex-1">
                    <div className="h-4 w-1/4 bg-muted rounded"></div>
                    <div className="h-3 w-1/2 bg-muted rounded"></div>
                  </div>
                </div>
              ))}
            </div>
          ) : filteredDetections && filteredDetections.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[100px]">Time</TableHead>
                  <TableHead>Behavior</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Details</TableHead>
                  <TableHead className="text-right">Confidence</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredDetections.map((detection) => (
                  <TableRow key={detection.id} className="hover:bg-muted/30 transition-colors cursor-pointer group">
                    <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                       <div className="flex flex-col">
                         <span className="font-medium text-foreground">{format(new Date(detection.createdAt), "HH:mm")}</span>
                         <span>{format(new Date(detection.createdAt), "MMM d")}</span>
                       </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="p-1.5 rounded bg-primary/10 text-primary">
                          <Activity className="h-4 w-4" />
                        </div>
                        <span className="font-medium capitalize">{detection.behaviorType.replace("-", " ")}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                        <Eye className="h-3.5 w-3.5" />
                        {detection.cameraName}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1 max-w-[300px]">
                        {detection.description && (
                          <span className="text-sm truncate text-muted-foreground">{detection.description}</span>
                        )}
                        <div className="flex gap-2">
                          {detection.studentCount && (
                             <Badge variant="secondary" className="text-[10px] h-5 px-1.5 font-normal flex gap-1 items-center">
                               <Users className="h-3 w-3" /> {detection.studentCount}
                             </Badge>
                          )}
                          {detection.rowNumber !== null && (
                             <Badge variant="secondary" className="text-[10px] h-5 px-1.5 font-normal">
                               Row {detection.rowNumber}
                             </Badge>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                       <div className="flex flex-col items-end">
                         <span className="font-mono text-sm">{(detection.confidence * 100).toFixed(1)}%</span>
                         <div className="w-16 h-1.5 bg-muted rounded-full mt-1 overflow-hidden">
                            <div 
                              className={`h-full ${detection.confidence > 0.8 ? 'bg-green-500' : detection.confidence > 0.5 ? 'bg-yellow-500' : 'bg-red-500'}`} 
                              style={{ width: `${detection.confidence * 100}%` }}
                            />
                         </div>
                       </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="flex flex-col items-center justify-center p-12 text-center text-muted-foreground h-64">
              <Search className="h-8 w-8 mb-4 opacity-20" />
              <p>No detections found matching your criteria.</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
