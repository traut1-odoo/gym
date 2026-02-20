"use server";

import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { AutomationTrigger } from "@prisma/client";
import { z } from "zod";

async function verifyWorkspaceAccess(workspaceId: string, userId: string) {
  const membership = await prisma.workspaceMembership.findFirst({
    where: { workspaceId, userId, role: { in: ["OWNER", "ADMIN"] } },
  });
  if (!membership) throw new Error("Unauthorized");
}

const createRuleSchema = z.object({
  name: z.string().min(2).max(100),
  description: z.string().optional(),
  trigger: z.nativeEnum(AutomationTrigger),
  conditions: z.array(
    z.object({
      field: z.string(),
      operator: z.enum(["gt", "lt", "gte", "lte", "eq", "contains"]),
      value: z.union([z.string(), z.number()]),
    })
  ),
  actions: z.array(
    z.object({
      type: z.enum(["SEND_EMAIL", "SEND_SMS", "CREATE_TASK", "TAG_MEMBER"]),
      config: z.record(z.string()),
    })
  ),
  dryRun: z.boolean().default(true),
});

export async function createAutomationRule(
  workspaceId: string,
  data: z.infer<typeof createRuleSchema>
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) throw new Error("Not authenticated");
  await verifyWorkspaceAccess(workspaceId, session.user.id);

  const validated = createRuleSchema.parse(data);

  const rule = await prisma.automationRule.create({
    data: {
      workspaceId,
      ...validated,
    },
  });

  revalidatePath("/automations");
  return { rule };
}

export async function toggleAutomationRule(ruleId: string, enabled: boolean) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) throw new Error("Not authenticated");

  const rule = await prisma.automationRule.findUnique({ where: { id: ruleId } });
  if (!rule) throw new Error("Not found");

  await verifyWorkspaceAccess(rule.workspaceId, session.user.id);

  await prisma.automationRule.update({
    where: { id: ruleId },
    data: { enabled },
  });

  revalidatePath("/automations");
  return { success: true };
}

export async function deleteAutomationRule(ruleId: string) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) throw new Error("Not authenticated");

  const rule = await prisma.automationRule.findUnique({ where: { id: ruleId } });
  if (!rule) throw new Error("Not found");

  await verifyWorkspaceAccess(rule.workspaceId, session.user.id);

  await prisma.automationRule.delete({ where: { id: ruleId } });

  revalidatePath("/automations");
  return { success: true };
}

export async function runAutomation(ruleId: string) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) throw new Error("Not authenticated");

  const rule = await prisma.automationRule.findUnique({ where: { id: ruleId } });
  if (!rule) throw new Error("Not found");

  await verifyWorkspaceAccess(rule.workspaceId, session.user.id);

  const { runAutomationRule } = await import("@/lib/automation/engine");
  const result = await runAutomationRule(ruleId, rule.workspaceId, true);

  revalidatePath("/automations");
  return result;
}
