import prisma from "@/lib/prisma";
import { ImpactLevel, RecommendationCategory } from "@prisma/client";

interface RecommendationTemplate {
  title: string;
  description: string;
  impact: ImpactLevel;
  category: RecommendationCategory;
  whyItMatters: string;
  playbook: string[];
  emailTemplate: string;
  smsTemplate: string;
}

const RECOMMENDATION_TEMPLATES: RecommendationTemplate[] = [
  {
    title: "Reactivate At-Risk Members Before They Churn",
    description:
      "14 members haven't attended in over 2 weeks. Proactive outreach now can save them before they cancel.",
    impact: "HIGH",
    category: "RETENTION",
    whyItMatters:
      "Acquiring a new member costs 5x more than retaining an existing one. Reaching out within 14 days of inactivity has a 40% success rate.",
    playbook: [
      "Export the list of members absent 14+ days",
      "Segment by subscription tier (high-value first)",
      "Send personalized re-engagement email with class suggestions",
      "Follow up with SMS on day 3 if no response",
      "Offer a complimentary class or freeze option if needed",
    ],
    emailTemplate:
      "Hi {{name}}, we miss you at {{gym_name}}! Life gets busy — we get it. Your spot is always here. Come back this week and we'll save your favorite class time. Reply to this email or call us anytime. 💪",
    smsTemplate:
      "Hi {{name}}! We miss you at {{gym_name}} 🏋️ It's been a while — your streak is waiting. Book a class today: {{booking_link}}",
  },
  {
    title: "Recover Failed Payments Before Subscriptions Lapse",
    description:
      "6 members have failed payment attempts in the last 7 days. Immediate recovery messaging can prevent involuntary churn.",
    impact: "HIGH",
    category: "REVENUE",
    whyItMatters:
      "40% of involuntary churn is recoverable within 7 days. Each lost member represents ~$65/month in MRR.",
    playbook: [
      "Identify members with failed payments from the Stripe dashboard",
      "Send immediate payment failure notification via SMS",
      "Follow with email containing direct link to update payment method",
      "Offer a 3-day grace period with clear communication",
      "Escalate to phone call for high-value members after 48h",
    ],
    emailTemplate:
      "Hi {{name}}, there was a hiccup with your {{gym_name}} membership payment. No worries — it happens! Please update your payment info to keep your membership active: {{payment_link}}. Your access remains until {{grace_date}}.",
    smsTemplate:
      "Hi {{name}}, your {{gym_name}} payment didn't go through. Update your card in 3 days to avoid interruption: {{payment_link}}",
  },
  {
    title: "Launch Off-Peak Class Promotions to Boost Utilization",
    description:
      "Tuesday and Thursday morning classes are at 28% utilization. Targeted promotions can fill seats and increase revenue.",
    impact: "MEDIUM",
    category: "OPERATIONS",
    whyItMatters:
      "Filling 10 more spots per class at $15/drop-in = $600/week in additional revenue. Better utilization also justifies adding instructors.",
    playbook: [
      "Identify consistently underperforming class times",
      "Create a limited-time 'off-peak' membership tier",
      "Promote via Instagram Stories with booking link",
      "Email inactive members with preferred time recommendations",
      "Consider dynamic pricing for last-minute spots",
    ],
    emailTemplate:
      "Hey {{name}}! Did you know our Tuesday 9am spin class has open spots? Join us and enjoy a less crowded, more personalized workout. Book now and get 20% off this week only: {{booking_link}}",
    smsTemplate:
      "{{gym_name}}: Prime spots open Tue/Thu mornings! 20% off this week. Book now: {{booking_link}} 🚴",
  },
  {
    title: "Grow Instagram Engagement with Member Spotlights",
    description:
      "Your engagement rate dropped 18% last month. Member success stories consistently perform 3x better than promotional content.",
    impact: "MEDIUM",
    category: "MARKETING",
    whyItMatters:
      "Higher Instagram engagement increases organic reach, attracts new leads, and builds community — the #1 retention driver for fitness studios.",
    playbook: [
      "Identify 3-5 members with compelling transformation stories",
      "Schedule brief photo/video sessions after popular classes",
      "Create a posting calendar: 3x/week with member content Wednesdays",
      "Use before/after format with permission",
      "Include community hashtags and location tags",
    ],
    emailTemplate:
      "Hi {{name}}! Your fitness journey has been incredible. Would you be open to being featured in our community spotlight? It's a great way to inspire others and we'd love to celebrate your progress! Reply here or DM us @{{instagram_handle}}.",
    smsTemplate:
      "Hi {{name}}! We'd love to feature your fitness journey on our Instagram! Interested? Reply YES and we'll follow up. 🌟",
  },
  {
    title: "Launch Annual Plan Upgrade Campaign",
    description:
      "32 monthly subscribers could save money and give you MRR stability by upgrading to annual plans.",
    impact: "HIGH",
    category: "REVENUE",
    whyItMatters:
      "Annual subscribers have 3x lower churn rate. Converting 20 members at $600/yr vs $720/yr = $12,000 immediate cash + improved retention.",
    playbook: [
      "Identify long-tenure monthly members (6+ months)",
      "Calculate their savings on annual vs monthly",
      "Create a limited 'Loyalty Annual' offer with bonus perks",
      "Send personalized savings calculation in email",
      "Add in-app banner and front desk talking points",
    ],
    emailTemplate:
      "Hi {{name}}, you've been with {{gym_name}} for {{months}} months — you're a true community member! As a thank you, we're offering you our Annual Plan at 15% off. Lock in your rate and save ${{savings}} this year: {{upgrade_link}}",
    smsTemplate:
      "{{name}}, save ${{savings}} with {{gym_name}}'s Annual Plan! Loyal members get 15% off. Offer ends Sunday: {{upgrade_link}} 💪",
  },
  {
    title: "Address Negative Review Patterns",
    description:
      "Recent reviews mention equipment maintenance and crowding during peak hours. Quick fixes can reverse the rating trend.",
    impact: "MEDIUM",
    category: "OPERATIONS",
    whyItMatters:
      "A 1-star improvement in your Google rating is correlated with 5-9% revenue increase and significantly impacts new member acquisition.",
    playbook: [
      "Audit equipment that's been flagged in reviews",
      "Schedule a maintenance day (close early one Sunday)",
      "Stagger peak-hour class start times by 15 minutes",
      "Train staff to proactively solicit reviews from satisfied members",
      "Respond publicly to all negative reviews within 24 hours",
    ],
    emailTemplate:
      "Hi {{name}}, we saw your recent review and want to make it right. Your feedback about {{issue}} has already been addressed. Could we offer you a complimentary class to show our commitment to your experience? {{cta_link}}",
    smsTemplate:
      "Hi {{name}}, the {{gym_name}} team here — we read your review and made changes! Come see the improvements. Reply for a free class pass 🙏",
  },
];

function selectRecommendations(context: {
  atRiskCount: number;
  failedPayments: number;
  avgUtilization: number;
  engagementDrop: boolean;
  monthlySubscribers: number;
  negativeReviews: number;
}): RecommendationTemplate[] {
  const selected: RecommendationTemplate[] = [];

  if (context.atRiskCount > 5) {
    selected.push(RECOMMENDATION_TEMPLATES[0]);
  }
  if (context.failedPayments > 2) {
    selected.push(RECOMMENDATION_TEMPLATES[1]);
  }
  if (context.avgUtilization < 60) {
    selected.push(RECOMMENDATION_TEMPLATES[2]);
  }
  if (context.engagementDrop) {
    selected.push(RECOMMENDATION_TEMPLATES[3]);
  }
  if (context.monthlySubscribers > 10) {
    selected.push(RECOMMENDATION_TEMPLATES[4]);
  }
  if (context.negativeReviews > 3) {
    selected.push(RECOMMENDATION_TEMPLATES[5]);
  }

  // Always include at least 2
  if (selected.length < 2) {
    for (const t of RECOMMENDATION_TEMPLATES) {
      if (!selected.includes(t) && selected.length < 2) {
        selected.push(t);
      }
    }
  }

  return selected;
}

export async function generateRecommendations(
  workspaceId: string
): Promise<{ generated: number; errors: string[] }> {
  const errors: string[] = [];

  // Gather context
  const [atRiskCount, failedPayments, latestSnapshot, monthlySubscribers, negativeReviews] =
    await Promise.all([
      prisma.riskScore.count({
        where: { workspaceId, level: { in: ["HIGH", "CRITICAL"] } },
      }),
      prisma.paymentEvent.count({
        where: {
          workspaceId,
          status: "FAILED",
          createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
        },
      }),
      prisma.metricSnapshot.findFirst({
        where: { workspaceId, period: "MONTHLY" },
        orderBy: { periodStart: "desc" },
      }),
      prisma.gymSubscription.count({
        where: { workspaceId, status: "ACTIVE", interval: "MONTHLY" },
      }),
      prisma.review.count({
        where: {
          workspaceId,
          sentimentLabel: "NEGATIVE",
          reviewedAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
        },
      }),
    ]);

  const context = {
    atRiskCount,
    failedPayments,
    avgUtilization: latestSnapshot?.classUtilization || 50,
    engagementDrop: (latestSnapshot?.engagement || 3) < 3,
    monthlySubscribers,
    negativeReviews,
  };

  const templates = selectRecommendations(context);

  // Clear old recommendations (keep accepted/in_progress/completed)
  await prisma.recommendation.deleteMany({
    where: {
      workspaceId,
      status: { in: ["NEW", "DISMISSED"] },
    },
  });

  let generated = 0;
  for (const template of templates) {
    try {
      await prisma.recommendation.create({
        data: {
          workspaceId,
          title: template.title,
          description: template.description,
          impact: template.impact,
          category: template.category,
          whyItMatters: template.whyItMatters,
          playbook: template.playbook,
          emailTemplate: template.emailTemplate,
          smsTemplate: template.smsTemplate,
          estimatedRevenue:
            template.impact === "HIGH"
              ? 2000 + Math.floor(Math.random() * 3000)
              : template.impact === "MEDIUM"
              ? 500 + Math.floor(Math.random() * 1500)
              : 100 + Math.floor(Math.random() * 400),
          affectedMembers:
            template.category === "RETENTION"
              ? atRiskCount
              : template.category === "REVENUE"
              ? monthlySubscribers
              : Math.floor(Math.random() * 30) + 5,
        },
      });
      generated++;
    } catch (err) {
      errors.push(
        `Error creating recommendation: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }

  return { generated, errors };
}
