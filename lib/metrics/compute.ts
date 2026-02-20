import prisma from "@/lib/prisma";
import { startOfMonth, endOfMonth, subMonths, startOfWeek, endOfWeek, subWeeks } from "date-fns";
import { SnapshotPeriod } from "@prisma/client";

export async function computeMonthlyMetrics(
  workspaceId: string,
  date: Date = new Date()
): Promise<void> {
  const periodStart = startOfMonth(date);
  const periodEnd = endOfMonth(date);
  const prevPeriodStart = startOfMonth(subMonths(date, 1));
  const prevPeriodEnd = endOfMonth(subMonths(date, 1));

  // ─── Revenue Metrics ───────────────────────────────────────────────────────

  // Active subscriptions = MRR
  const activeSubscriptions = await prisma.gymSubscription.findMany({
    where: {
      workspaceId,
      status: { in: ["ACTIVE", "TRIALING"] },
    },
  });

  const mrr = activeSubscriptions.reduce((sum, sub) => {
    if (sub.interval === "ANNUAL") return sum + sub.amount / 12;
    if (sub.interval === "QUARTERLY") return sum + sub.amount / 3;
    return sum + sub.amount;
  }, 0);

  // Revenue this period
  const paidInvoices = await prisma.paymentEvent.aggregate({
    where: {
      workspaceId,
      status: "SUCCEEDED",
      paidAt: { gte: periodStart, lte: periodEnd },
    },
    _sum: { amount: true },
  });
  const totalRevenue = paidInvoices._sum.amount || 0;

  // Prev period revenue (for churn calc)
  const prevPaidInvoices = await prisma.paymentEvent.aggregate({
    where: {
      workspaceId,
      status: "SUCCEEDED",
      paidAt: { gte: prevPeriodStart, lte: prevPeriodEnd },
    },
    _sum: { amount: true },
  });

  // ─── Member Metrics ────────────────────────────────────────────────────────

  const totalMembers = await prisma.gymMember.count({ where: { workspaceId } });
  const activeMembers = await prisma.gymMember.count({
    where: { workspaceId, status: { in: ["ACTIVE", "TRIAL"] } },
  });
  const newMembers = await prisma.gymMember.count({
    where: {
      workspaceId,
      joinedAt: { gte: periodStart, lte: periodEnd },
    },
  });
  const churnedMembers = await prisma.gymMember.count({
    where: {
      workspaceId,
      status: "CANCELLED",
      updatedAt: { gte: periodStart, lte: periodEnd },
    },
  });

  const prevActiveMembers = await prisma.gymMember.count({
    where: {
      workspaceId,
      status: { in: ["ACTIVE", "TRIAL"] },
      joinedAt: { lte: prevPeriodEnd },
    },
  });

  const churnRate = prevActiveMembers > 0 ? (churnedMembers / prevActiveMembers) * 100 : 0;
  const retentionRate = 100 - churnRate;
  const revenuePerMember = activeMembers > 0 ? mrr / activeMembers : 0;

  // LTV = ARPM / churn_rate (in months)
  const monthlyChurnRateDecimal = churnRate / 100;
  const ltv = monthlyChurnRateDecimal > 0
    ? revenuePerMember / monthlyChurnRateDecimal
    : revenuePerMember * 24; // fallback 24mo

  // ─── Attendance Metrics ────────────────────────────────────────────────────

  const totalAttendance = await prisma.attendanceEvent.count({
    where: {
      workspaceId,
      attendedAt: { gte: periodStart, lte: periodEnd },
    },
  });

  const avgAttendancePerMember = activeMembers > 0 ? totalAttendance / activeMembers : 0;
  const daysInPeriod = Math.ceil((periodEnd.getTime() - periodStart.getTime()) / (1000 * 60 * 60 * 24));
  const classesPerDay = totalAttendance / daysInPeriod;
  // Assume 6 classes/day capacity * 15 per class = 90 max daily
  const classUtilization = Math.min(100, (classesPerDay / 90) * 100);

  // ─── Review Metrics ────────────────────────────────────────────────────────

  const reviewAgg = await prisma.review.aggregate({
    where: {
      workspaceId,
      reviewedAt: { gte: periodStart, lte: periodEnd },
    },
    _avg: { rating: true, sentimentScore: true },
    _count: true,
  });

  const positiveReviews = await prisma.review.count({
    where: {
      workspaceId,
      reviewedAt: { gte: periodStart, lte: periodEnd },
      sentimentLabel: "POSITIVE",
    },
  });

  const negativeReviews = await prisma.review.count({
    where: {
      workspaceId,
      reviewedAt: { gte: periodStart, lte: periodEnd },
      sentimentLabel: "NEGATIVE",
    },
  });

  // ─── Social Metrics ────────────────────────────────────────────────────────

  const latestSocial = await prisma.socialMetric.findFirst({
    where: {
      workspaceId,
      platform: "INSTAGRAM",
      recordedAt: { lte: periodEnd },
    },
    orderBy: { recordedAt: "desc" },
  });

  const avgEngagement = await prisma.socialMetric.aggregate({
    where: {
      workspaceId,
      recordedAt: { gte: periodStart, lte: periodEnd },
    },
    _avg: { engagement: true },
  });

  // Upsert snapshot
  await prisma.metricSnapshot.upsert({
    where: {
      workspaceId_period_periodStart: {
        workspaceId,
        period: SnapshotPeriod.MONTHLY,
        periodStart,
      },
    },
    create: {
      workspaceId,
      period: SnapshotPeriod.MONTHLY,
      periodStart,
      periodEnd,
      mrr,
      arr: mrr * 12,
      totalRevenue,
      revenuePerMember,
      totalMembers,
      activeMembers,
      newMembers,
      churnedMembers,
      churnRate,
      retentionRate,
      ltv,
      totalAttendance,
      avgAttendancePerMember,
      classUtilization,
      avgRating: reviewAgg._avg.rating || 0,
      totalReviews: reviewAgg._count,
      avgSentimentScore: reviewAgg._avg.sentimentScore || 0,
      positiveReviews,
      negativeReviews,
      followers: latestSocial?.followers || 0,
      engagement: avgEngagement._avg.engagement || 0,
    },
    update: {
      mrr,
      arr: mrr * 12,
      totalRevenue,
      revenuePerMember,
      totalMembers,
      activeMembers,
      newMembers,
      churnedMembers,
      churnRate,
      retentionRate,
      ltv,
      totalAttendance,
      avgAttendancePerMember,
      classUtilization,
      avgRating: reviewAgg._avg.rating || 0,
      totalReviews: reviewAgg._count,
      avgSentimentScore: reviewAgg._avg.sentimentScore || 0,
      positiveReviews,
      negativeReviews,
      followers: latestSocial?.followers || 0,
      engagement: avgEngagement._avg.engagement || 0,
    },
  });
}

export async function computeAllMetrics(workspaceId: string): Promise<void> {
  const now = new Date();
  // Compute for last 6 months
  for (let i = 0; i < 6; i++) {
    await computeMonthlyMetrics(workspaceId, subMonths(now, i));
  }
}

export async function getLatestSnapshot(workspaceId: string) {
  return prisma.metricSnapshot.findFirst({
    where: { workspaceId, period: "MONTHLY" },
    orderBy: { periodStart: "desc" },
  });
}

export async function getSnapshotHistory(
  workspaceId: string,
  months = 6
) {
  const since = subMonths(new Date(), months);
  return prisma.metricSnapshot.findMany({
    where: {
      workspaceId,
      period: "MONTHLY",
      periodStart: { gte: since },
    },
    orderBy: { periodStart: "asc" },
  });
}
