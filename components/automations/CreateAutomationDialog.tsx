"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
import { Switch } from "@/components/ui/switch";
import { createAutomationRule } from "@/lib/actions/automations";
import { toast } from "@/hooks/use-toast";
import { useRouter } from "next/navigation";
import { Plus, Loader2 } from "lucide-react";
import { AutomationTrigger } from "@prisma/client";

const TRIGGERS: { value: AutomationTrigger; label: string }[] = [
  { value: "RISK_SCORE_HIGH", label: "Member risk score is high (≥75)" },
  { value: "PAYMENT_FAILED", label: "Payment fails" },
  { value: "SUBSCRIPTION_CANCELED", label: "Subscription is canceled" },
  { value: "MEMBER_INACTIVE", label: "Member becomes inactive (14+ days)" },
  { value: "MANUAL", label: "Manual trigger only" },
];

const PRESET_RULES = [
  {
    name: "Reactivate At-Risk Members",
    trigger: "RISK_SCORE_HIGH" as AutomationTrigger,
    conditions: [{ field: "score", operator: "gte" as const, value: 75 }],
    actions: [
      {
        type: "SEND_EMAIL" as const,
        config: {
          subject: "We miss you at the gym, {{name}}!",
          body: "Hi {{name}}, we noticed you haven't been in recently. Your membership is still active and your favorite classes are waiting for you. Come back this week!",
        },
      },
    ],
  },
  {
    name: "Payment Recovery",
    trigger: "PAYMENT_FAILED" as AutomationTrigger,
    conditions: [],
    actions: [
      {
        type: "SEND_SMS" as const,
        config: {
          body: "Hi {{name}}, your gym payment didn't go through. Update your card to keep your membership active. Questions? Reply here.",
        },
      },
    ],
  },
  {
    name: "Win-Back Inactive Members",
    trigger: "MEMBER_INACTIVE" as AutomationTrigger,
    conditions: [],
    actions: [
      {
        type: "SEND_EMAIL" as const,
        config: {
          subject: "Your fitness journey awaits, {{name}}",
          body: "Hi {{name}}, life gets busy — we get it! Your membership is still here. Come back this week and get a complimentary personal training session.",
        },
      },
    ],
  },
];

interface CreateAutomationDialogProps {
  workspaceId: string;
}

export function CreateAutomationDialog({ workspaceId }: CreateAutomationDialogProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState("");
  const [trigger, setTrigger] = useState<AutomationTrigger>("RISK_SCORE_HIGH");
  const [dryRun, setDryRun] = useState(true);
  const router = useRouter();

  async function handlePreset(preset: (typeof PRESET_RULES)[0]) {
    setLoading(true);
    try {
      await createAutomationRule(workspaceId, {
        name: preset.name,
        trigger: preset.trigger,
        conditions: preset.conditions,
        actions: preset.actions,
        dryRun: true,
      });
      toast({ title: `"${preset.name}" created!`, description: "Running in dry-run mode. Enable live mode when ready." });
      setOpen(false);
      router.refresh();
    } catch (err) {
      toast({ title: "Error", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }

  async function handleCustomCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name || !trigger) return;
    setLoading(true);
    try {
      await createAutomationRule(workspaceId, {
        name,
        trigger,
        conditions: [],
        actions: [
          {
            type: "SEND_EMAIL",
            config: {
              subject: `Automated: ${name}`,
              body: "Hi {{name}}, this is an automated message from your gym.",
            },
          },
        ],
        dryRun,
      });
      toast({ title: "Automation created!" });
      setOpen(false);
      setName("");
      router.refresh();
    } catch {
      toast({ title: "Error", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-violet-600 hover:bg-violet-700">
          <Plus className="mr-2 h-4 w-4" />
          New automation
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Create Automation</DialogTitle>
        </DialogHeader>

        {/* Preset templates */}
        <div className="space-y-3">
          <p className="text-sm font-medium text-gray-700">Start with a template</p>
          {PRESET_RULES.map((preset) => (
            <button
              key={preset.name}
              onClick={() => handlePreset(preset)}
              disabled={loading}
              className="w-full rounded-lg border p-3 text-left hover:bg-gray-50 transition-colors"
            >
              <div className="text-sm font-medium text-gray-900">{preset.name}</div>
              <div className="text-xs text-gray-400 mt-0.5">
                Trigger: {TRIGGERS.find((t) => t.value === preset.trigger)?.label}
              </div>
            </button>
          ))}
        </div>

        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t" />
          </div>
          <div className="relative flex justify-center text-xs">
            <span className="bg-white px-2 text-gray-400">or create custom</span>
          </div>
        </div>

        <form onSubmit={handleCustomCreate} className="space-y-4">
          <div>
            <Label htmlFor="rule-name">Rule name</Label>
            <Input
              id="rule-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="My automation rule"
              className="mt-1"
            />
          </div>
          <div>
            <Label>Trigger</Label>
            <Select value={trigger} onValueChange={(v) => setTrigger(v as AutomationTrigger)}>
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TRIGGERS.map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <Label className="text-sm">Dry run mode</Label>
              <p className="text-xs text-gray-400">Simulate without sending</p>
            </div>
            <Switch checked={dryRun} onCheckedChange={setDryRun} />
          </div>
          <Button type="submit" disabled={loading || !name} className="w-full bg-violet-600 hover:bg-violet-700">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create rule"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
