import prisma from "@/lib/prisma";
import { subDays, subWeeks } from "date-fns";
import { RiskLevel } from "@prisma/client";

const RISK_WEIGHTS = {
  ATTENDANCE_DROP: 30,
  PAYMENT_FAILED: 25,
  SUBSCRIPTION_CANCELING: 35,
  LONG_ABSENCE: 20,
  LOW_ENGAGEMENT: 10,
  PLAN_DOWNGRADE: 15,
};

function getRiskLevel(score: number): RiskLevel {
  if (score >= 75) return "CRITICAL";
  if (score >= 50) return "HIGH";
  if (score >= 25) return "MEDIUM";
  return "LOW";
}

function getSuggestions(reasons: string[]): string[] {
  const suggestions: string[] = [];

  if (reasons.includes("ATTENDANCE_DROP")) {
    suggestions.push("Send personalized re-engagement email");
    suggestions.push("Offer a complimentary class pass");
  }
  if (reasons.includes("PAYMENT_FAILED")) {
    suggestions.push("Send payment recovery SMS");
    suggestions.push("Update payment method prompt");
  }
  if (reasons.includes("SUBSCRIPTION_CANCELING")) {
    suggestions.push("Schedule win-back call");
    suggestions.push("Offer retention discount");
  }
  if (reasons.includes("LONG_ABSENCE")) {
    suggestions.push("Personal check-in message from staff");
    suggestions.push("Highlight new classes or features");
  }
  if (reasons.includes("LOW_ENGAGEMENT")) {
    suggestions.push("Invite to community challenge");
    suggestions.push("Personalized workout recommendation");
  }

  return suggestions.slice(0, 4);
}

export async function computeMemberRiskScores(
  workspaceId: string
): Promise<{ computed: number; errors: string[] }> {
  const members = await prisma.gymMember.findMany({
    where: { workspaceId },
    include: {
      subscriptions: {
        where: { status: { in: ["ACTIVE", "PAST_DUE", "UNPAID"] } },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
      paymentEvents: {
        where: { createdAt: { gte: subDays(new Date(), 30) } },
        orderBy: { createdAt: "desc" },
      },
      attendanceEvents: {
        where: { attendedAt: { gte: subDays(new Date(), 90) } },
        orderBy: { attendedAt: "desc" },
      },
    },
  });

  const errors: string[] = [];
  let computed = 0;

  for (const member of members) {
    try {
      let score = 0;
      const reasons: string[] = [];

      const now = new Date();
      const last30Days = subDays(now, 30);
      const last60Days = subDays(now, 60);
      const last14Days = subDays(now, 14);

      // ── Attendance Analysis ─────────────────────────────────────────────
      const attendanceLast30 = member.attendanceEvents.filter(
        (e) => e.attendedAt >= last30Days
      ).length;
      const attendancePrev30 = member.attendanceEvents.filter(
        (e) => e.attendedAt >= last60Days && e.attendedAt < last30Days
      ).length;

      // Long absence: no attendance in 14 days
      const lastAttendance = member.attendanceEvents[0]?.attendedAt;
      if (!lastAttendance || lastAttendance < last14Days) {
        score += RISK_WEIGHTS.LONG_ABSENCE;
        reasons.push("LONG_ABSENCE");
      }

      // Attendance drop: >40% drop from previous month
      if (attendancePrev30 > 0) {
        const dropRate = (attendancePrev30 - attendanceLast30) / attendancePrev30;
        if (dropRate > 0.4) {
          score += RISK_WEIGHTS.ATTENDANCE_DROP;
          reasons.push("ATTENDANCE_DROP");
        }
      } else if (attendanceLast30 === 0 && member.attendanceEvents.length > 0) {
        score += RISK_WEIGHTS.ATTENDANCE_DROP;
        reasons.push("ATTENDANCE_DROP");
      }

      // ── Payment Analysis ─────────────────────────────────────────────────
      const failedPayments = member.paymentEvents.filter(
        (e) => e.status === "FAILED"
      ).length;

      if (failedPayments > 0) {
        score += RISK_WEIGHTS.PAYMENT_FAILED * Math.min(failedPayments, 2);
        reasons.push("PAYMENT_FAILED");
      }

      // Subscription status
      const sub = member.subscriptions[0];
      if (sub) {
        if (sub.cancelAtPeriodEnd) {
          score += RISK_WEIGHTS.SUBSCRIPTION_CANCELING;
          reasons.push("SUBSCRIPTION_CANCELING");
        }
        if (sub.status === "PAST_DUE" || sub.status === "UNPAID") {
          score += RISK_WEIGHTS.PAYMENT_FAILED;
          if (!reasons.includes("PAYMENT_FAILED")) {
            reasons.push("PAYMENT_FAILED");
          }
        }
      } else {
        // No active subscription
        score += 15;
      }

      // ── Engagement ──────────────────────────────────────────────────────
      if (attendanceLast30 <= 1 && !reasons.includes("LONG_ABSENCE")) {
        score += RISK_WEIGHTS.LOW_ENGAGEMENT;
        reasons.push("LOW_ENGAGEMENT");
      }

      // Cap score at 100
      score = Math.min(100, Math.max(0, score));

      const level = getRiskLevel(score);
      const suggestions = getSuggestions(reasons);

      // Upsert risk score
      const existing = await prisma.riskScore.findFirst({
        where: { workspaceId, gymMemberId: member.id },
        orderBy: { computedAt: "desc" },
      });

      if (existing) {
        await prisma.riskScore.update({
          where: { id: existing.id },
          data: {
            score,
            level,
            reasons,
            suggestions,
            computedAt: now,
          },
        });
      } else {
        await prisma.riskScore.create({
          data: {
            workspaceId,
            gymMemberId: member.id,
            score,
            level,
            reasons,
            suggestions,
          },
        });
      }

      computed++;
    } catch (err) {
      errors.push(
        `Error scoring member ${member.id}: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }

  return { computed, errors };
}

export async function getAtRiskMembers(
  workspaceId: string,
  minScore = 50,
  limit = 20
) {
  return prisma.riskScore.findMany({
    where: {
      workspaceId,
      score: { gte: minScore },
    },
    include: {
      gymMember: {
        include: {
          subscriptions: {
            where: { status: { in: ["ACTIVE", "PAST_DUE"] } },
            take: 1,
          },
        },
      },
    },
    orderBy: { score: "desc" },
    take: limit,
  });
}

export async function getWorkspaceRiskSummary(workspaceId: string) {
  const [critical, high, medium, low] = await Promise.all([
    prisma.riskScore.count({ where: { workspaceId, level: "CRITICAL" } }),
    prisma.riskScore.count({ where: { workspaceId, level: "HIGH" } }),
    prisma.riskScore.count({ where: { workspaceId, level: "MEDIUM" } }),
    prisma.riskScore.count({ where: { workspaceId, level: "LOW" } }),
  ]);

  const avg = await prisma.riskScore.aggregate({
    where: { workspaceId },
    _avg: { score: true },
  });

  return { critical, high, medium, low, avgScore: avg._avg.score || 0 };
}
