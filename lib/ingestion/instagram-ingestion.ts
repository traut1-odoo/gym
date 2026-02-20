import prisma from "@/lib/prisma";
import { subDays } from "date-fns";
import { SocialPlatform } from "@prisma/client";

export async function syncInstagramData(workspaceId: string): Promise<{
  records: number;
  errors: string[];
}> {
  const errors: string[] = [];

  // Clear existing mock data
  await prisma.socialMetric.deleteMany({
    where: { workspaceId, platform: "INSTAGRAM" },
  });

  const now = new Date();
  const metrics: Array<{
    workspaceId: string;
    platform: SocialPlatform;
    followers: number;
    reach: number;
    impressions: number;
    engagement: number;
    posts: number;
    clicks: number;
    profileViews: number;
    recordedAt: Date;
  }> = [];

  // Generate 90 days of Instagram data with growth trend
  let followers = 1800 + Math.floor(Math.random() * 500);
  let baseEngagement = 3.2 + Math.random() * 2;

  for (let i = 89; i >= 0; i--) {
    const recordedAt = subDays(now, i);

    // Organic growth: ~0.5-2% per week
    const dailyGrowth = Math.floor(Math.random() * 8) - 1;
    followers = Math.max(100, followers + dailyGrowth);

    // Engagement varies day to day
    const engagementVariance = (Math.random() - 0.5) * 0.5;
    const engagement = Math.max(
      1,
      baseEngagement + engagementVariance
    );

    // Reach is a function of followers and engagement
    const reach = Math.floor(followers * (0.3 + Math.random() * 0.4));
    const impressions = Math.floor(reach * (1.2 + Math.random() * 0.5));
    const posts = Math.random() > 0.7 ? 1 : 0; // ~30% chance of posting each day
    const clicks = Math.floor(reach * 0.02 * Math.random());
    const profileViews = Math.floor(reach * 0.05 * Math.random());

    metrics.push({
      workspaceId,
      platform: "INSTAGRAM",
      followers,
      reach,
      impressions,
      engagement: Math.round(engagement * 100) / 100,
      posts,
      clicks,
      profileViews,
      recordedAt,
    });
  }

  await prisma.socialMetric.createMany({ data: metrics });

  return { records: metrics.length, errors };
}
