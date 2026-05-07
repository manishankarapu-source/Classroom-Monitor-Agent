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
import { Video, Plus, Pencil, Trash2, VideoOff, MapPin, Info, Link } from "lucide-react";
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
  FormDescription,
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

function RtspHelpBox() {
  return (
    <div className="rounded-lg border border-blue-200 bg-blue-50 dark:bg-blue-950/30 dark:border-blue-800 p-4 space-y-2">
      <div className="flex items-center gap-2 text-blue-700 dark:text-blue-400 font-medium text-sm">
        <Info className="h-4 w-4 shrink-0" />
        How to find your RTSP URL from EzyKam+
      </div>
      <ol className="text-sm text-blue-700 dark:text-blue-400 space-y-1 pl-6 list-decimal">
        <li>Open the <strong>EzyKam+</strong> app on your phone</li>
        <li>Tap your camera device to open it</li>
        <li>Go to <strong>Settings</strong> → <strong>Device Info</strong> or <strong>Network</strong></li>
        <li>Copy the <strong>RTSP Address</strong> shown there</li>
      </ol>
      <div className="mt-2 bg-blue-100 dark:bg-blue-900/40 rounded px-3 py-2 font-mono text-xs text-blue-800 dark:text-blue-300 break-all">
        rtsp://admin:YOUR_PASSWORD@192.168.1.100:554/live/ch0
      </div>
      <p className="text-xs text-blue-600 dark:text-blue-500">
        Replace <code>YOUR_PASSWORD</code> and <code>192.168.1.100</code> with your camera's actual password and IP address.
      </p>
    </div>
  );
}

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
        form.reset();
      },
      onError: () => {
        toast({ title: "Failed to add camera", variant: "destructive" });
      }
    }
  });

  const form = useForm<CameraFormValues>({
    resolver: zodResolver(cameraSchema),
    defaultValues: { name: "", location: "", rtspUrl: "", isActive: true },
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2"><Plus className="h-4 w-4" /> Add Camera</Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add New Camera</DialogTitle>
          <DialogDescription>Connect a classroom camera using its RTSP stream URL.</DialogDescription>
        </DialogHeader>
        <RtspHelpBox />
        <Form {...form}>
          <form onSubmit={form.handleSubmit((d) => createCamera.mutate({ data: d }))} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Camera Name</FormLabel>
                  <FormControl><Input placeholder="e.g. Front Classroom Camera" {...field} /></FormControl>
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
                  <FormControl><Input placeholder="e.g. Room 101 - Front Wall" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="rtspUrl"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2">
                    <Link className="h-3.5 w-3.5" /> RTSP Stream URL
                  </FormLabel>
                  <FormControl>
                    <Input placeholder="rtsp://admin:password@192.168.1.100:554/live/ch0" {...field} className="font-mono text-sm" />
                  </FormControl>
                  <FormDescription>Paste the RTSP address from EzyKam+ here.</FormDescription>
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
                    <FormLabel className="text-base">Enable Monitoring</FormLabel>
                    <p className="text-sm text-muted-foreground">Start monitoring this camera immediately.</p>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button variant="outline" type="button" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={createCamera.isPending}>
                {createCamera.isPending ? "Adding..." : "Add Camera"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

function EditCameraDialog({ camera }: { camera: Camera }) {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const updateCamera = useUpdateCamera({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListCamerasQueryKey() });
        setOpen(false);
        toast({ title: "Camera updated successfully" });
      },
      onError: () => {
        toast({ title: "Failed to update camera", variant: "destructive" });
      }
    }
  });

  const form = useForm<CameraFormValues>({
    resolver: zodResolver(cameraSchema),
    defaultValues: {
      name: camera.name,
      location: camera.location,
      rtspUrl: camera.rtspUrl ?? "",
      isActive: camera.isActive,
    },
  });

  const onOpen = (val: boolean) => {
    if (val) {
      form.reset({
        name: camera.name,
        location: camera.location,
        rtspUrl: camera.rtspUrl ?? "",
        isActive: camera.isActive,
      });
    }
    setOpen(val);
  };

  return (
    <Dialog open={open} onOpenChange={onOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8" title="Edit camera">
          <Pencil className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Camera — {camera.name}</DialogTitle>
          <DialogDescription>Update the RTSP URL or other settings for this camera.</DialogDescription>
        </DialogHeader>
        <RtspHelpBox />
        <Form {...form}>
          <form onSubmit={form.handleSubmit((d) => updateCamera.mutate({ id: camera.id, data: d }))} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Camera Name</FormLabel>
                  <FormControl><Input {...field} /></FormControl>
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
                  <FormControl><Input {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="rtspUrl"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2">
                    <Link className="h-3.5 w-3.5" /> RTSP Stream URL
                  </FormLabel>
                  <FormControl>
                    <Input placeholder="rtsp://admin:password@192.168.1.100:554/live/ch0" {...field} className="font-mono text-sm" />
                  </FormControl>
                  <FormDescription>Paste the RTSP address from EzyKam+.</FormDescription>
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
                    <FormLabel className="text-base">Enable Monitoring</FormLabel>
                    <p className="text-sm text-muted-foreground">Toggle this camera on or off.</p>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button variant="outline" type="button" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={updateCamera.isPending}>
                {updateCamera.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

export default function Cameras() {
  const { data: cameras, isLoading } = useListCameras();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const updateCamera = useUpdateCamera({
    mutation: {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getListCamerasQueryKey() }),
      onError: () => toast({ title: "Failed to update camera", variant: "destructive" })
    }
  });

  const deleteCamera = useDeleteCamera({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListCamerasQueryKey() });
        toast({ title: "Camera removed" });
      }
    }
  });

  const toggleStatus = (id: number, currentStatus: boolean) => {
    updateCamera.mutate({ id, data: { isActive: !currentStatus } });
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Cameras</h1>
          <p className="text-muted-foreground mt-1">Manage your classroom camera feeds and RTSP connections.</p>
        </div>
        <AddCameraDialog />
      </div>

      {isLoading ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map(i => (
            <Card key={i} className="animate-pulse h-[280px]">
              <CardHeader className="pb-2"><div className="h-5 w-1/2 bg-muted rounded" /></CardHeader>
              <CardContent><div className="aspect-video bg-muted rounded-md mb-4" /></CardContent>
            </Card>
          ))}
        </div>
      ) : cameras?.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 border border-dashed rounded-xl bg-muted/20 text-center">
          <div className="bg-primary/10 p-4 rounded-full mb-4">
            <VideoOff className="h-8 w-8 text-primary" />
          </div>
          <h3 className="text-lg font-semibold mb-1">No cameras configured</h3>
          <p className="text-muted-foreground max-w-sm mb-6">Add your first camera to begin monitoring your classroom.</p>
          <AddCameraDialog />
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {cameras?.map((camera) => (
            <Card key={camera.id} className={`overflow-hidden transition-all duration-300 ${!camera.isActive ? 'opacity-70' : 'hover-elevate shadow-md'}`}>
              <div className="relative aspect-video bg-black/90 flex items-center justify-center overflow-hidden border-b">
                {camera.isActive ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-white/50">
                    <Video className="h-8 w-8 mb-2 opacity-50 animate-pulse" />
                    <span className="text-xs tracking-wider uppercase">
                      {camera.rtspUrl ? "Stream Configured" : "No Stream URL"}
                    </span>
                  </div>
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-white/50 bg-black/60 backdrop-blur-sm">
                    <VideoOff className="h-8 w-8 mb-2" />
                    <span className="text-xs uppercase tracking-wider">Offline</span>
                  </div>
                )}
                <div className="absolute top-2 left-2">
                  <Badge variant={camera.isActive ? "default" : "secondary"} className="bg-black/50 backdrop-blur border-none text-white">
                    {camera.isActive ? (
                      <span className="flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-green-500 animate-pulse" /> Active
                      </span>
                    ) : "Inactive"}
                  </Badge>
                </div>
                {!camera.rtspUrl && camera.isActive && (
                  <div className="absolute bottom-2 right-2">
                    <Badge variant="outline" className="bg-yellow-500/20 border-yellow-400 text-yellow-200 text-[10px]">
                      No RTSP URL
                    </Badge>
                  </div>
                )}
              </div>
              <CardHeader className="p-4 pb-2">
                <CardTitle className="text-lg">{camera.name}</CardTitle>
                <div className="text-sm text-muted-foreground flex items-center gap-1.5 mt-1">
                  <MapPin className="h-3.5 w-3.5" /> {camera.location}
                </div>
              </CardHeader>
              <CardContent className="p-4 pt-0">
                {camera.rtspUrl ? (
                  <div className="text-xs font-mono text-muted-foreground truncate bg-muted/50 p-2 rounded mt-2">
                    {camera.rtspUrl}
                  </div>
                ) : (
                  <div className="text-xs text-yellow-600 dark:text-yellow-400 mt-2 py-2 flex items-center gap-1.5">
                    <Info className="h-3.5 w-3.5 shrink-0" />
                    Click the edit button to add your RTSP URL from EzyKam+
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
                  <Label className="text-xs cursor-pointer">{camera.isActive ? "Active" : "Offline"}</Label>
                </div>
                <div className="flex gap-1">
                  <EditCameraDialog camera={camera} />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    title="Delete camera"
                    onClick={() => {
                      if (confirm("Remove this camera?")) {
                        deleteCamera.mutate({ id: camera.id });
                      }
                    }}
                  >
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
