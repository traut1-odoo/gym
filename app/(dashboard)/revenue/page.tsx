import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { format, subMonths } from "date-fns";
import { formatCurrency, formatPercent, calculateTrend } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown, DollarSign, Users, BarChart3 } from "lucide-react";
import { RevenueDeepChart } from "@/components/charts/RevenueDeepChart";

async function getWorkspaceId(userId: string) {
  const m = await prisma.workspaceMembership.findFirst({ where: { userId } });
  return m?.workspaceId;
}

export default async function RevenuePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");
  const workspaceId = await getWorkspaceId(session.user.id);
  if (!workspaceId) redirect("/onboarding");

  const snapshots = await prisma.metricSnapshot.findMany({
    where: { workspaceId, period: "MONTHLY" },
    orderBy: { periodStart: "asc" },
    take: 12,
  });

  const current = snapshots[snapshots.length - 1];
  const previous = snapshots[snapshots.length - 2];

  const topSubscriptions = await prisma.gymSubscription.findMany({
    where: { workspaceId, status: "ACTIVE" },
    include: { gymMember: true },
    orderBy: { amount: "desc" },
    take: 10,
  });

  const planBreakdown = await prisma.gymSubscription.groupBy({
    by: ["planName"],
    where: { workspaceId, status: "ACTIVE" },
    _count: true,
    _sum: { amount: true },
  });

  const chartData = snapshots.map((s) => ({
    month: format(new Date(s.periodStart), "MMM yy"),
    mrr: Math.round(s.mrr),
    revenue: Math.round(s.totalRevenue),
    newMrr: Math.round(s.newMrr || 0),
    churnedMrr: Math.round(s.churnedMrr || 0),
    members: s.activeMembers,
  }));

  const mrrTrend = calculateTrend(current?.mrr || 0, previous?.mrr || 0);
  const revenueTrend = calculateTrend(current?.totalRevenue || 0, previous?.totalRevenue || 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Revenue</h1>
        <p className="text-sm text-gray-500">MRR, ARR, and revenue analytics</p>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            title: "MRR",
            value: formatCurrency(current?.mrr || 0),
            trend: mrrTrend,
            sub: `ARR: ${formatCurrency((current?.mrr || 0) * 12)}`,
            icon: DollarSign,
            color: "text-violet-600 bg-violet-50",
          },
          {
            title: "Monthly Revenue",
            value: formatCurrency(current?.totalRevenue || 0),
            trend: revenueTrend,
            sub: "Actual cash collected",
            icon: TrendingUp,
            color: "text-emerald-600 bg-emerald-50",
          },
          {
            title: "Revenue / Member",
            value: formatCurrency(current?.revenuePerMember || 0),
            trend: calculateTrend(current?.revenuePerMember || 0, previous?.revenuePerMember || 0),
            sub: "ARPM",
            icon: Users,
            color: "text-blue-600 bg-blue-50",
          },
          {
            title: "Member LTV",
            value: formatCurrency(current?.ltv || 0),
            trend: null,
            sub: "Lifetime value estimate",
            icon: BarChart3,
            color: "text-amber-600 bg-amber-50",
          },
        ].map((card) => (
          <Card key={card.title}>
            <CardContent className="p-6">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-gray-400">{card.title}</p>
                  <p className="mt-2 text-3xl font-bold text-gray-900">{card.value}</p>
                  {card.trend !== null && card.trend !== undefined && (
                    <div className="mt-1 flex items-center gap-1">
                      {card.trend > 0 ? (
                        <TrendingUp className="h-3 w-3 text-emerald-500" />
                      ) : (
                        <TrendingDown className="h-3 w-3 text-red-500" />
                      )}
                      <span className={`text-xs font-medium ${card.trend > 0 ? "text-emerald-600" : "text-red-600"}`}>
                        {Math.abs(card.trend).toFixed(1)}%
                      </span>
                    </div>
                  )}
                  <p className="mt-1 text-xs text-gray-400">{card.sub}</p>
                </div>
                <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${card.color}`}>
                  <card.icon className="h-5 w-5" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Revenue Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Revenue Trend</CardTitle>
          <CardDescription>Monthly MRR and revenue over time</CardDescription>
        </CardHeader>
        <CardContent>
          <RevenueDeepChart data={chartData} />
        </CardContent>
      </Card>

      {/* Plan Breakdown + Top Subscribers */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Plan Breakdown</CardTitle>
            <CardDescription>Active subscriptions by plan</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {planBreakdown.map((plan) => {
                const pct = current?.mrr ? ((plan._sum.amount || 0) / current.mrr) * 100 : 0;
                return (
                  <div key={plan.planName}>
                    <div className="mb-1 flex items-center justify-between text-sm">
                      <span className="font-medium text-gray-700">{plan.planName || "Standard"}</span>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-xs">{plan._count} members</Badge>
                        <span className="text-gray-500">{formatCurrency(plan._sum.amount || 0)}/mo</span>
                      </div>
                    </div>
                    <div className="h-2 rounded-full bg-gray-100">
                      <div
                        className="h-2 rounded-full bg-violet-600"
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
              {planBreakdown.length === 0 && (
                <p className="text-sm text-gray-400 text-center py-4">No subscription data</p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Top Subscribers</CardTitle>
            <CardDescription>Highest value active members</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {topSubscriptions.map((sub, i) => (
                <div key={sub.id} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-violet-100 text-xs font-bold text-violet-700">
                      {i + 1}
                    </div>
                    <div>
                      <div className="text-sm font-medium text-gray-900">{sub.gymMember.name}</div>
                      <div className="text-xs text-gray-400">{sub.planName}</div>
                    </div>
                  </div>
                  <div className="text-sm font-semibold text-gray-900">
                    {formatCurrency(sub.amount)}/mo
                  </div>
                </div>
              ))}
              {topSubscriptions.length === 0 && (
                <p className="text-sm text-gray-400 text-center py-4">No subscription data</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
