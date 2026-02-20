import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { format } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CreateAutomationDialog } from "@/components/automations/CreateAutomationDialog";
import { AutomationRuleCard } from "@/components/automations/AutomationRuleCard";
import { Zap, Plus, Play } from "lucide-react";

async function getWorkspaceId(userId: string) {
  const m = await prisma.workspaceMembership.findFirst({ where: { userId } });
  return m?.workspaceId;
}

export default async function AutomationsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");
  const workspaceId = await getWorkspaceId(session.user.id);
  if (!workspaceId) redirect("/onboarding");

  const [rules, recentRuns] = await Promise.all([
    prisma.automationRule.findMany({
      where: { workspaceId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.automationRun.findMany({
      where: { workspaceId },
      include: { rule: true },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);

  const activeRules = rules.filter((r) => r.enabled).length;
  const totalRuns = await prisma.automationRun.count({ where: { workspaceId } });
  const successRuns = await prisma.automationRun.count({
    where: { workspaceId, status: "COMPLETED" },
  });

  const TRIGGER_LABELS: Record<string, string> = {
    RISK_SCORE_HIGH: "Risk score is high",
    PAYMENT_FAILED: "Payment fails",
    SUBSCRIPTION_CANCELED: "Subscription canceled",
    ATTENDANCE_DROP: "Attendance drops",
    LOW_UTILIZATION: "Low class utilization",
    NEGATIVE_REVIEW: "Negative review received",
    MEMBER_INACTIVE: "Member becomes inactive",
    MANUAL: "Manual trigger",
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Automations</h1>
          <p className="text-sm text-gray-500">
            Rules-based triggers for emails, SMS, and tasks
          </p>
        </div>
        <CreateAutomationDialog workspaceId={workspaceId} />
      </div>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Active Rules", value: activeRules, color: "text-emerald-600 bg-emerald-50" },
          { label: "Total Runs", value: totalRuns, color: "text-blue-600 bg-blue-50" },
          { label: "Success Rate", value: totalRuns > 0 ? `${Math.round((successRuns / totalRuns) * 100)}%` : "N/A", color: "text-violet-600 bg-violet-50" },
        ].map((s) => (
          <Card key={s.label}>
            <CardContent className="p-6 flex items-center gap-4">
              <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${s.color}`}>
                <Zap className="h-5 w-5" />
              </div>
              <div>
                <div className="text-xs font-medium uppercase tracking-wide text-gray-400">{s.label}</div>
                <div className="text-2xl font-bold text-gray-900">{s.value}</div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Rules */}
      <div>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-400">
          Automation Rules
        </h2>
        {rules.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
              <Zap className="h-12 w-12 text-gray-200 mb-4" />
              <h3 className="text-lg font-semibold text-gray-900">No automations yet</h3>
              <p className="mt-2 text-sm text-gray-400 max-w-sm">
                Create your first rule to automatically send emails, SMS, or create tasks when specific conditions are met.
              </p>
              <div className="mt-6">
                <CreateAutomationDialog workspaceId={workspaceId} />
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {rules.map((rule) => (
              <AutomationRuleCard
                key={rule.id}
                rule={rule}
                triggerLabel={TRIGGER_LABELS[rule.trigger] || rule.trigger}
              />
            ))}
          </div>
        )}
      </div>

      {/* Recent Runs */}
      {recentRuns.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Runs</CardTitle>
            <CardDescription>Automation execution history</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {recentRuns.map((run) => (
                <div key={run.id} className="flex items-center justify-between rounded-lg border p-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`h-2 w-2 rounded-full ${
                        run.status === "COMPLETED" ? "bg-emerald-500" :
                        run.status === "FAILED" ? "bg-red-500" :
                        run.status === "RUNNING" ? "bg-blue-500 animate-pulse" :
                        "bg-gray-300"
                      }`}
                    />
                    <div>
                      <div className="text-sm font-medium text-gray-900">{run.rule.name}</div>
                      <div className="text-xs text-gray-400">
                        {format(new Date(run.startedAt), "MMM d, HH:mm")}
                        {run.isDryRun && (
                          <Badge variant="outline" className="ml-2 text-[10px] px-1">DRY RUN</Badge>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <Badge
                      variant={
                        run.status === "COMPLETED" ? "success" :
                        run.status === "FAILED" ? "destructive" :
                        "outline"
                      }
                      className="text-xs"
                    >
                      {run.status}
                    </Badge>
                    {run.affectedMembers > 0 && (
                      <div className="mt-0.5 text-xs text-gray-400">
                        {run.affectedMembers} members
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
