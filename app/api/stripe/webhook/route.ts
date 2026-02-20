import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handleStripeWebhook } from "@/lib/ingestion/stripe-ingestion";

export async function POST(req: NextRequest) {
  const payload = await req.text();
  const signature = req.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json({ error: "No signature" }, { status: 400 });
  }

  try {
    // Find workspace by webhook - in production you'd use Stripe Connect
    // For MVP, we use the default workspace
    const workspace = await prisma.workspace.findFirst({
      where: { stripeConnected: true },
    });

    const event = await handleStripeWebhook(
      payload,
      signature,
      workspace?.id
    );

    return NextResponse.json({ received: true, type: event.type });
  } catch (err) {
    console.error("Webhook error:", err);
    return NextResponse.json(
      { error: "Webhook handler failed" },
      { status: 400 }
    );
  }
}
