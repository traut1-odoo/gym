import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { IntegrationCard } from "@/components/integrations/IntegrationCard";
import { StripeConnectForm } from "@/components/integrations/StripeConnectForm";
import { OdooConnectForm } from "@/components/integrations/OdooConnectForm";
import { CheckCircle, Plug } from "lucide-react";

async function getWorkspace(userId: string) {
  const m = await prisma.workspaceMembership.findFirst({
    where: { userId },
    include: { workspace: true },
  });
  return m?.workspace;
}

export default async function IntegrationsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");
  const workspace = await getWorkspace(session.user.id);
  if (!workspace) redirect("/onboarding");

  const INTEGRATIONS = [
    {
      id: "booking",
      name: "Booking System",
      description: "Sync class bookings and attendance from your booking platform.",
      logo: "📅",
      connected: workspace.bookingConnected,
      field: "bookingConnected" as const,
      comingSoon: false,
      details: "Supports Mindbody, Pike13, Zen Planner, and more.",
    },
    {
      id: "reviews",
      name: "Google Reviews",
      description: "Pull Google Business reviews with automated sentiment analysis.",
      logo: "⭐",
      connected: workspace.reviewsConnected,
      field: "reviewsConnected" as const,
      comingSoon: false,
      details: "Automatically responds to negative reviews with suggested templates.",
    },
    {
      id: "instagram",
      name: "Instagram",
      description: "Track followers, engagement, and content performance.",
      logo: "📸",
      connected: workspace.instagramConnected,
      field: "instagramConnected" as const,
      comingSoon: false,
      details: "Monitors reach, impressions, and follower growth.",
    },
  ];

  const connectedCount =
    INTEGRATIONS.filter((i) => i.connected).length +
    (workspace.stripeConnected ? 1 : 0) +
    (workspace.odooConnected ? 1 : 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Integrations</h1>
          <p className="text-sm text-gray-500">
            Connect your tools to power the intelligence dashboard
          </p>
        </div>
        <Badge className="bg-violet-100 text-violet-800 border-violet-200" variant="outline">
          <CheckCircle className="mr-1 h-3 w-3" />
          {connectedCount} / {INTEGRATIONS.length + 2} connected
        </Badge>
      </div>

      {/* Stripe - Real Integration */}
      <div>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-400">
          Payment Processor
        </h2>
        <StripeConnectForm workspace={workspace} />
      </div>

      {/* Odoo ERP */}
      <div>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-400">
          ERP / Management System
        </h2>
        <OdooConnectForm workspace={workspace} />
      </div>

      {/* Mock Integrations */}
      <div>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-400">
          Business Integrations
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {INTEGRATIONS.map((integration) => (
            <IntegrationCard
              key={integration.id}
              integration={integration}
              workspaceId={workspace.id}
            />
          ))}
        </div>
      </div>

      {/* Coming Soon */}
      <div>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-400">
          Coming Soon
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[
            { name: "Mindbody", logo: "💪", desc: "Direct Mindbody API integration" },
            { name: "Mailchimp", logo: "🐒", desc: "Email marketing automation" },
            { name: "Zapier", logo: "⚡", desc: "Connect 5,000+ apps" },
          ].map((item) => (
            <Card key={item.name} className="opacity-60">
              <CardContent className="p-6">
                <div className="flex items-center gap-4">
                  <div className="text-3xl">{item.logo}</div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-gray-700">{item.name}</span>
                      <Badge variant="secondary" className="text-xs">Soon</Badge>
                    </div>
                    <p className="text-xs text-gray-400 mt-0.5">{item.desc}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Webhook Info */}
      <Card className="border-blue-200 bg-blue-50">
        <CardHeader>
          <CardTitle className="text-sm text-blue-900">Stripe Webhook Setup</CardTitle>
          <CardDescription className="text-blue-700">
            For real-time payment events, set up your Stripe webhook endpoint.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-blue-800">
          <p className="mb-2 font-mono text-xs bg-blue-100 rounded p-2">
            POST {process.env.NEXT_PUBLIC_APP_URL || "https://yourdomain.com"}/api/stripe/webhook
          </p>
          <p className="text-xs text-blue-600">
            Listen for: <code>invoice.payment_succeeded</code>, <code>invoice.payment_failed</code>,{" "}
            <code>customer.subscription.deleted</code>
          </p>
          <p className="mt-2 text-xs text-blue-600">
            For local testing: <code>stripe listen --forward-to localhost:3000/api/stripe/webhook</code>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
