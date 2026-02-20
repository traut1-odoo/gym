import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { format, subDays } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Star, TrendingUp, MessageSquare, ThumbsUp, ThumbsDown } from "lucide-react";
import { ReviewSentimentChart } from "@/components/charts/ReviewSentimentChart";
import { cn } from "@/lib/utils";

async function getWorkspaceId(userId: string) {
  const m = await prisma.workspaceMembership.findFirst({ where: { userId } });
  return m?.workspaceId;
}

export default async function ReviewsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");
  const workspaceId = await getWorkspaceId(session.user.id);
  if (!workspaceId) redirect("/onboarding");

  const thirtyDaysAgo = subDays(new Date(), 30);
  const ninetyDaysAgo = subDays(new Date(), 90);

  const [recentReviews, ratingAgg, sentimentBreakdown, trendData] = await Promise.all([
    prisma.review.findMany({
      where: { workspaceId },
      orderBy: { reviewedAt: "desc" },
      take: 15,
    }),
    prisma.review.aggregate({
      where: { workspaceId },
      _avg: { rating: true, sentimentScore: true },
      _count: true,
    }),
    Promise.all([
      prisma.review.count({ where: { workspaceId, sentimentLabel: "POSITIVE" } }),
      prisma.review.count({ where: { workspaceId, sentimentLabel: "NEUTRAL" } }),
      prisma.review.count({ where: { workspaceId, sentimentLabel: "NEGATIVE" } }),
    ]),
    prisma.review.groupBy({
      by: ["reviewedAt"],
      where: { workspaceId, reviewedAt: { gte: ninetyDaysAgo } },
      _avg: { rating: true, sentimentScore: true },
      _count: true,
      orderBy: { reviewedAt: "asc" },
    }),
  ]);

  const [positive, neutral, negative] = sentimentBreakdown;
  const avgRating = ratingAgg._avg.rating || 0;

  // Aggregate by week for chart
  const weeklyMap = new Map<string, { rating: number; count: number; sentiment: number }>();
  for (const d of trendData) {
    const week = format(new Date(d.reviewedAt), "MMM dd");
    const existing = weeklyMap.get(week) || { rating: 0, count: 0, sentiment: 0 };
    weeklyMap.set(week, {
      rating: existing.rating + (d._avg.rating || 0) * d._count,
      count: existing.count + d._count,
      sentiment: existing.sentiment + (d._avg.sentimentScore || 0) * d._count,
    });
  }
  const chartData = Array.from(weeklyMap.entries()).map(([date, v]) => ({
    date,
    rating: v.count > 0 ? Math.round((v.rating / v.count) * 10) / 10 : 0,
    sentiment: v.count > 0 ? Math.round((v.sentiment / v.count) * 100) / 100 : 0,
    count: v.count,
  })).slice(-12);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Reviews & Sentiment</h1>
        <p className="text-sm text-gray-500">Google reviews, sentiment analysis, and reputation tracking</p>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Avg Rating", value: `${avgRating.toFixed(1)} ★`, icon: Star, color: "text-amber-500 bg-amber-50" },
          { label: "Total Reviews", value: ratingAgg._count, icon: MessageSquare, color: "text-blue-600 bg-blue-50" },
          { label: "Positive", value: positive, icon: ThumbsUp, color: "text-emerald-600 bg-emerald-50" },
          { label: "Negative", value: negative, icon: ThumbsDown, color: "text-red-600 bg-red-50" },
        ].map((s) => (
          <Card key={s.label}>
            <CardContent className="p-6">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-gray-400">{s.label}</p>
                  <p className="mt-2 text-3xl font-bold text-gray-900">{s.value}</p>
                </div>
                <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${s.color}`}>
                  <s.icon className="h-5 w-5" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Trend Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Rating Trend</CardTitle>
          <CardDescription>Average rating and sentiment over time</CardDescription>
        </CardHeader>
        <CardContent>
          <ReviewSentimentChart data={chartData} />
        </CardContent>
      </Card>

      {/* Sentiment Distribution */}
      <div className="grid gap-6 lg:grid-cols-3">
        {[
          { label: "Positive", count: positive, pct: ratingAgg._count ? (positive / ratingAgg._count) * 100 : 0, color: "bg-emerald-500", textColor: "text-emerald-700" },
          { label: "Neutral", count: neutral, pct: ratingAgg._count ? (neutral / ratingAgg._count) * 100 : 0, color: "bg-gray-400", textColor: "text-gray-600" },
          { label: "Negative", count: negative, pct: ratingAgg._count ? (negative / ratingAgg._count) * 100 : 0, color: "bg-red-500", textColor: "text-red-700" },
        ].map((s) => (
          <Card key={s.label}>
            <CardContent className="p-6 text-center">
              <div className={`text-4xl font-bold ${s.textColor}`}>{s.pct.toFixed(0)}%</div>
              <div className="mt-1 text-sm font-medium text-gray-700">{s.label}</div>
              <div className="mt-1 text-xs text-gray-400">{s.count} reviews</div>
              <div className="mt-3 h-2 rounded-full bg-gray-100">
                <div className={`h-2 rounded-full ${s.color}`} style={{ width: `${s.pct}%` }} />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent Reviews */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent Reviews</CardTitle>
          <CardDescription>Latest member feedback</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {recentReviews.map((r) => (
              <div key={r.id} className="border-b last:border-0 pb-4 last:pb-0">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-semibold text-gray-900">{r.authorName}</span>
                      <div className="flex items-center gap-0.5">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star key={i} className={cn("h-3 w-3", i < Math.round(r.rating) ? "text-amber-400 fill-amber-400" : "text-gray-200 fill-gray-200")} />
                        ))}
                      </div>
                      <span className="text-xs text-gray-400">{format(new Date(r.reviewedAt), "MMM d")}</span>
                    </div>
                    {r.text && <p className="text-sm text-gray-600">{r.text}</p>}
                    {r.responseText && (
                      <div className="mt-2 rounded-lg bg-gray-50 p-2">
                        <p className="text-xs font-medium text-gray-500 mb-1">Owner response:</p>
                        <p className="text-xs text-gray-600">{r.responseText}</p>
                      </div>
                    )}
                  </div>
                  {r.sentimentLabel && (
                    <Badge
                      className={cn(
                        "flex-shrink-0 text-xs",
                        r.sentimentLabel === "POSITIVE" ? "bg-emerald-100 text-emerald-800" :
                        r.sentimentLabel === "NEGATIVE" ? "bg-red-100 text-red-800" :
                        "bg-gray-100 text-gray-700"
                      )}
                      variant="outline"
                    >
                      {r.sentimentLabel}
                    </Badge>
                  )}
                </div>
              </div>
            ))}
            {recentReviews.length === 0 && (
              <p className="text-sm text-gray-400 text-center py-8">No reviews yet. Connect Google Reviews to get started.</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
