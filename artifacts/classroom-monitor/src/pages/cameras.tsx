import { useState } from "react";
import { 
  useListCameras, 
  useCreateCamera, 
  useUpdateCamera, 
  useDeleteCamera,
  getListCamerasQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { 
  Card, 
  CardContent, 
  CardHeader, 
  CardTitle,
  CardFooter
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
import { Video, Plus, Settings2, Trash2, VideoOff, MapPin } from "lucide-react";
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

export default function Cameras() {
  const { data: cameras, isLoading } = useListCameras();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const createCamera = useCreateCamera({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListCamerasQueryKey() });
        setIsCreateOpen(false);
        toast({ title: "Camera added successfully" });
        form.reset();
      },
      onError: () => {
        toast({ title: "Failed to add camera", variant: "destructive" });
      }
    }
  });

  const updateCamera = useUpdateCamera({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListCamerasQueryKey() });
        toast({ title: "Camera updated successfully" });
      },
      onError: () => {
        toast({ title: "Failed to update camera", variant: "destructive" });
      }
    }
  });

  const deleteCamera = useDeleteCamera({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListCamerasQueryKey() });
        toast({ title: "Camera deleted successfully" });
      }
    }
  });

  const form = useForm<CameraFormValues>({
    resolver: zodResolver(cameraSchema),
    defaultValues: {
      name: "",
      location: "",
      rtspUrl: "",
      isActive: true,
    },
  });

  const onSubmit = (data: CameraFormValues) => {
    createCamera.mutate({ data });
  };

  const toggleStatus = (id: number, currentStatus: boolean) => {
    updateCamera.mutate({ id, data: { isActive: !currentStatus } });
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Cameras</h1>
          <p className="text-muted-foreground mt-1">Manage physical camera feeds and locations.</p>
        </div>
        
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="h-4 w-4" /> Add Camera
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New Camera</DialogTitle>
              <DialogDescription>Configure a new classroom monitoring camera feed.</DialogDescription>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Camera Name</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. Front Right Cam" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="location"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Location</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. Room 101" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="rtspUrl"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>RTSP Stream URL (Optional)</FormLabel>
                      <FormControl>
                        <Input placeholder="rtsp://..." {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="isActive"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                      <div className="space-y-0.5">
                        <FormLabel className="text-base">Active Status</FormLabel>
                        <p className="text-sm text-muted-foreground">
                          Enable monitoring for this feed immediately.
                        </p>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <DialogFooter>
                  <Button type="submit" disabled={createCamera.isPending}>
                    {createCamera.isPending ? "Adding..." : "Add Camera"}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map(i => (
            <Card key={i} className="animate-pulse h-[250px]">
              <CardHeader className="pb-2">
                <div className="h-5 w-1/2 bg-muted rounded"></div>
              </CardHeader>
              <CardContent>
                 <div className="aspect-video bg-muted rounded-md mb-4"></div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : cameras?.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 border border-dashed rounded-xl bg-muted/20 text-center">
          <div className="bg-primary/10 p-4 rounded-full mb-4">
            <VideoOff className="h-8 w-8 text-primary" />
          </div>
          <h3 className="text-lg font-semibold mb-1">No cameras configured</h3>
          <p className="text-muted-foreground max-w-sm mb-6">You haven't added any classroom cameras yet. Add your first camera to begin monitoring.</p>
          <Button onClick={() => setIsCreateOpen(true)} variant="outline">Add First Camera</Button>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {cameras?.map((camera) => (
            <Card key={camera.id} className={`overflow-hidden transition-all duration-300 ${!camera.isActive ? 'opacity-70' : 'hover-elevate shadow-md'}`}>
              <div className="relative aspect-video bg-black/90 flex items-center justify-center overflow-hidden border-b">
                 {camera.isActive ? (
                   <div className="absolute inset-0 flex flex-col items-center justify-center text-white/50">
                     <Video className="h-8 w-8 mb-2 opacity-50 animate-pulse" />
                     <span className="text-xs tracking-wider uppercase">Live Feed Attached</span>
                   </div>
                 ) : (
                   <div className="absolute inset-0 flex flex-col items-center justify-center text-white/50 bg-black/60 backdrop-blur-sm">
                     <VideoOff className="h-8 w-8 mb-2" />
                     <span className="text-xs uppercase tracking-wider">Offline</span>
                   </div>
                 )}
                 <div className="absolute top-2 left-2 flex gap-2">
                   <Badge variant={camera.isActive ? "default" : "secondary"} className="bg-black/50 backdrop-blur border-none text-white">
                     {camera.isActive ? (
                       <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-green-500 animate-pulse"></span> Active</span>
                     ) : "Inactive"}
                   </Badge>
                 </div>
              </div>
              <CardHeader className="p-4 pb-2">
                <CardTitle className="text-lg flex justify-between items-start">
                  <span className="truncate pr-2">{camera.name}</span>
                </CardTitle>
                <div className="text-sm text-muted-foreground flex items-center gap-1.5 mt-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {camera.location}
                </div>
              </CardHeader>
              <CardContent className="p-4 pt-0">
                {camera.rtspUrl ? (
                   <div className="text-xs font-mono text-muted-foreground truncate bg-muted/50 p-2 rounded mt-2">
                     {camera.rtspUrl}
                   </div>
                ) : (
                  <div className="text-xs text-muted-foreground italic mt-2 py-2">
                    No RTSP URL configured
                  </div>
                )}
              </CardContent>
              <CardFooter className="p-4 pt-0 flex justify-between items-center gap-2">
                 <div className="flex items-center space-x-2">
                  <Switch 
                    checked={camera.isActive} 
                    onCheckedChange={() => toggleStatus(camera.id, camera.isActive)}
                    disabled={updateCamera.isPending}
                  />
                  <Label className="text-xs cursor-pointer">{camera.isActive ? 'Active' : 'Offline'}</Label>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => {
                     if(confirm("Are you sure you want to delete this camera?")) {
                       deleteCamera.mutate({ id: camera.id });
                     }
                  }}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
