import prisma from "@/lib/prisma";
import { JobType, RunStatus } from "@prisma/client";

export type JobName =
  | "stripe-sync"
  | "booking-sync"
  | "reviews-sync"
  | "instagram-sync"
  | "odoo-sync"
  | "metrics-compute"
  | "risk-compute"
  | "recommendations-generate"
  | "automation-run";

const JOB_TYPE_MAP: Record<JobName, JobType> = {
  "stripe-sync": "STRIPE_SYNC",
  "booking-sync": "BOOKING_SYNC",
  "reviews-sync": "REVIEWS_SYNC",
  "instagram-sync": "INSTAGRAM_SYNC",
  "odoo-sync": "ODOO_SYNC",
  "metrics-compute": "METRICS_COMPUTE",
  "risk-compute": "RISK_COMPUTE",
  "recommendations-generate": "RECOMMENDATIONS_GENERATE",
  "automation-run": "AUTOMATION_RUN",
};

export async function runJob(
  name: JobName,
  workspaceId: string,
  handler: () => Promise<Record<string, unknown>>
): Promise<{ success: boolean; log: string[]; error?: string }> {
  const log: string[] = [];

  const jobRun = await prisma.jobRun.create({
    data: {
      workspaceId,
      name,
      type: JOB_TYPE_MAP[name],
      status: "RUNNING",
    },
  });

  try {
    log.push(`[${new Date().toISOString()}] Starting job: ${name}`);
    const result = await handler();
    log.push(`[${new Date().toISOString()}] Completed: ${JSON.stringify(result)}`);

    await prisma.jobRun.update({
      where: { id: jobRun.id },
      data: {
        status: "COMPLETED",
        log,
        metadata: result,
        completedAt: new Date(),
      },
    });

    return { success: true, log };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    log.push(`[${new Date().toISOString()}] ERROR: ${error}`);

    await prisma.jobRun.update({
      where: { id: jobRun.id },
      data: {
        status: "FAILED",
        log,
        error,
        completedAt: new Date(),
      },
    });

    return { success: false, log, error };
  }
}

export async function getJobHistory(workspaceId: string, limit = 50) {
  return prisma.jobRun.findMany({
    where: { workspaceId },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}

export async function getLastJobRun(workspaceId: string, type: JobType) {
  return prisma.jobRun.findFirst({
    where: { workspaceId, type },
    orderBy: { createdAt: "desc" },
  });
}
