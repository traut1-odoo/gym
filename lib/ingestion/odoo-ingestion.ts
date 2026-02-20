/**
 * Odoo → Gym Revenue OS data sync.
 *
 * Syncs from three Odoo sources:
 *  1. res.partner          → GymMember
 *  2. membership lines     → GymSubscription  (tries membership.membership_line, then sale.subscription)
 *  3. account.move         → PaymentEvent     (posted customer invoices)
 */

import prisma from "@/lib/prisma";
import { OdooClient, OdooRecord, odooField, odooFieldOr, odooM2oId } from "@/lib/odoo/client";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface OdooSyncResult {
  members: number;
  subscriptions: number;
  payments: number;
  errors: string[];
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function parseOdooDate(val: unknown): Date | null {
  if (!val || val === false) return null;
  const d = new Date(String(val));
  return isNaN(d.getTime()) ? null : d;
}

function buildPartnerEmailMap(partners: OdooRecord[]): Map<number, string> {
  const map = new Map<number, string>();
  for (const p of partners) {
    const email = odooField(p, "email");
    if (email && p.id) {
      map.set(Number(p.id), email.toLowerCase().trim());
    }
  }
  return map;
}

// ─── Main sync ────────────────────────────────────────────────────────────────

export async function syncOdooData(workspaceId: string): Promise<OdooSyncResult> {
  const workspace = await prisma.workspace.findUnique({ where: { id: workspaceId } });

  if (!workspace?.odooConnected || !workspace.odooUrl) {
    throw new Error("Odoo is not connected for this workspace");
  }

  const client = new OdooClient({
    url: workspace.odooUrl,
    database: workspace.odooDatabase ?? "",
    username: workspace.odooUsername ?? "",
    apiKey: workspace.odooApiKey ?? "",
  });

  await client.authenticate();

  const errors: string[] = [];
  let memberCount = 0;
  let subCount = 0;
  let paymentCount = 0;

  // ── 1. Fetch all active customer contacts ─────────────────────────────────
  let partners: OdooRecord[] = [];
  try {
    partners = await client.searchRead(
      "res.partner",
      [
        ["customer_rank", ">", 0],
        ["active", "=", true],
        ["email", "!=", false],
      ],
      ["id", "name", "email", "phone", "mobile", "create_date"],
      { limit: 1000 }
    );
  } catch (err) {
    errors.push(`Partners fetch error: ${err instanceof Error ? err.message : String(err)}`);
    return { members: 0, subscriptions: 0, payments: 0, errors };
  }

  const partnerEmailMap = buildPartnerEmailMap(partners);

  // ── 2. Upsert GymMembers ──────────────────────────────────────────────────
  for (const partner of partners) {
    const email = odooField(partner, "email").toLowerCase().trim();
    if (!email) continue;

    const name =
      odooField(partner, "name") || email.split("@")[0];
    const phone = odooFieldOr(partner, "phone", "mobile") || null;
    const joinedAt = parseOdooDate(partner.create_date) ?? new Date();

    try {
      await prisma.gymMember.upsert({
        where: { workspaceId_email: { workspaceId, email } },
        create: {
          workspaceId,
          email,
          name,
          phone,
          status: "ACTIVE",
          joinedAt,
        },
        update: {
          name,
          ...(phone ? { phone } : {}),
        },
      });
      memberCount++;
    } catch (err) {
      errors.push(`Member upsert (${email}): ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // ── 3. Sync subscriptions ─────────────────────────────────────────────────
  const currency = workspace.currency ?? "usd";

  const hasMembershipModule = await client.hasModel("membership.membership_line");
  const hasSaleSubscription = await client.hasModel("sale.subscription");

  if (hasMembershipModule) {
    // Odoo Membership module (simpler, purpose-built)
    try {
      const lines = await client.searchRead(
        "membership.membership_line",
        [["state", "in", ["paid", "invoiced", "free"]]],
        [
          "partner_id",
          "membership_id",
          "membership_start",
          "membership_stop",
          "state",
          "member_price",
        ],
        { limit: 1000 }
      );

      for (const line of lines) {
        const partnerId = odooM2oId(line, "partner_id");
        const email = partnerId ? partnerEmailMap.get(partnerId) : undefined;
        if (!email) continue;

        const member = await prisma.gymMember.findUnique({
          where: { workspaceId_email: { workspaceId, email } },
        });
        if (!member) continue;

        const planName =
          Array.isArray(line.membership_id)
            ? String(line.membership_id[1])
            : "Standard Membership";
        const amount =
          typeof line.member_price === "number" ? line.member_price : 0;
        const periodStart = parseOdooDate(line.membership_start) ?? new Date();
        const periodEnd =
          parseOdooDate(line.membership_stop) ??
          new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
        const status =
          line.state === "paid" || line.state === "free" ? "ACTIVE" : "PAST_DUE";

        const existing = await prisma.gymSubscription.findFirst({
          where: { workspaceId, gymMemberId: member.id, planName },
        });

        if (!existing) {
          await prisma.gymSubscription.create({
            data: {
              workspaceId,
              gymMemberId: member.id,
              planName,
              amount,
              currency,
              interval: "MONTHLY",
              status: status as "ACTIVE" | "PAST_DUE",
              currentPeriodStart: periodStart,
              currentPeriodEnd: periodEnd,
            },
          });
          subCount++;
        }
      }
    } catch (err) {
      errors.push(
        `Membership lines sync error: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  } else if (hasSaleSubscription) {
    // Odoo Subscriptions module
    try {
      const subs = await client.searchRead(
        "sale.subscription",
        [["in_progress", "=", true]],
        ["partner_id", "name", "recurring_monthly", "recurring_next_date", "stage_id"],
        { limit: 1000 }
      );

      for (const sub of subs) {
        const partnerId = odooM2oId(sub, "partner_id");
        const email = partnerId ? partnerEmailMap.get(partnerId) : undefined;
        if (!email) continue;

        const member = await prisma.gymMember.findUnique({
          where: { workspaceId_email: { workspaceId, email } },
        });
        if (!member) continue;

        const planName = odooField(sub, "name") || "Standard Membership";
        const amount =
          typeof sub.recurring_monthly === "number" ? sub.recurring_monthly : 0;
        const nextDate = parseOdooDate(sub.recurring_next_date);

        const existing = await prisma.gymSubscription.findFirst({
          where: { workspaceId, gymMemberId: member.id },
        });

        if (!existing) {
          const now = new Date();
          await prisma.gymSubscription.create({
            data: {
              workspaceId,
              gymMemberId: member.id,
              planName,
              amount,
              currency,
              interval: "MONTHLY",
              status: "ACTIVE",
              currentPeriodStart: now,
              currentPeriodEnd:
                nextDate ?? new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
            },
          });
          subCount++;
        }
      }
    } catch (err) {
      errors.push(
        `Sale subscriptions sync error: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }

  // ── 4. Sync invoices → PaymentEvents ─────────────────────────────────────
  try {
    const invoices = await client.searchRead(
      "account.move",
      [
        ["move_type", "=", "out_invoice"],
        ["state", "=", "posted"],
      ],
      [
        "id",
        "name",
        "partner_id",
        "amount_total",
        "payment_state",
        "invoice_date",
        "currency_id",
      ],
      { limit: 1000 }
    );

    for (const inv of invoices) {
      const partnerId = odooM2oId(inv, "partner_id");
      const email = partnerId ? partnerEmailMap.get(partnerId) : undefined;

      const amount =
        typeof inv.amount_total === "number" ? inv.amount_total : 0;
      if (amount <= 0) continue;

      const invName = odooField(inv, "name");
      const invDate = parseOdooDate(inv.invoice_date);
      const paid = inv.payment_state === "paid";

      const status = paid
        ? ("SUCCEEDED" as const)
        : inv.payment_state === "partial"
        ? ("PENDING" as const)
        : ("PENDING" as const);

      // Deduplicate by description (invoice number from Odoo)
      const existing = await prisma.paymentEvent.findFirst({
        where: { workspaceId, description: invName },
      });
      if (existing) continue;

      const member = email
        ? await prisma.gymMember.findUnique({
            where: { workspaceId_email: { workspaceId, email } },
          })
        : null;

      await prisma.paymentEvent.create({
        data: {
          workspaceId,
          gymMemberId: member?.id ?? null,
          amount,
          currency,
          status,
          description: invName || `Odoo Invoice ${inv.id}`,
          paidAt: paid ? (invDate ?? new Date()) : null,
          createdAt: invDate ?? new Date(),
        },
      });
      paymentCount++;
    }
  } catch (err) {
    errors.push(
      `Invoices sync error: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  return { members: memberCount, subscriptions: subCount, payments: paymentCount, errors };
}
