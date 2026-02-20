import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { Sidebar } from "@/components/layout/Sidebar";
import { Header } from "@/components/layout/Header";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    redirect("/login");
  }

  // Get user's workspaces
  const memberships = await prisma.workspaceMembership.findMany({
    where: { userId: session.user.id },
    include: { workspace: true },
    orderBy: { createdAt: "asc" },
  });

  if (memberships.length === 0) {
    redirect("/onboarding");
  }

  const workspace = memberships[0].workspace;

  // Get at-risk count for badge
  const atRiskCount = await prisma.riskScore.count({
    where: {
      workspaceId: workspace.id,
      level: { in: ["HIGH", "CRITICAL"] },
    },
  });

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      <Sidebar workspaceName={workspace.name} atRiskCount={atRiskCount} />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Header workspaceName={workspace.name} />
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
