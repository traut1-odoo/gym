import prisma from "@/lib/prisma";
import { subDays, addDays, format } from "date-fns";

const CLASS_NAMES = [
  "Morning Yoga",
  "HIIT Blast",
  "Spin Cycle",
  "Strength Training",
  "Pilates Core",
  "Boxing Fundamentals",
  "Zumba Dance",
  "CrossFit WOD",
  "Meditation & Breathwork",
  "Aqua Aerobics",
  "Boot Camp",
  "Barre Fusion",
];

const INSTRUCTORS = [
  "Sarah Chen",
  "Marcus Webb",
  "Priya Patel",
  "Jake Torres",
  "Emma Sullivan",
  "Darius King",
];

function getRandomElement<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function weightedRandom(weights: number[]): number {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r <= 0) return i;
  }
  return weights.length - 1;
}

export async function syncBookingData(workspaceId: string): Promise<{
  events: number;
  errors: string[];
}> {
  const members = await prisma.gymMember.findMany({
    where: { workspaceId, status: { in: ["ACTIVE", "TRIAL"] } },
  });

  if (members.length === 0) {
    return { events: 0, errors: ["No active members found"] };
  }

  const errors: string[] = [];
  let eventCount = 0;

  // Generate attendance for last 90 days
  const endDate = new Date();
  const startDate = subDays(endDate, 90);

  // Delete existing attendance for this period to avoid duplicates on re-sync
  await prisma.attendanceEvent.deleteMany({
    where: {
      workspaceId,
      attendedAt: { gte: startDate },
    },
  });

  const events: Array<{
    workspaceId: string;
    gymMemberId: string;
    className: string;
    instructorName: string;
    attendedAt: Date;
    duration: number;
    checkInType: "APP" | "KIOSK" | "MANUAL" | "BOOKING";
  }> = [];

  for (const member of members) {
    // Each member attends 1-4x per week on average, with some variation
    const weeklyFrequency = 1 + Math.floor(Math.random() * 3);
    const activityVariance = Math.random(); // 0=inactive, 1=very active

    let currentDate = new Date(startDate);
    while (currentDate <= endDate) {
      // Simulate weekly attendance pattern
      const dayOfWeek = currentDate.getDay();
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

      // Probability of attendance on this day
      let attendanceProbability = weeklyFrequency / 7;

      // Weekends slightly less likely
      if (isWeekend) attendanceProbability *= 0.7;

      // Simulate churn for some members (drop in recent weeks)
      const daysFromEnd = Math.floor(
        (endDate.getTime() - currentDate.getTime()) / (1000 * 60 * 60 * 24)
      );
      if (activityVariance < 0.2 && daysFromEnd < 30) {
        attendanceProbability *= 0.1; // Very low recent attendance = at-risk
      }

      if (Math.random() < attendanceProbability) {
        const className = getRandomElement(CLASS_NAMES);
        const instructor = getRandomElement(INSTRUCTORS);

        // Random time between 6am and 8pm
        const hour = 6 + Math.floor(Math.random() * 14);
        const minute = Math.floor(Math.random() * 4) * 15;
        const attendedAt = new Date(currentDate);
        attendedAt.setHours(hour, minute, 0, 0);

        const checkInTypes: Array<"APP" | "KIOSK" | "MANUAL" | "BOOKING"> = [
          "APP",
          "KIOSK",
          "BOOKING",
          "MANUAL",
        ];
        const weights = [40, 30, 20, 10];

        events.push({
          workspaceId,
          gymMemberId: member.id,
          className,
          instructorName: instructor,
          attendedAt,
          duration: 45 + Math.floor(Math.random() * 30),
          checkInType: checkInTypes[weightedRandom(weights)],
        });
        eventCount++;
      }

      currentDate = addDays(currentDate, 1);
    }
  }

  // Batch insert
  if (events.length > 0) {
    await prisma.attendanceEvent.createMany({
      data: events,
      skipDuplicates: true,
    });
  }

  return { events: eventCount, errors };
}
