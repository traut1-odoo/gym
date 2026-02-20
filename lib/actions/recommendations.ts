"use server";

import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { RecommendationStatus } from "@prisma/client";

async function verifyWorkspaceAccess(workspaceId: string, userId: string) {
  const membership = await prisma.workspaceMembership.findFirst({
    where: { workspaceId, userId },
  });
  if (!membership) throw new Error("Unauthorized");
}

export async function updateRecommendationStatus(
  recommendationId: string,
  status: RecommendationStatus
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) throw new Error("Not authenticated");

  const rec = await prisma.recommendation.findUnique({
    where: { id: recommendationId },
  });
  if (!rec) throw new Error("Not found");

  await verifyWorkspaceAccess(rec.workspaceId, session.user.id);

  const updateData: Record<string, unknown> = { status };
  if (status === "ACCEPTED") updateData.acceptedAt = new Date();
  if (status === "DISMISSED") updateData.dismissedAt = new Date();
  if (status === "COMPLETED") updateData.completedAt = new Date();

  await prisma.recommendation.update({
    where: { id: recommendationId },
    data: updateData,
  });

  revalidatePath("/dashboard");
  revalidatePath("/marketing");
  return { success: true };
}

export async function getRecommendations(workspaceId: string) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) throw new Error("Not authenticated");
  await verifyWorkspaceAccess(workspaceId, session.user.id);

  return prisma.recommendation.findMany({
    where: {
      workspaceId,
      status: { in: ["NEW", "ACCEPTED", "IN_PROGRESS"] },
    },
    orderBy: [{ impact: "desc" }, { createdAt: "desc" }],
  });
}
