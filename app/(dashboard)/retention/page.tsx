import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { formatCurrency, formatPercent, timeAgo, getRiskColor } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertTriangle, TrendingDown, Users, Shield, ArrowRight } from "lucide-react";
import Link from "next/link";

async function getWorkspaceId(userId: string) {
  const m = await prisma.workspaceMembership.findFirst({ where: { userId } });
  return m?.workspaceId;
}

export default async function RetentionPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");
  const workspaceId = await getWorkspaceId(session.user.id);
  if (!workspaceId) redirect("/onboarding");

  const [atRiskMembers, riskSummary, snapshot, cohortData] = await Promise.all([
    prisma.riskScore.findMany({
      where: { workspaceId, score: { gte: 40 } },
      include: {
        gymMember: {
          include: {
            subscriptions: { where: { status: { in: ["ACTIVE", "PAST_DUE"] } }, take: 1 },
          },
        },
      },
      orderBy: { score: "desc" },
      take: 20,
    }),
    Promise.all([
      prisma.riskScore.count({ where: { workspaceId, level: "CRITICAL" } }),
      prisma.riskScore.count({ where: { workspaceId, level: "HIGH" } }),
      prisma.riskScore.count({ where: { workspaceId, level: "MEDIUM" } }),
      prisma.riskScore.count({ where: { workspaceId, level: "LOW" } }),
    ]),
    prisma.metricSnapshot.findFirst({ where: { workspaceId, period: "MONTHLY" }, orderBy: { periodStart: "desc" } }),
    prisma.gymMember.groupBy({
      by: ["status"],
      where: { workspaceId },
      _count: true,
    }),
  ]);

  const [critical, high, medium, low] = riskSummary;
  const totalAtRisk = critical + high;

  const REASON_LABELS: Record<string, string> = {
    ATTENDANCE_DROP: "Attendance drop",
    PAYMENT_FAILED: "Payment failed",
    SUBSCRIPTION_CANCELING: "Canceling soon",
    LONG_ABSENCE: "Long absence",
    LOW_ENGAGEMENT: "Low engagement",
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Member Retention</h1>
        <p className="text-sm text-gray-500">Risk scoring, churn prediction, and retention analytics</p>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Critical Risk", count: critical, color: "border-red-200 bg-red-50", textColor: "text-red-700", badgeColor: "bg-red-100 text-red-800" },
          { label: "High Risk", count: high, color: "border-orange-200 bg-orange-50", textColor: "text-orange-700", badgeColor: "bg-orange-100 text-orange-800" },
          { label: "Medium Risk", count: medium, color: "border-amber-200 bg-amber-50", textColor: "text-amber-700", badgeColor: "bg-amber-100 text-amber-800" },
          { label: "Low Risk", count: low, color: "border-green-200 bg-green-50", textColor: "text-green-700", badgeColor: "bg-green-100 text-green-800" },
        ].map((s) => (
          <Card key={s.label} className={`border ${s.color}`}>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className={`text-xs font-semibold uppercase tracking-wide ${s.textColor}`}>{s.label}</p>
                  <p className="mt-2 text-4xl font-bold text-gray-900">{s.count}</p>
                  <p className="mt-1 text-xs text-gray-400">members</p>
                </div>
                <div className={`h-12 w-12 rounded-xl flex items-center justify-center ${s.badgeColor}`}>
                  <Users className="h-6 w-6" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Key Metrics */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Churn Analytics</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {[
              { label: "Monthly Churn Rate", value: formatPercent(snapshot?.churnRate || 0), good: (snapshot?.churnRate || 0) < 3 },
              { label: "Retention Rate", value: formatPercent(snapshot?.retentionRate || 0), good: (snapshot?.retentionRate || 0) > 90 },
              { label: "Members at Risk", value: `${totalAtRisk}`, good: totalAtRisk < 10 },
              { label: "Avg Risk Score", value: atRiskMembers.length > 0 ? `${(atRiskMembers.reduce((s, r) => s + r.score, 0) / atRiskMembers.length).toFixed(0)}/100` : "N/A", good: false },
            ].map((m) => (
              <div key={m.label} className="flex items-center justify-between py-1 border-b last:border-0">
                <span className="text-sm text-gray-600">{m.label}</span>
                <span className={`text-sm font-semibold ${m.good ? "text-emerald-600" : "text-gray-900"}`}>
                  {m.value}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Member Status Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {cohortData.map((c) => {
                const total = cohortData.reduce((s, d) => s + d._count, 0);
                const pct = total > 0 ? (c._count / total) * 100 : 0;
                const colors: Record<string, string> = {
                  ACTIVE: "bg-emerald-500",
                  INACTIVE: "bg-gray-400",
                  CANCELLED: "bg-red-500",
                  PAUSED: "bg-amber-500",
                  TRIAL: "bg-blue-500",
                };
                return (
                  <div key={c.status}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span className="font-medium text-gray-700">{c.status}</span>
                      <span className="text-gray-500">{c._count} ({pct.toFixed(0)}%)</span>
                    </div>
                    <div className="h-2 rounded-full bg-gray-100">
                      <div className={`h-2 rounded-full ${colors[c.status] || "bg-gray-400"}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* At-Risk Members Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">At-Risk Members</CardTitle>
              <CardDescription>Members with risk score ≥ 40, sorted by urgency</CardDescription>
            </div>
            {totalAtRisk > 0 && (
              <Badge className="bg-red-100 text-red-700 border-red-200" variant="outline">
                <AlertTriangle className="mr-1 h-3 w-3" />
                {totalAtRisk} urgent
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {atRiskMembers.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Shield className="h-12 w-12 text-emerald-300 mb-3" />
              <p className="text-lg font-semibold text-gray-900">All clear!</p>
              <p className="text-sm text-gray-400">No members currently at high risk</p>
            </div>
          ) : (
            <div className="space-y-3">
              {atRiskMembers.map((risk) => (
                <div key={risk.id} className="flex items-center justify-between rounded-lg border p-4 hover:bg-gray-50 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className={`h-10 w-10 rounded-full flex items-center justify-center text-sm font-bold ${
                      risk.level === "CRITICAL" ? "bg-red-100 text-red-700" :
                      risk.level === "HIGH" ? "bg-orange-100 text-orange-700" :
                      "bg-amber-100 text-amber-700"
                    }`}>
                      {Math.round(risk.score)}
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-gray-900">{risk.gymMember.name}</div>
                      <div className="text-xs text-gray-400">{risk.gymMember.email}</div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {(risk.reasons as string[]).map((r) => (
                          <Badge key={r} variant="outline" className="h-4 text-[10px] px-1">
                            {REASON_LABELS[r] || r}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <Badge variant={risk.level === "CRITICAL" ? "destructive" : risk.level === "HIGH" ? "secondary" : "outline"}>
                      {risk.level}
                    </Badge>
                    {risk.gymMember.subscriptions[0] && (
                      <div className="mt-1 text-xs text-gray-400">
                        {formatCurrency(risk.gymMember.subscriptions[0].amount)}/mo
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
