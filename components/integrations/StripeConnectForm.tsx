"use client";

import { useState } from "react";
import { type Workspace } from "@prisma/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { updateStripeSettings } from "@/lib/actions/workspace";
import { toast } from "@/hooks/use-toast";
import { useRouter } from "next/navigation";
import { CreditCard, CheckCircle2, Loader2, ExternalLink } from "lucide-react";

interface StripeConnectFormProps {
  workspace: Workspace;
}

export function StripeConnectForm({ workspace }: StripeConnectFormProps) {
  const [apiKey, setApiKey] = useState("");
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const router = useRouter();

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await updateStripeSettings(workspace.id, apiKey);
      toast({
        title: "Stripe connected!",
        description: "Your Stripe account is now syncing.",
      });
      setApiKey("");
      router.refresh();
    } catch (err) {
      toast({
        title: "Invalid API key",
        description: err instanceof Error ? err.message : "Please check your Stripe secret key.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleSync() {
    setSyncing(true);
    try {
      const res = await fetch("/api/jobs/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobName: "stripe-sync", workspaceId: workspace.id }),
      });

      if (res.ok) {
        toast({
          title: "Stripe sync complete!",
          description: "Customers, subscriptions, and invoices have been synced.",
        });
        router.refresh();
      }
    } finally {
      setSyncing(false);
    }
  }

  return (
    <Card className={workspace.stripeConnected ? "border-emerald-200" : ""}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#635bff]">
              <CreditCard className="h-5 w-5 text-white" />
            </div>
            <div>
              <CardTitle className="text-base">Stripe</CardTitle>
              <CardDescription>Payment processor & subscription management</CardDescription>
            </div>
          </div>
          {workspace.stripeConnected ? (
            <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200" variant="outline">
              <CheckCircle2 className="mr-1 h-3 w-3" />
              Connected
            </Badge>
          ) : (
            <Badge variant="outline" className="text-gray-500">
              Not connected
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent>
        {workspace.stripeConnected ? (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Stripe is connected. Data syncs automatically every night, or you can trigger a manual sync.
            </p>
            <div className="flex gap-3">
              <Button
                onClick={handleSync}
                disabled={syncing}
                variant="outline"
                size="sm"
              >
                {syncing ? (
                  <>
                    <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                    Syncing...
                  </>
                ) : (
                  "Sync now"
                )}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-gray-400"
                onClick={() => {
                  // Re-show form to update key
                  toast({ title: "Enter a new API key below to reconnect" });
                }}
              >
                Update API key
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <Label htmlFor="stripe-key" className="text-sm font-medium">
                Stripe Secret Key
              </Label>
              <p className="mt-0.5 text-xs text-gray-400">
                Find your key at{" "}
                <a
                  href="https://dashboard.stripe.com/apikeys"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-violet-600 hover:underline"
                >
                  dashboard.stripe.com/apikeys
                  <ExternalLink className="ml-0.5 inline h-3 w-3" />
                </a>
              </p>
              <Input
                id="stripe-key"
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="sk_live_... or sk_test_..."
                className="mt-2"
                required
              />
            </div>
            <p className="text-xs text-gray-400">
              Your API key is stored encrypted and only used to sync customer data. We recommend using a restricted key with read-only permissions.
            </p>
            <Button
              type="submit"
              disabled={saving || !apiKey}
              className="bg-[#635bff] hover:bg-[#5245e5]"
            >
              {saving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Connecting...
                </>
              ) : (
                "Connect Stripe"
              )}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
