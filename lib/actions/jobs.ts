"use server";

import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { runJob } from "@/lib/jobs/runner";
import { revalidatePath } from "next/cache";

async function verifyWorkspaceAccess(workspaceId: string, userId: string) {
  const membership = await prisma.workspaceMembership.findFirst({
    where: { workspaceId, userId, role: { in: ["OWNER", "ADMIN"] } },
  });
  if (!membership) throw new Error("Unauthorized");
}

export async function runStripeSync(workspaceId: string) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) throw new Error("Not authenticated");
  await verifyWorkspaceAccess(workspaceId, session.user.id);

  const result = await runJob("stripe-sync", workspaceId, async () => {
    const { syncStripeWorkspace } = await import("@/lib/ingestion/stripe-ingestion");
    return syncStripeWorkspace(workspaceId) as Promise<Record<string, unknown>>;
  });

  revalidatePath("/jobs");
  return result;
}

export async function runBookingSync(workspaceId: string) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) throw new Error("Not authenticated");
  await verifyWorkspaceAccess(workspaceId, session.user.id);

  const result = await runJob("booking-sync", workspaceId, async () => {
    const { syncBookingData } = await import("@/lib/ingestion/booking-ingestion");
    return syncBookingData(workspaceId) as Promise<Record<string, unknown>>;
  });

  revalidatePath("/jobs");
  return result;
}

export async function runReviewsSync(workspaceId: string) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) throw new Error("Not authenticated");
  await verifyWorkspaceAccess(workspaceId, session.user.id);

  const result = await runJob("reviews-sync", workspaceId, async () => {
    const { syncReviewsData } = await import("@/lib/ingestion/reviews-ingestion");
    return syncReviewsData(workspaceId) as Promise<Record<string, unknown>>;
  });

  revalidatePath("/jobs");
  return result;
}

export async function runInstagramSync(workspaceId: string) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) throw new Error("Not authenticated");
  await verifyWorkspaceAccess(workspaceId, session.user.id);

  const result = await runJob("instagram-sync", workspaceId, async () => {
    const { syncInstagramData } = await import("@/lib/ingestion/instagram-ingestion");
    return syncInstagramData(workspaceId) as Promise<Record<string, unknown>>;
  });

  revalidatePath("/jobs");
  return result;
}

export async function runMetricsCompute(workspaceId: string) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) throw new Error("Not authenticated");
  await verifyWorkspaceAccess(workspaceId, session.user.id);

  const result = await runJob("metrics-compute", workspaceId, async () => {
    const { computeAllMetrics } = await import("@/lib/metrics/compute");
    await computeAllMetrics(workspaceId);
    return { status: "computed" };
  });

  revalidatePath("/");
  revalidatePath("/revenue");
  return result;
}

export async function runRiskCompute(workspaceId: string) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) throw new Error("Not authenticated");
  await verifyWorkspaceAccess(workspaceId, session.user.id);

  const result = await runJob("risk-compute", workspaceId, async () => {
    const { computeMemberRiskScores } = await import("@/lib/risk/scoring");
    return computeMemberRiskScores(workspaceId) as Promise<Record<string, unknown>>;
  });

  revalidatePath("/retention");
  return result;
}

export async function runRecommendationsGenerate(workspaceId: string) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) throw new Error("Not authenticated");
  await verifyWorkspaceAccess(workspaceId, session.user.id);

  const result = await runJob("recommendations-generate", workspaceId, async () => {
    const { generateRecommendations } = await import("@/lib/recommendations/engine");
    return generateRecommendations(workspaceId) as Promise<Record<string, unknown>>;
  });

  revalidatePath("/dashboard");
  return result;
}

export async function runAllJobsForWorkspace(workspaceId: string) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) throw new Error("Not authenticated");
  await verifyWorkspaceAccess(workspaceId, session.user.id);

  const results = [];

  // Run in sequence: ingest first, then compute
  const { syncBookingData } = await import("@/lib/ingestion/booking-ingestion");
  const { syncReviewsData } = await import("@/lib/ingestion/reviews-ingestion");
  const { syncInstagramData } = await import("@/lib/ingestion/instagram-ingestion");
  const { computeAllMetrics } = await import("@/lib/metrics/compute");
  const { computeMemberRiskScores } = await import("@/lib/risk/scoring");
  const { generateRecommendations } = await import("@/lib/recommendations/engine");

  results.push(await runJob("booking-sync", workspaceId, () => syncBookingData(workspaceId) as Promise<Record<string, unknown>>));
  results.push(await runJob("reviews-sync", workspaceId, () => syncReviewsData(workspaceId) as Promise<Record<string, unknown>>));
  results.push(await runJob("instagram-sync", workspaceId, () => syncInstagramData(workspaceId) as Promise<Record<string, unknown>>));
  results.push(await runJob("metrics-compute", workspaceId, async () => { await computeAllMetrics(workspaceId); return {}; }));
  results.push(await runJob("risk-compute", workspaceId, () => computeMemberRiskScores(workspaceId) as Promise<Record<string, unknown>>));
  results.push(await runJob("recommendations-generate", workspaceId, () => generateRecommendations(workspaceId) as Promise<Record<string, unknown>>));

  revalidatePath("/");
  return results;
}
