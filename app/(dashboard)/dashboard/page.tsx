import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { formatCurrency, formatPercent, calculateTrend, timeAgo } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SeedDemoButton } from "@/components/dashboard/SeedDemoButton";
import { RevenueAreaChart } from "@/components/charts/RevenueAreaChart";
import { RecommendationCard } from "@/components/dashboard/RecommendationCard";
import {
  TrendingUp,
  TrendingDown,
  Users,
  AlertTriangle,
  DollarSign,
  Activity,
  Star,
  ArrowRight,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { subMonths, format } from "date-fns";

async function getDashboardData(workspaceId: string) {
  const [
    snapshots,
    atRiskCount,
    recommendations,
    recentPayments,
    workspace,
  ] = await Promise.all([
    prisma.metricSnapshot.findMany({
      where: { workspaceId, period: "MONTHLY" },
      orderBy: { periodStart: "desc" },
      take: 7,
    }),
    prisma.riskScore.count({
      where: { workspaceId, level: { in: ["HIGH", "CRITICAL"] } },
    }),
    prisma.recommendation.findMany({
      where: { workspaceId, status: { in: ["NEW", "ACCEPTED"] } },
      orderBy: [{ impact: "desc" }, { createdAt: "desc" }],
      take: 3,
    }),
    prisma.paymentEvent.findMany({
      where: { workspaceId },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { gymMember: true },
    }),
    prisma.workspace.findUnique({ where: { id: workspaceId } }),
  ]);

  const current = snapshots[0] || null;
  const previous = snapshots[1] || null;

  return {
    workspace,
    current,
    previous,
    snapshots: snapshots.reverse(),
    atRiskCount,
    recommendations,
    recentPayments,
    hasData: snapshots.length > 0,
  };
}

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");

  const membership = await prisma.workspaceMembership.findFirst({
    where: { userId: session.user.id },
    include: { workspace: true },
  });

  if (!membership) redirect("/onboarding");

  const workspaceId = membership.workspaceId;
  const data = await getDashboardData(workspaceId);

  if (!data.hasData) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[60vh]">
        <div className="text-center max-w-md">
          <div className="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-100">
            <Activity className="h-8 w-8 text-violet-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            No data yet
          </h2>
          <p className="text-gray-500 mb-6">
            Load demo data to explore all features instantly, or connect your integrations to get started with real data.
          </p>
          <SeedDemoButton workspaceId={workspaceId} />
          <div className="mt-4">
            <Link href="/integrations">
              <Button variant="outline">
                Connect integrations
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { current, previous } = data;
  const mrrTrend = calculateTrend(current?.mrr || 0, previous?.mrr || 0);
  const memberTrend = calculateTrend(current?.activeMembers || 0, previous?.activeMembers || 0);
  const churnTrend = calculateTrend(current?.churnRate || 0, previous?.churnRate || 0);

  const METRIC_CARDS = [
    {
      title: "Monthly Recurring Revenue",
      value: formatCurrency(current?.mrr || 0),
      change: mrrTrend,
      icon: DollarSign,
      color: "text-violet-600 bg-violet-50",
      description: `ARR: ${formatCurrency((current?.mrr || 0) * 12)}`,
    },
    {
      title: "Active Members",
      value: current?.activeMembers?.toString() || "0",
      change: memberTrend,
      icon: Users,
      color: "text-blue-600 bg-blue-50",
      description: `${current?.newMembers || 0} new this month`,
    },
    {
      title: "Churn Rate",
      value: formatPercent(current?.churnRate || 0),
      change: -churnTrend, // Invert: lower is better
      icon: TrendingDown,
      color: "text-emerald-600 bg-emerald-50",
      description: `${current?.churnedMembers || 0} cancelled this month`,
      invertColor: true,
    },
    {
      title: "At-Risk Members",
      value: data.atRiskCount.toString(),
      change: null,
      icon: AlertTriangle,
      color: data.atRiskCount > 10 ? "text-red-600 bg-red-50" : "text-amber-600 bg-amber-50",
      description: "Score ≥ 50 risk threshold",
    },
  ];

  const chartData = data.snapshots.map((s) => ({
    month: format(new Date(s.periodStart), "MMM"),
    mrr: s.mrr,
    revenue: s.totalRevenue,
    members: s.activeMembers,
    churnRate: s.churnRate,
  }));

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Good morning, {session.user?.name?.split(" ")[0]} 👋
          </h1>
          <p className="text-sm text-gray-500">
            Here&apos;s what&apos;s happening at {data.workspace?.name}
          </p>
        </div>
        <SeedDemoButton workspaceId={workspaceId} compact />
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {METRIC_CARDS.map((card) => (
          <Card key={card.title} className="relative overflow-hidden">
            <CardContent className="p-6">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-gray-400">
                    {card.title}
                  </p>
                  <p className="mt-2 text-3xl font-bold text-gray-900">
                    {card.value}
                  </p>
                  {card.change !== null && card.change !== undefined && (
                    <div className="mt-1 flex items-center gap-1">
                      {(card.invertColor ? card.change > 0 : card.change > 0) ? (
                        <TrendingUp className="h-3 w-3 text-emerald-500" />
                      ) : (
                        <TrendingDown className="h-3 w-3 text-red-500" />
                      )}
                      <span
                        className={`text-xs font-medium ${
                          (card.invertColor ? card.change > 0 : card.change > 0)
                            ? "text-emerald-600"
                            : "text-red-600"
                        }`}
                      >
                        {Math.abs(card.change).toFixed(1)}% vs last month
                      </span>
                    </div>
                  )}
                  <p className="mt-1 text-xs text-gray-400">{card.description}</p>
                </div>
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-lg ${card.color}`}
                >
                  <card.icon className="h-5 w-5" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts + Recommendations */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Revenue Chart */}
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Revenue & Members</CardTitle>
            <CardDescription>6-month trend</CardDescription>
          </CardHeader>
          <CardContent>
            <RevenueAreaChart data={chartData} />
          </CardContent>
        </Card>

        {/* Quick Stats */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Key Metrics</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                {
                  label: "Revenue per member",
                  value: formatCurrency(current?.revenuePerMember || 0),
                  icon: "💰",
                },
                {
                  label: "Member LTV",
                  value: formatCurrency(current?.ltv || 0),
                  icon: "📈",
                },
                {
                  label: "Avg rating",
                  value: `${(current?.avgRating || 0).toFixed(1)} ★`,
                  icon: "⭐",
                },
                {
                  label: "Retention rate",
                  value: formatPercent(current?.retentionRate || 0),
                  icon: "🔁",
                },
                {
                  label: "Class utilization",
                  value: formatPercent(current?.classUtilization || 0),
                  icon: "🏋️",
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="flex items-center justify-between py-1"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-sm">{stat.icon}</span>
                    <span className="text-sm text-gray-600">{stat.label}</span>
                  </div>
                  <span className="text-sm font-semibold text-gray-900">
                    {stat.value}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>

          {data.atRiskCount > 0 && (
            <Card className="border-amber-200 bg-amber-50">
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-semibold text-amber-900">
                      {data.atRiskCount} members at risk
                    </div>
                    <div className="mt-1 text-xs text-amber-700">
                      Likely to cancel in the next 30 days
                    </div>
                    <Link href="/retention">
                      <Button size="sm" className="mt-3 h-7 text-xs bg-amber-600 hover:bg-amber-700">
                        View at-risk members
                        <ArrowRight className="ml-1 h-3 w-3" />
                      </Button>
                    </Link>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Recommendations */}
      {data.recommendations.length > 0 && (
        <div>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                Top Recommendations
              </h2>
              <p className="text-sm text-gray-500">
                AI-generated playbooks to grow your gym
              </p>
            </div>
            <Link href="/marketing">
              <Button variant="outline" size="sm">
                View all
                <ArrowRight className="ml-2 h-3 w-3" />
              </Button>
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {data.recommendations.map((rec) => (
              <RecommendationCard key={rec.id} recommendation={rec} compact />
            ))}
          </div>
        </div>
      )}

      {/* Recent Activity */}
      {data.recentPayments.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Payment Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {data.recentPayments.map((payment) => (
                <div
                  key={payment.id}
                  className="flex items-center justify-between py-2 border-b last:border-0"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`h-8 w-8 rounded-full flex items-center justify-center ${
                        payment.status === "SUCCEEDED"
                          ? "bg-emerald-100"
                          : "bg-red-100"
                      }`}
                    >
                      {payment.status === "SUCCEEDED" ? (
                        <DollarSign className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <AlertTriangle className="h-4 w-4 text-red-600" />
                      )}
                    </div>
                    <div>
                      <div className="text-sm font-medium text-gray-900">
                        {payment.gymMember?.name || "Unknown"}
                      </div>
                      <div className="text-xs text-gray-400">
                        {timeAgo(payment.createdAt)}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div
                      className={`text-sm font-semibold ${
                        payment.status === "SUCCEEDED"
                          ? "text-emerald-600"
                          : "text-red-600"
                      }`}
                    >
                      {payment.status === "SUCCEEDED" ? "+" : "-"}
                      {formatCurrency(payment.amount)}
                    </div>
                    <Badge
                      variant={
                        payment.status === "SUCCEEDED" ? "success" : "destructive"
                      }
                      className="mt-0.5"
                    >
                      {payment.status === "SUCCEEDED" ? "Paid" : "Failed"}
                    </Badge>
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
