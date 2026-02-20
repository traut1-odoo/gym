import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { subDays, subMonths, addDays } from "date-fns";

const prisma = new PrismaClient();

const MEMBER_NAMES = [
  "Alexandra Martinez", "James Thompson", "Priya Kumar", "Marcus Johnson", "Sophie Williams",
  "Ryan Chen", "Isabella Davis", "Tyler Rodriguez", "Natasha Brown", "Kevin Lee",
  "Megan Sullivan", "David Park", "Claire Anderson", "Jonathan Foster", "Amber Williams",
  "Brandon Edwards", "Lily Xu", "Connor Murphy", "Hannah Jensen", "Ethan Vasquez",
  "Sarah Mitchell", "Daniel Kim", "Jessica Taylor", "Andrew Wilson", "Emma Garcia",
  "Michael Harris", "Olivia Clark", "Christopher Lewis", "Ava Robinson", "Matthew Walker",
  "Samantha Hall", "Joshua Allen", "Grace Young", "Nicholas King", "Elizabeth Wright",
  "Anthony Scott", "Lauren Adams", "Brian Baker", "Stephanie Gonzalez", "Kevin Nelson",
  "Rachel Carter", "Patrick Mitchell", "Stephanie Turner", "Eric Phillips", "Amanda Campbell",
  "Justin Parker", "Heather Evans", "Steven Collins", "Angela Stewart", "Charles Rogers",
];

const CLASS_NAMES = [
  "Morning Yoga", "HIIT Blast", "Spin Cycle", "Strength Training",
  "Pilates Core", "Boxing Fundamentals", "Zumba Dance", "CrossFit WOD",
  "Meditation & Breathwork", "Boot Camp", "Barre Fusion",
];

const INSTRUCTORS = [
  "Sarah Chen", "Marcus Webb", "Priya Patel", "Jake Torres", "Emma Sullivan", "Darius King",
];

const PLANS = [
  { name: "Basic Monthly", amount: 49, interval: "MONTHLY" as const },
  { name: "Premium Monthly", amount: 89, interval: "MONTHLY" as const },
  { name: "Elite Monthly", amount: 129, interval: "MONTHLY" as const },
  { name: "Annual Basic", amount: 470, interval: "ANNUAL" as const },
  { name: "Annual Premium", amount: 890, interval: "ANNUAL" as const },
];

function random(arr: any[]) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

async function main() {
  console.log("🌱 Starting seed...");

  // Clean existing data
  await prisma.automationRun.deleteMany();
  await prisma.automationRule.deleteMany();
  await prisma.recommendation.deleteMany();
  await prisma.riskScore.deleteMany();
  await prisma.metricSnapshot.deleteMany();
  await prisma.socialMetric.deleteMany();
  await prisma.review.deleteMany();
  await prisma.attendanceEvent.deleteMany();
  await prisma.paymentEvent.deleteMany();
  await prisma.gymSubscription.deleteMany();
  await prisma.gymMember.deleteMany();
  await prisma.workspaceMembership.deleteMany();
  await prisma.workspace.deleteMany();
  await prisma.account.deleteMany();
  await prisma.session.deleteMany();
  await prisma.user.deleteMany();

  // Create demo user
  const hashedPassword = await bcrypt.hash("demo123456", 12);
  const user = await prisma.user.create({
    data: {
      email: "demo@gymrevenueos.com",
      name: "Alex Johnson",
      hashedPassword,
    },
  });
  console.log("✓ Created demo user:", user.email);

  // Create workspace
  const workspace = await prisma.workspace.create({
    data: {
      name: "Iron Paradise Fitness",
      slug: "iron-paradise-fitness",
      timezone: "America/New_York",
      currency: "usd",
      address: "123 Fitness Blvd, New York, NY 10001",
      phone: "+1 (212) 555-0123",
      website: "https://ironparadise.com",
      bookingConnected: true,
      reviewsConnected: true,
      instagramConnected: true,
      memberships: {
        create: {
          userId: user.id,
          role: "OWNER",
        },
      },
    },
  });
  console.log("✓ Created workspace:", workspace.name);

  // Create gym members
  const now = new Date();
  const members = [];

  for (let i = 0; i < 50; i++) {
    const joinedMonthsAgo = randomInt(1, 24);
    const joinedAt = subMonths(now, joinedMonthsAgo);

    // 70% active, 15% inactive, 10% cancelled, 5% trial
    const statusRand = Math.random();
    const status =
      statusRand < 0.70 ? "ACTIVE" :
      statusRand < 0.85 ? "INACTIVE" :
      statusRand < 0.95 ? "CANCELLED" :
      "TRIAL";

    const member = await prisma.gymMember.create({
      data: {
        workspaceId: workspace.id,
        email: `member${i + 1}@example.com`,
        name: MEMBER_NAMES[i % MEMBER_NAMES.length],
        phone: `+1 (555) ${String(randomInt(100, 999))}-${String(randomInt(1000, 9999))}`,
        joinedAt,
        status,
        stripeCustomerId: `cus_demo_${i + 1}`,
      },
    });
    members.push(member);

    // Create subscription
    const plan = random(PLANS);
    const subStart = subMonths(now, randomInt(1, joinedMonthsAgo));

    if (status !== "CANCELLED") {
      await prisma.gymSubscription.create({
        data: {
          workspaceId: workspace.id,
          gymMemberId: member.id,
          planName: plan.name,
          amount: plan.amount,
          currency: "usd",
          interval: plan.interval,
          status: status === "ACTIVE" || status === "TRIAL" ? "ACTIVE" : "PAUSED",
          currentPeriodStart: subStart,
          currentPeriodEnd: addDays(subStart, plan.interval === "ANNUAL" ? 365 : 30),
          cancelAtPeriodEnd: Math.random() < 0.05, // 5% canceling
        },
      });

      // Payment events (last 6 months)
      const monthsOfPayments = Math.min(joinedMonthsAgo, 6);
      for (let m = 0; m < monthsOfPayments; m++) {
        const paidAt = subMonths(now, m);
        const failed = Math.random() < 0.08; // 8% failure rate

        await prisma.paymentEvent.create({
          data: {
            workspaceId: workspace.id,
            gymMemberId: member.id,
            amount: plan.amount,
            currency: "usd",
            status: failed ? "FAILED" : "SUCCEEDED",
            description: `${plan.name} - Monthly charge`,
            paidAt: failed ? null : paidAt,
            createdAt: paidAt,
          },
        });
      }
    }
  }
  console.log(`✓ Created ${members.length} gym members with subscriptions`);

  // Generate attendance events (last 90 days)
  const activeMembers = members.filter((m) => m.status === "ACTIVE" || m.status === "TRIAL");
  let attendanceCount = 0;

  for (const member of activeMembers) {
    const weeklyFreq = randomInt(1, 4);
    const isAtRisk = Math.random() < 0.2; // 20% at-risk with recent drop

    for (let d = 89; d >= 0; d--) {
      const day = subDays(now, d);
      const dayOfWeek = day.getDay();
      let prob = weeklyFreq / 7;

      if (dayOfWeek === 0 || dayOfWeek === 6) prob *= 0.6;
      if (isAtRisk && d < 21) prob *= 0.1; // Drop for at-risk members

      if (Math.random() < prob) {
        const hour = randomInt(6, 19);
        const attendedAt = new Date(day);
        attendedAt.setHours(hour, [0, 15, 30, 45][randomInt(0, 3)], 0, 0);

        await prisma.attendanceEvent.create({
          data: {
            workspaceId: workspace.id,
            gymMemberId: member.id,
            className: random(CLASS_NAMES),
            instructorName: random(INSTRUCTORS),
            attendedAt,
            duration: randomInt(45, 75),
            checkInType: random(["APP", "KIOSK", "BOOKING", "MANUAL"] as const),
          },
        });
        attendanceCount++;
      }
    }
  }
  console.log(`✓ Created ${attendanceCount} attendance events`);

  // Generate reviews
  const POSITIVE_TEXTS = [
    "Absolutely love this gym! The instructors are world-class and the community is so welcoming.",
    "Best gym I've ever joined. Clean facilities, great equipment, and the classes are challenging but fun.",
    "The HIIT classes have transformed my fitness. Lost 15 lbs in 3 months!",
    "Amazing atmosphere. The coaches really push you in the best way.",
    "Staff is super friendly and knowledgeable. Highly recommend!",
  ];
  const NEUTRAL_TEXTS = [
    "Decent gym overall. Nothing spectacular but gets the job done. Parking can be tricky.",
    "Good facilities but the changing rooms need some updates.",
    "It's okay. Price point is fair. Wish there were more weekend class options.",
  ];
  const NEGATIVE_TEXTS = [
    "The gym is always overcrowded during peak hours. Hard to get equipment.",
    "Had billing issues that took weeks to resolve. Customer service was slow.",
  ];

  for (let i = 0; i < 60; i++) {
    const daysAgo = randomInt(0, 180);
    const rand = Math.random();
    let text: string, rating: number, sentiment: "POSITIVE" | "NEUTRAL" | "NEGATIVE";

    if (rand < 0.70) {
      text = random(POSITIVE_TEXTS);
      rating = 4 + Math.random();
      sentiment = "POSITIVE";
    } else if (rand < 0.90) {
      text = random(NEUTRAL_TEXTS);
      rating = 3 + Math.random();
      sentiment = "NEUTRAL";
    } else {
      text = random(NEGATIVE_TEXTS);
      rating = 1 + Math.random() * 2;
      sentiment = "NEGATIVE";
    }

    await prisma.review.create({
      data: {
        workspaceId: workspace.id,
        source: "GOOGLE",
        rating: Math.round(rating * 10) / 10,
        text,
        sentimentScore: sentiment === "POSITIVE" ? 0.6 + Math.random() * 0.4 : sentiment === "NEGATIVE" ? -0.8 + Math.random() * 0.4 : Math.random() * 0.2 - 0.1,
        sentimentLabel: sentiment,
        authorName: `${random(["Alex", "Jordan", "Taylor", "Morgan", "Chris", "Casey", "Riley"])} ${random(["M.", "T.", "K.", "R.", "S.", "W.", "P."])}`,
        reviewedAt: subDays(now, daysAgo),
        responseText: Math.random() > 0.4 ? "Thank you for your feedback! We're committed to providing the best experience possible." : null,
      },
    });
  }
  console.log("✓ Created 60 reviews");

  // Generate Instagram metrics (90 days)
  let followers = 2100;
  for (let d = 89; d >= 0; d--) {
    const recordedAt = subDays(now, d);
    followers += randomInt(-2, 8);
    const engagement = 3.5 + (Math.random() - 0.5);
    const reach = Math.floor(followers * (0.25 + Math.random() * 0.3));

    await prisma.socialMetric.create({
      data: {
        workspaceId: workspace.id,
        platform: "INSTAGRAM",
        followers: Math.max(1000, followers),
        reach,
        impressions: Math.floor(reach * (1.2 + Math.random() * 0.4)),
        engagement: Math.round(engagement * 100) / 100,
        posts: Math.random() > 0.7 ? 1 : 0,
        clicks: Math.floor(reach * 0.02),
        profileViews: Math.floor(reach * 0.05),
        recordedAt,
      },
    });
  }
  console.log("✓ Created 90 days of Instagram metrics");

  // Compute metrics
  const { computeAllMetrics } = await import("../lib/metrics/compute");
  await computeAllMetrics(workspace.id);
  console.log("✓ Computed monthly metrics");

  // Compute risk scores
  const { computeMemberRiskScores } = await import("../lib/risk/scoring");
  const { computed } = await computeMemberRiskScores(workspace.id);
  console.log(`✓ Computed risk scores for ${computed} members`);

  // Generate recommendations
  const { generateRecommendations } = await import("../lib/recommendations/engine");
  const { generated } = await generateRecommendations(workspace.id);
  console.log(`✓ Generated ${generated} recommendations`);

  // Create default automation rules
  await prisma.automationRule.createMany({
    data: [
      {
        workspaceId: workspace.id,
        name: "Reactivate At-Risk Members",
        description: "Send a personalized email to members with high churn risk",
        trigger: "RISK_SCORE_HIGH",
        conditions: [{ field: "score", operator: "gte", value: 75 }],
        actions: [
          {
            type: "SEND_EMAIL",
            config: {
              subject: "We miss you at Iron Paradise!",
              body: "Hi {{name}}, we noticed you haven't been in recently. Your membership is still active — come back this week!",
            },
          },
        ],
        dryRun: true,
        enabled: true,
      },
      {
        workspaceId: workspace.id,
        name: "Payment Recovery",
        description: "Send SMS when a payment fails",
        trigger: "PAYMENT_FAILED",
        conditions: [],
        actions: [
          {
            type: "SEND_SMS",
            config: {
              body: "Hi {{name}}, your Iron Paradise payment didn't go through. Update your card to keep your membership: https://ironparadise.com/billing",
            },
          },
        ],
        dryRun: true,
        enabled: true,
      },
      {
        workspaceId: workspace.id,
        name: "Win-Back Inactive Members",
        description: "Email members who haven't visited in 14+ days",
        trigger: "MEMBER_INACTIVE",
        conditions: [],
        actions: [
          {
            type: "SEND_EMAIL",
            config: {
              subject: "Your fitness journey awaits, {{name}}",
              body: "Hi {{name}}, life gets busy — we get it! Come back this week for a complimentary class on us.",
            },
          },
        ],
        dryRun: true,
        enabled: false,
      },
    ],
  });
  console.log("✓ Created default automation rules");

  console.log("\n✅ Seed complete!");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("Login: demo@gymrevenueos.com");
  console.log("Password: demo123456");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
