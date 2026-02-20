import prisma from "@/lib/prisma";
import { getWorkspaceStripe, getStripe } from "@/lib/stripe";
import { PaymentStatus, SubscriptionStatus, BillingInterval } from "@prisma/client";

function mapSubscriptionStatus(status: string): SubscriptionStatus {
  const map: Record<string, SubscriptionStatus> = {
    active: "ACTIVE",
    past_due: "PAST_DUE",
    canceled: "CANCELED",
    unpaid: "UNPAID",
    trialing: "TRIALING",
    paused: "PAUSED",
  };
  return map[status] ?? "ACTIVE";
}

function mapInterval(interval: string): BillingInterval {
  if (interval === "year") return "ANNUAL";
  if (interval === "week" || interval === "day") return "MONTHLY";
  return "MONTHLY";
}

export async function syncStripeWorkspace(workspaceId: string): Promise<{
  customers: number;
  subscriptions: number;
  invoices: number;
  errors: string[];
}> {
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
  });

  if (!workspace || !workspace.stripeConnected) {
    throw new Error("Stripe not connected for this workspace");
  }

  const stripe = workspace.stripeApiKey
    ? getWorkspaceStripe(workspace.stripeApiKey)
    : getStripe();

  const errors: string[] = [];
  let customerCount = 0;
  let subCount = 0;
  let invoiceCount = 0;

  // Sync customers
  try {
    const customers = await stripe.customers.list({ limit: 100 });
    for (const customer of customers.data) {
      if (!customer.email) continue;

      const member = await prisma.gymMember.upsert({
        where: {
          workspaceId_email: {
            workspaceId,
            email: customer.email,
          },
        },
        create: {
          workspaceId,
          email: customer.email,
          name: customer.name || customer.email.split("@")[0],
          phone: customer.phone || null,
          stripeCustomerId: customer.id,
        },
        update: {
          name: customer.name || undefined,
          phone: customer.phone || undefined,
          stripeCustomerId: customer.id,
        },
      });
      customerCount++;

      // Sync subscriptions for this customer
      const subs = await stripe.subscriptions.list({
        customer: customer.id,
        limit: 10,
      });

      for (const sub of subs.data) {
        const price = sub.items.data[0]?.price;
        await prisma.gymSubscription.upsert({
          where: { stripeSubscriptionId: sub.id },
          create: {
            workspaceId,
            gymMemberId: member.id,
            stripeSubscriptionId: sub.id,
            stripePriceId: price?.id,
            stripeProductId: price?.product as string,
            planName: (price?.nickname || price?.product as string || "Unknown Plan"),
            amount: (price?.unit_amount || 0) / 100,
            currency: sub.currency,
            interval: mapInterval(price?.recurring?.interval || "month"),
            status: mapSubscriptionStatus(sub.status),
            currentPeriodStart: new Date(sub.current_period_start * 1000),
            currentPeriodEnd: new Date(sub.current_period_end * 1000),
            cancelAtPeriodEnd: sub.cancel_at_period_end,
            canceledAt: sub.canceled_at ? new Date(sub.canceled_at * 1000) : null,
            trialEnd: sub.trial_end ? new Date(sub.trial_end * 1000) : null,
          },
          update: {
            status: mapSubscriptionStatus(sub.status),
            currentPeriodStart: new Date(sub.current_period_start * 1000),
            currentPeriodEnd: new Date(sub.current_period_end * 1000),
            cancelAtPeriodEnd: sub.cancel_at_period_end,
            canceledAt: sub.canceled_at ? new Date(sub.canceled_at * 1000) : null,
          },
        });
        subCount++;
      }

      // Sync invoices
      const invoices = await stripe.invoices.list({
        customer: customer.id,
        limit: 20,
      });

      for (const invoice of invoices.data) {
        if (!invoice.id) continue;
        const status: PaymentStatus =
          invoice.status === "paid"
            ? "SUCCEEDED"
            : invoice.status === "uncollectible" || invoice.status === "void"
            ? "FAILED"
            : "PENDING";

        await prisma.paymentEvent.upsert({
          where: { stripeInvoiceId: invoice.id },
          create: {
            workspaceId,
            gymMemberId: member.id,
            stripeInvoiceId: invoice.id,
            amount: invoice.amount_paid / 100,
            currency: invoice.currency,
            status,
            description: invoice.description || `Invoice ${invoice.number}`,
            paidAt: invoice.status_transitions?.paid_at
              ? new Date(invoice.status_transitions.paid_at * 1000)
              : null,
          },
          update: {
            status,
            amount: invoice.amount_paid / 100,
          },
        });
        invoiceCount++;
      }
    }
  } catch (err) {
    errors.push(`Error syncing Stripe: ${err instanceof Error ? err.message : String(err)}`);
  }

  return { customers: customerCount, subscriptions: subCount, invoices: invoiceCount, errors };
}

export async function handleStripeWebhook(
  payload: string,
  signature: string,
  workspaceId?: string
) {
  const stripe = getStripe();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) throw new Error("STRIPE_WEBHOOK_SECRET not configured");

  const event = stripe.webhooks.constructEvent(payload, signature, webhookSecret);

  switch (event.type) {
    case "invoice.payment_succeeded": {
      const invoice = event.data.object as any;
      const customer = await stripe.customers.retrieve(invoice.customer) as any;
      if (customer.email && workspaceId) {
        const member = await prisma.gymMember.findFirst({
          where: { workspaceId, email: customer.email },
        });
        if (member) {
          await prisma.paymentEvent.upsert({
            where: { stripeInvoiceId: invoice.id },
            create: {
              workspaceId,
              gymMemberId: member.id,
              stripeInvoiceId: invoice.id,
              amount: invoice.amount_paid / 100,
              currency: invoice.currency,
              status: "SUCCEEDED",
              paidAt: new Date(),
            },
            update: { status: "SUCCEEDED", paidAt: new Date() },
          });
        }
      }
      break;
    }
    case "invoice.payment_failed": {
      const invoice = event.data.object as any;
      const customer = await stripe.customers.retrieve(invoice.customer) as any;
      if (customer.email && workspaceId) {
        const member = await prisma.gymMember.findFirst({
          where: { workspaceId, email: customer.email },
        });
        if (member) {
          await prisma.paymentEvent.upsert({
            where: { stripeInvoiceId: invoice.id },
            create: {
              workspaceId,
              gymMemberId: member.id,
              stripeInvoiceId: invoice.id,
              amount: invoice.amount_due / 100,
              currency: invoice.currency,
              status: "FAILED",
              failureReason: invoice.last_finalization_error?.message,
            },
            update: {
              status: "FAILED",
              failureReason: invoice.last_finalization_error?.message,
            },
          });
        }
      }
      break;
    }
    case "customer.subscription.deleted": {
      const sub = event.data.object as any;
      await prisma.gymSubscription.updateMany({
        where: { stripeSubscriptionId: sub.id },
        data: {
          status: "CANCELED",
          canceledAt: new Date(),
        },
      });
      break;
    }
  }

  return event;
}
