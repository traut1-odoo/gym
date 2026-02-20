"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toggleIntegration } from "@/lib/actions/workspace";
import { toast } from "@/hooks/use-toast";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw } from "lucide-react";

interface Integration {
  id: string;
  name: string;
  description: string;
  logo: string;
  connected: boolean;
  field: "bookingConnected" | "reviewsConnected" | "instagramConnected";
  details: string;
}

interface IntegrationCardProps {
  integration: Integration;
  workspaceId: string;
}

const INTEGRATION_SYNC_MAP: Record<string, string> = {
  booking: "booking-sync",
  reviews: "reviews-sync",
  instagram: "instagram-sync",
};

export function IntegrationCard({ integration, workspaceId }: IntegrationCardProps) {
  const [connected, setConnected] = useState(integration.connected);
  const [syncing, setSyncing] = useState(false);
  const [toggling, setToggling] = useState(false);
  const router = useRouter();

  async function handleToggle(enabled: boolean) {
    setToggling(true);
    try {
      await toggleIntegration(workspaceId, integration.id as "booking" | "reviews" | "instagram", enabled);
      setConnected(enabled);

      if (enabled) {
        // Auto-run sync when connected
        await runSync();
      }

      toast({
        title: enabled ? `${integration.name} connected!` : `${integration.name} disconnected`,
        description: enabled ? "Syncing data now..." : undefined,
      });

      router.refresh();
    } catch (err) {
      toast({
        title: "Error",
        description: "Failed to update integration",
        variant: "destructive",
      });
    } finally {
      setToggling(false);
    }
  }

  async function runSync() {
    const jobName = INTEGRATION_SYNC_MAP[integration.id];
    if (!jobName) return;

    setSyncing(true);
    try {
      const res = await fetch("/api/jobs/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobName, workspaceId }),
      });
      if (res.ok) {
        toast({
          title: "Sync complete!",
          description: `${integration.name} data has been updated.`,
        });
        router.refresh();
      }
    } finally {
      setSyncing(false);
    }
  }

  return (
    <Card className={`transition-all ${connected ? "border-violet-200" : ""}`}>
      <CardContent className="p-6">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="text-3xl">{integration.logo}</div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-gray-900">{integration.name}</span>
                {connected ? (
                  <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 text-xs" variant="outline">
                    Connected
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-xs text-gray-500">
                    Mock
                  </Badge>
                )}
              </div>
              <p className="text-xs text-gray-400 mt-0.5">{integration.details}</p>
            </div>
          </div>
          <Switch
            checked={connected}
            onCheckedChange={handleToggle}
            disabled={toggling}
          />
        </div>

        <p className="text-sm text-gray-600 mb-4">{integration.description}</p>

        {connected && (
          <Button
            variant="outline"
            size="sm"
            onClick={runSync}
            disabled={syncing}
            className="w-full text-xs"
          >
            {syncing ? (
              <>
                <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                Syncing...
              </>
            ) : (
              <>
                <RefreshCw className="mr-1 h-3 w-3" />
                Sync now
              </>
            )}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
