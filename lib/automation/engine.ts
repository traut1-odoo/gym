import prisma from "@/lib/prisma";
import { AutomationTrigger, RunStatus } from "@prisma/client";
import { subDays } from "date-fns";

export interface AutomationAction {
  type: "SEND_EMAIL" | "SEND_SMS" | "CREATE_TASK" | "CREATE_RECOMMENDATION" | "TAG_MEMBER";
  config: Record<string, string>;
}

export interface AutomationCondition {
  field: string;
  operator: "gt" | "lt" | "gte" | "lte" | "eq" | "contains";
  value: string | number;
}

async function sendMockEmail(to: string, subject: string, body: string, isDryRun: boolean): Promise<boolean> {
  if (isDryRun) {
    console.log(`[DRY RUN] Email to ${to}: ${subject}`);
    return true;
  }

  // Real implementation would use Resend here
  if (process.env.RESEND_API_KEY) {
    try {
      const { Resend } = await import("resend");
      const resend = new Resend(process.env.RESEND_API_KEY);
      await resend.emails.send({
        from: process.env.RESEND_FROM_EMAIL || "noreply@gymrevenueos.com",
        to,
        subject,
        html: body,
      });
      return true;
    } catch {
      return false;
    }
  }

  console.log(`[MOCK EMAIL] To: ${to} | Subject: ${subject}`);
  return true;
}

async function sendMockSMS(to: string, body: string, isDryRun: boolean): Promise<boolean> {
  if (isDryRun) {
    console.log(`[DRY RUN] SMS to ${to}: ${body}`);
    return true;
  }

  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
    try {
      const twilio = require("twilio");
      const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
      await client.messages.create({
        body,
        from: process.env.TWILIO_FROM_NUMBER,
        to,
      });
      return true;
    } catch {
      return false;
    }
  }

  console.log(`[MOCK SMS] To: ${to} | Body: ${body}`);
  return true;
}

function evaluateCondition(value: number | string, condition: AutomationCondition): boolean {
  const condValue = typeof condition.value === "string"
    ? parseFloat(condition.value) || condition.value
    : condition.value;

  switch (condition.operator) {
    case "gt": return Number(value) > Number(condValue);
    case "lt": return Number(value) < Number(condValue);
    case "gte": return Number(value) >= Number(condValue);
    case "lte": return Number(value) <= Number(condValue);
    case "eq": return value === condValue;
    case "contains": return String(value).includes(String(condValue));
    default: return false;
  }
}

export async function runAutomationRule(
  ruleId: string,
  workspaceId: string,
  manualTrigger = false
): Promise<{ success: boolean; log: string[]; affected: number }> {
  const rule = await prisma.automationRule.findFirst({
    where: { id: ruleId, workspaceId },
  });

  if (!rule || (!rule.enabled && !manualTrigger)) {
    return { success: false, log: ["Rule not found or disabled"], affected: 0 };
  }

  const log: string[] = [];
  let affected = 0;

  // Create run record
  const run = await prisma.automationRun.create({
    data: {
      workspaceId,
      ruleId,
      status: "RUNNING",
      trigger: manualTrigger ? "MANUAL" : rule.trigger,
      isDryRun: rule.dryRun,
    },
  });

  try {
    log.push(`Starting automation: ${rule.name}`);
    log.push(`Mode: ${rule.dryRun ? "DRY RUN" : "LIVE"}`);

    const conditions = rule.conditions as AutomationCondition[];
    const actions = rule.actions as AutomationAction[];

    // Find eligible members based on trigger
    let eligibleMembers: any[] = [];

    switch (rule.trigger) {
      case "RISK_SCORE_HIGH": {
        const riskScores = await prisma.riskScore.findMany({
          where: { workspaceId, level: { in: ["HIGH", "CRITICAL"] } },
          include: { gymMember: true },
        });

        eligibleMembers = riskScores
          .filter((r) => {
            return conditions.every((c) =>
              c.field === "score" ? evaluateCondition(r.score, c) : true
            );
          })
          .map((r) => r.gymMember);
        break;
      }

      case "PAYMENT_FAILED": {
        const failed = await prisma.paymentEvent.findMany({
          where: {
            workspaceId,
            status: "FAILED",
            createdAt: { gte: subDays(new Date(), 7) },
          },
          include: { gymMember: true },
        });
        eligibleMembers = failed
          .filter((e) => e.gymMember)
          .map((e) => e.gymMember!);
        break;
      }

      case "MEMBER_INACTIVE": {
        const inactive = await prisma.gymMember.findMany({
          where: {
            workspaceId,
            status: "ACTIVE",
            attendanceEvents: {
              none: {
                attendedAt: { gte: subDays(new Date(), 14) },
              },
            },
          },
        });
        eligibleMembers = inactive;
        break;
      }

      case "SUBSCRIPTION_CANCELED": {
        const canceled = await prisma.gymSubscription.findMany({
          where: {
            workspaceId,
            cancelAtPeriodEnd: true,
          },
          include: { gymMember: true },
        });
        eligibleMembers = canceled.map((s) => s.gymMember);
        break;
      }

      default:
        eligibleMembers = [];
    }

    log.push(`Found ${eligibleMembers.length} eligible members`);

    // Execute actions for each member
    for (const member of eligibleMembers.slice(0, 50)) {
      // Safety limit
      for (const action of actions) {
        switch (action.type) {
          case "SEND_EMAIL": {
            const subject =
              action.config.subject?.replace("{{name}}", member.name) ||
              `Message from ${rule.name}`;
            const body =
              action.config.body?.replace("{{name}}", member.name) || "";

            if (member.email) {
              const sent = await sendMockEmail(
                member.email,
                subject,
                body,
                rule.dryRun
              );
              if (sent) {
                log.push(`✓ Email sent to ${member.name} <${member.email}>`);
                affected++;
              }
            }
            break;
          }

          case "SEND_SMS": {
            const body =
              action.config.body?.replace("{{name}}", member.name) || "";
            if (member.phone) {
              const sent = await sendMockSMS(member.phone, body, rule.dryRun);
              if (sent) {
                log.push(`✓ SMS sent to ${member.name} (${member.phone})`);
                affected++;
              }
            } else {
              log.push(`⚠ No phone for ${member.name}, skipping SMS`);
            }
            break;
          }

          case "TAG_MEMBER": {
            if (!rule.dryRun) {
              const tag = action.config.tag || "automation-tagged";
              await prisma.gymMember.update({
                where: { id: member.id },
                data: {
                  tags: { push: tag },
                },
              });
            }
            log.push(`✓ Tagged ${member.name} with "${action.config.tag}"`);
            break;
          }
        }
      }
    }

    // Update run
    await prisma.automationRun.update({
      where: { id: run.id },
      data: {
        status: "COMPLETED",
        affectedMembers: affected,
        actionsExecuted: affected * actions.length,
        log,
        completedAt: new Date(),
      },
    });

    // Update rule stats
    await prisma.automationRule.update({
      where: { id: ruleId },
      data: {
        lastRunAt: new Date(),
        runCount: { increment: 1 },
      },
    });

    log.push(`\nCompleted. ${affected} members affected.`);
    return { success: true, log, affected };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    log.push(`ERROR: ${error}`);

    await prisma.automationRun.update({
      where: { id: run.id },
      data: {
        status: "FAILED",
        error,
        log,
        completedAt: new Date(),
      },
    });

    return { success: false, log, affected };
  }
}

export async function runAllAutomations(workspaceId: string): Promise<void> {
  const rules = await prisma.automationRule.findMany({
    where: { workspaceId, enabled: true },
  });

  for (const rule of rules) {
    await runAutomationRule(rule.id, workspaceId);
  }
}
