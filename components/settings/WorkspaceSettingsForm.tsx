"use client";

import { useState } from "react";
import type { Workspace } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { updateWorkspace } from "@/lib/actions/workspace";
import { toast } from "@/hooks/use-toast";
import { useRouter } from "next/navigation";
import { Loader2, Save } from "lucide-react";

const TIMEZONES = [
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Paris",
  "Australia/Sydney",
];

interface WorkspaceSettingsFormProps {
  workspace: Workspace;
  canEdit: boolean;
}

export function WorkspaceSettingsForm({
  workspace,
  canEdit,
}: WorkspaceSettingsFormProps) {
  const [saving, setSaving] = useState(false);
  const [timezone, setTimezone] = useState(workspace.timezone);
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);

    const form = new FormData(e.currentTarget);

    try {
      await updateWorkspace(workspace.id, {
        name: form.get("name") as string,
        timezone,
        address: form.get("address") as string,
        phone: form.get("phone") as string,
        website: form.get("website") as string,
      });
      toast({ title: "Settings saved!" });
      router.refresh();
    } catch (err) {
      toast({
        title: "Error saving settings",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="name">Gym Name</Label>
          <Input
            id="name"
            name="name"
            defaultValue={workspace.name}
            disabled={!canEdit}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="phone">Phone</Label>
          <Input
            id="phone"
            name="phone"
            defaultValue={workspace.phone || ""}
            disabled={!canEdit}
            placeholder="+1 (555) 000-0000"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="address">Address</Label>
          <Input
            id="address"
            name="address"
            defaultValue={workspace.address || ""}
            disabled={!canEdit}
            placeholder="123 Main St, New York, NY"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="website">Website</Label>
          <Input
            id="website"
            name="website"
            defaultValue={workspace.website || ""}
            disabled={!canEdit}
            placeholder="https://yourgym.com"
          />
        </div>
        <div className="space-y-1.5">
          <Label>Timezone</Label>
          <Select
            value={timezone}
            onValueChange={setTimezone}
            disabled={!canEdit}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TIMEZONES.map((tz) => (
                <SelectItem key={tz} value={tz}>
                  {tz}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {canEdit && (
        <div className="flex justify-end">
          <Button type="submit" disabled={saving} className="bg-violet-600 hover:bg-violet-700">
            {saving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                Save changes
              </>
            )}
          </Button>
        </div>
      )}
    </form>
  );
}
