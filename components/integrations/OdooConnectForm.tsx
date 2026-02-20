"use client";

import { useState } from "react";
import { type Workspace } from "@prisma/client";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { connectOdoo, disconnectOdoo } from "@/lib/actions/workspace";
import { toast } from "@/hooks/use-toast";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Loader2,
  RefreshCw,
  Unplug,
  ExternalLink,
} from "lucide-react";

interface OdooConnectFormProps {
  workspace: Workspace;
}

export function OdooConnectForm({ workspace: ws }: OdooConnectFormProps) {
  const router = useRouter();

  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [showForm, setShowForm] = useState(!ws.odooConnected);

  // Form fields
  const [url, setUrl] = useState(ws.odooUrl ?? "");
  const [database, setDatabase] = useState(ws.odooDatabase ?? "");
  const [username, setUsername] = useState(ws.odooUsername ?? "");
  const [apiKey, setApiKey] = useState("");

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      fd.set("url", url);
      fd.set("database", database);
      fd.set("username", username);
      fd.set("apiKey", apiKey);

      await connectOdoo(ws.id, fd);

      toast({
        title: "Odoo connected!",
        description: "Connection verified. Trigger a sync to pull your data.",
      });
      setShowForm(false);
      setApiKey(""); // don't keep the key in state
      router.refresh();
    } catch (err) {
      toast({
        title: "Connection failed",
        description:
          err instanceof Error
            ? err.message
            : "Check your Odoo URL, database, and credentials.",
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
        body: JSON.stringify({ jobName: "odoo-sync", workspaceId: ws.id }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        toast({
          title: "Odoo sync complete!",
          description: "Members, subscriptions, and invoices have been synced.",
        });
        router.refresh();
      } else {
        toast({
          title: "Sync failed",
          description: data.error ?? "Unknown error during sync",
          variant: "destructive",
        });
      }
    } finally {
      setSyncing(false);
    }
  }

  async function handleDisconnect() {
    if (!confirm("Disconnect Odoo? Existing synced data will remain.")) return;
    setDisconnecting(true);
    try {
      await disconnectOdoo(ws.id);
      toast({ title: "Odoo disconnected" });
      setShowForm(true);
      router.refresh();
    } catch (err) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed to disconnect",
        variant: "destructive",
      });
    } finally {
      setDisconnecting(false);
    }
  }

  const connected = ws.odooConnected;

  return (
    <Card className={connected ? "border-emerald-200" : ""}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {/* Odoo logo mark — simple "O" badge */}
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#714B67]">
              <span className="text-lg font-bold text-white">O</span>
            </div>
            <div>
              <CardTitle className="text-base">Odoo</CardTitle>
              <CardDescription>
                Members, memberships &amp; invoices from your Odoo instance
              </CardDescription>
            </div>
          </div>
          {connected ? (
            <Badge
              className="bg-emerald-100 text-emerald-700 border-emerald-200"
              variant="outline"
            >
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
        {connected && !showForm ? (
          <div className="space-y-4">
            <div className="rounded-lg bg-gray-50 p-3 text-xs text-gray-600 space-y-1">
              <div>
                <span className="font-medium text-gray-700">Instance:</span>{" "}
                {ws.odooUrl}
              </div>
              <div>
                <span className="font-medium text-gray-700">Database:</span>{" "}
                {ws.odooDatabase}
              </div>
              <div>
                <span className="font-medium text-gray-700">User:</span>{" "}
                {ws.odooUsername}
              </div>
            </div>
            <p className="text-sm text-gray-600">
              Syncs contacts, memberships, and invoices. Run a manual sync or
              trigger it from the Jobs page.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={handleSync}
                disabled={syncing}
                variant="outline"
                size="sm"
              >
                {syncing ? (
                  <>
                    <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                    Syncing…
                  </>
                ) : (
                  <>
                    <RefreshCw className="mr-2 h-3 w-3" />
                    Sync now
                  </>
                )}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-gray-500"
                onClick={() => setShowForm(true)}
              >
                Update credentials
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-red-500 hover:text-red-600"
                onClick={handleDisconnect}
                disabled={disconnecting}
              >
                {disconnecting ? (
                  <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                ) : (
                  <Unplug className="mr-1 h-3 w-3" />
                )}
                Disconnect
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label htmlFor="odoo-url" className="text-sm font-medium">
                  Odoo URL
                </Label>
                <p className="mt-0.5 text-xs text-gray-400">
                  e.g.{" "}
                  <code className="bg-gray-100 px-1 rounded">
                    https://mycompany.odoo.com
                  </code>
                </p>
                <Input
                  id="odoo-url"
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://mycompany.odoo.com"
                  className="mt-2"
                  required
                />
              </div>

              <div>
                <Label htmlFor="odoo-db" className="text-sm font-medium">
                  Database name
                </Label>
                <p className="mt-0.5 text-xs text-gray-400">
                  Found in Settings → General → Database
                </p>
                <Input
                  id="odoo-db"
                  value={database}
                  onChange={(e) => setDatabase(e.target.value)}
                  placeholder="mycompany"
                  className="mt-2"
                  required
                />
              </div>

              <div>
                <Label htmlFor="odoo-user" className="text-sm font-medium">
                  Username (login)
                </Label>
                <Input
                  id="odoo-user"
                  type="email"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin@mycompany.com"
                  className="mt-2"
                  required
                />
              </div>

              <div className="sm:col-span-2">
                <Label htmlFor="odoo-key" className="text-sm font-medium">
                  API Key
                </Label>
                <p className="mt-0.5 text-xs text-gray-400">
                  Generate one in Odoo under{" "}
                  <span className="font-medium">
                    Settings → Technical → API Keys
                  </span>
                  , or use your account password.{" "}
                  <a
                    href="https://www.odoo.com/documentation/17.0/developer/reference/external_api.html"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-violet-600 hover:underline"
                  >
                    Odoo API docs
                    <ExternalLink className="ml-0.5 inline h-3 w-3" />
                  </a>
                </p>
                <Input
                  id="odoo-key"
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="••••••••••••••••"
                  className="mt-2"
                  required
                />
              </div>
            </div>

            <p className="text-xs text-gray-400">
              We use Odoo&apos;s XML-RPC external API (read-only). Your
              credentials are stored in your workspace and never shared.
            </p>

            <div className="flex gap-2">
              <Button
                type="submit"
                disabled={saving || !url || !database || !username || !apiKey}
                className="bg-[#714B67] hover:bg-[#5d3d55]"
              >
                {saving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Connecting…
                  </>
                ) : (
                  "Connect Odoo"
                )}
              </Button>
              {connected && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </Button>
              )}
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
