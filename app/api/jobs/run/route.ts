import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { runJob } from "@/lib/jobs/runner";

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { jobName, workspaceId } = await req.json();

  if (!jobName || !workspaceId) {
    return NextResponse.json({ error: "Missing parameters" }, { status: 400 });
  }

  // Verify access
  const membership = await prisma.workspaceMembership.findFirst({
    where: {
      workspaceId,
      userId: session.user.id,
      role: { in: ["OWNER", "ADMIN"] },
    },
  });

  if (!membership) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  try {
    let result;

    switch (jobName) {
      case "booking-sync": {
        const { syncBookingData } = await import("@/lib/ingestion/booking-ingestion");
        result = await runJob(jobName, workspaceId, () => syncBookingData(workspaceId) as Promise<Record<string, unknown>>);
        break;
      }
      case "reviews-sync": {
        const { syncReviewsData } = await import("@/lib/ingestion/reviews-ingestion");
        result = await runJob(jobName, workspaceId, () => syncReviewsData(workspaceId) as Promise<Record<string, unknown>>);
        break;
      }
      case "instagram-sync": {
        const { syncInstagramData } = await import("@/lib/ingestion/instagram-ingestion");
        result = await runJob(jobName, workspaceId, () => syncInstagramData(workspaceId) as Promise<Record<string, unknown>>);
        break;
      }
      case "metrics-compute": {
        const { computeAllMetrics } = await import("@/lib/metrics/compute");
        result = await runJob(jobName, workspaceId, async () => { await computeAllMetrics(workspaceId); return {}; });
        break;
      }
      case "risk-compute": {
        const { computeMemberRiskScores } = await import("@/lib/risk/scoring");
        result = await runJob(jobName, workspaceId, () => computeMemberRiskScores(workspaceId) as Promise<Record<string, unknown>>);
        break;
      }
      case "recommendations-generate": {
        const { generateRecommendations } = await import("@/lib/recommendations/engine");
        result = await runJob(jobName, workspaceId, () => generateRecommendations(workspaceId) as Promise<Record<string, unknown>>);
        break;
      }
      case "odoo-sync": {
        const { syncOdooData } = await import("@/lib/ingestion/odoo-ingestion");
        result = await runJob(jobName, workspaceId, () => syncOdooData(workspaceId) as Promise<Record<string, unknown>>);
        break;
      }
      default:
        return NextResponse.json({ error: "Unknown job" }, { status: 400 });
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error("Job error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Job failed" },
      { status: 500 }
    );
  }
}
