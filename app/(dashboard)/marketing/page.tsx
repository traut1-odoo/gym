import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RecommendationCard } from "@/components/dashboard/RecommendationCard";
import { SocialMetricsChart } from "@/components/charts/SocialMetricsChart";
import { format, subDays } from "date-fns";
import { TrendingUp, Instagram, Users, Heart, RefreshCw } from "lucide-react";
import { RegenerateButton } from "@/components/marketing/RegenerateButton";

async function getWorkspaceId(userId: string) {
  const m = await prisma.workspaceMembership.findFirst({ where: { userId } });
  return m?.workspaceId;
}

export default async function MarketingPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");
  const workspaceId = await getWorkspaceId(session.user.id);
  if (!workspaceId) redirect("/onboarding");

  const [recommendations, socialMetrics] = await Promise.all([
    prisma.recommendation.findMany({
      where: { workspaceId },
      orderBy: [{ impact: "desc" }, { createdAt: "desc" }],
      take: 10,
    }),
    prisma.socialMetric.findMany({
      where: { workspaceId, platform: "INSTAGRAM", recordedAt: { gte: subDays(new Date(), 30) } },
      orderBy: { recordedAt: "asc" },
      take: 30,
    }),
  ]);

  const latestSocial = socialMetrics[socialMetrics.length - 1];
  const prevSocial = socialMetrics[0];

  const socialChartData = socialMetrics.map((m) => ({
    date: format(new Date(m.recordedAt), "MMM dd"),
    followers: m.followers,
    reach: m.reach,
    engagement: m.engagement,
  }));

  const followerGrowth = latestSocial && prevSocial
    ? latestSocial.followers - prevSocial.followers
    : 0;

  const activeRecs = recommendations.filter((r) => ["NEW", "ACCEPTED"].includes(r.status));
  const completedRecs = recommendations.filter((r) => r.status === "COMPLETED");

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Marketing & Growth</h1>
          <p className="text-sm text-gray-500">Recommendations, campaigns, and social analytics</p>
        </div>
        <RegenerateButton workspaceId={workspaceId} />
      </div>

      {/* Social Stats */}
      {latestSocial && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "Instagram Followers", value: latestSocial.followers.toLocaleString(), sub: followerGrowth > 0 ? `+${followerGrowth} this month` : `${followerGrowth} this month`, icon: Instagram, color: "text-pink-600 bg-pink-50" },
            { label: "Avg Reach", value: Math.round(latestSocial.reach).toLocaleString(), sub: "per post", icon: TrendingUp, color: "text-blue-600 bg-blue-50" },
            { label: "Engagement Rate", value: `${latestSocial.engagement.toFixed(1)}%`, sub: "above 3% is great", icon: Heart, color: "text-red-600 bg-red-50" },
            { label: "Profile Views (30d)", value: socialMetrics.reduce((s, m) => s + m.profileViews, 0).toLocaleString(), sub: "last 30 days", icon: Users, color: "text-violet-600 bg-violet-50" },
          ].map((s) => (
            <Card key={s.label}>
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-gray-400">{s.label}</p>
                    <p className="mt-2 text-3xl font-bold text-gray-900">{s.value}</p>
                    <p className="mt-1 text-xs text-gray-400">{s.sub}</p>
                  </div>
                  <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${s.color}`}>
                    <s.icon className="h-5 w-5" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Social Chart */}
      {socialChartData.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Instagram Growth (30 Days)</CardTitle>
            <CardDescription>Followers, reach, and engagement trend</CardDescription>
          </CardHeader>
          <CardContent>
            <SocialMetricsChart data={socialChartData} />
          </CardContent>
        </Card>
      )}

      {/* Recommendations */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              AI Recommendations
              {activeRecs.length > 0 && (
                <Badge className="ml-2 bg-violet-100 text-violet-800" variant="outline">
                  {activeRecs.length} active
                </Badge>
              )}
            </h2>
            <p className="text-sm text-gray-500">
              Tailored playbooks based on your gym&apos;s data
            </p>
          </div>
          {completedRecs.length > 0 && (
            <div className="text-sm text-gray-400">
              {completedRecs.length} completed ✓
            </div>
          )}
        </div>

        {activeRecs.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
              <div className="mb-4 text-4xl">🎯</div>
              <h3 className="text-lg font-semibold text-gray-900">No active recommendations</h3>
              <p className="mt-2 text-sm text-gray-500 max-w-sm">
                All recommendations have been acted on. Refresh to generate new ones based on your latest data.
              </p>
              <form action={runRecommendationsGenerate.bind(null, workspaceId)} className="mt-4">
                <Button type="submit" className="bg-violet-600 hover:bg-violet-700">
                  Generate new recommendations
                </Button>
              </form>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {activeRecs.map((rec) => (
              <RecommendationCard key={rec.id} recommendation={rec} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
