"use client";

import { useState } from "react";
import type { AutomationRule } from "@prisma/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { toggleAutomationRule, runAutomation, deleteAutomationRule } from "@/lib/actions/automations";
import { toast } from "@/hooks/use-toast";
import { useRouter } from "next/navigation";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoreHorizontal, Play, Trash2, Zap, Loader2 } from "lucide-react";
import { format } from "date-fns";

interface AutomationRuleCardProps {
  rule: AutomationRule;
  triggerLabel: string;
}

const ACTION_TYPE_LABELS: Record<string, string> = {
  SEND_EMAIL: "📧 Send email",
  SEND_SMS: "💬 Send SMS",
  TAG_MEMBER: "🏷️ Tag member",
  CREATE_TASK: "✅ Create task",
};

export function AutomationRuleCard({ rule, triggerLabel }: AutomationRuleCardProps) {
  const [enabled, setEnabled] = useState(rule.enabled);
  const [running, setRunning] = useState(false);
  const router = useRouter();

  async function handleToggle(val: boolean) {
    try {
      await toggleAutomationRule(rule.id, val);
      setEnabled(val);
      toast({ title: val ? "Automation enabled" : "Automation disabled" });
    } catch {
      toast({ title: "Error", variant: "destructive" });
    }
  }

  async function handleRun() {
    setRunning(true);
    try {
      const result = await runAutomation(rule.id);
      toast({
        title: "Automation completed!",
        description: `${result.affected} members affected.`,
      });
      router.refresh();
    } catch {
      toast({ title: "Error running automation", variant: "destructive" });
    } finally {
      setRunning(false);
    }
  }

  async function handleDelete() {
    if (!confirm("Delete this automation rule?")) return;
    try {
      await deleteAutomationRule(rule.id);
      toast({ title: "Rule deleted" });
      router.refresh();
    } catch {
      toast({ title: "Error", variant: "destructive" });
    }
  }

  const actions = rule.actions as Array<{ type: string; config: Record<string, string> }>;

  return (
    <Card className={`transition-all ${enabled ? "border-violet-200" : "opacity-70"}`}>
      <CardContent className="p-5">
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="text-sm font-semibold text-gray-900 truncate">{rule.name}</h3>
              {rule.dryRun && (
                <Badge variant="outline" className="text-[10px] px-1 text-amber-600 border-amber-300">
                  Dry run
                </Badge>
              )}
            </div>
            {rule.description && (
              <p className="text-xs text-gray-500 truncate">{rule.description}</p>
            )}
          </div>
          <div className="flex items-center gap-2 ml-2">
            <Switch
              checked={enabled}
              onCheckedChange={handleToggle}
              className="scale-90"
            />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-7 w-7">
                  <MoreHorizontal className="h-3 w-3" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={handleRun} disabled={running}>
                  <Play className="mr-2 h-3 w-3" />
                  Run now
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={handleDelete}
                  className="text-red-600 focus:text-red-600"
                >
                  <Trash2 className="mr-2 h-3 w-3" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Trigger */}
        <div className="mb-3 flex items-center gap-2 rounded-lg bg-gray-50 p-2.5">
          <Zap className="h-3.5 w-3.5 text-violet-500 flex-shrink-0" />
          <div className="text-xs">
            <span className="text-gray-400">When: </span>
            <span className="font-medium text-gray-700">{triggerLabel}</span>
          </div>
        </div>

        {/* Actions */}
        <div className="space-y-1 mb-3">
          {actions.map((action, i) => (
            <div key={i} className="flex items-center gap-2 text-xs text-gray-600">
              <span className="text-gray-300">→</span>
              <span>{ACTION_TYPE_LABELS[action.type] || action.type}</span>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between">
          <div className="text-xs text-gray-400">
            {rule.lastRunAt ? (
              <>Last run {format(new Date(rule.lastRunAt), "MMM d")}</>
            ) : (
              "Never run"
            )}
            {rule.runCount > 0 && ` · ${rule.runCount}x`}
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={handleRun}
            disabled={running}
            className="h-7 text-xs"
          >
            {running ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <>
                <Play className="mr-1 h-3 w-3" />
                Run
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
