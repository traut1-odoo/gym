import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { WorkspaceSettingsForm } from "@/components/settings/WorkspaceSettingsForm";
import { TeamMembers } from "@/components/settings/TeamMembers";

async function getWorkspaceData(userId: string) {
  const membership = await prisma.workspaceMembership.findFirst({
    where: { userId },
    include: {
      workspace: {
        include: {
          memberships: {
            include: { user: true },
          },
        },
      },
    },
  });
  return membership;
}

export default async function SettingsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");

  const membership = await getWorkspaceData(session.user.id);
  if (!membership) redirect("/onboarding");

  const { workspace, role } = membership;
  const isAdmin = role === "OWNER" || role === "ADMIN";

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-sm text-gray-500">
          Manage your workspace and team settings
        </p>
      </div>

      {/* Workspace Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Workspace Settings</CardTitle>
          <CardDescription>Configure your gym&apos;s profile and preferences</CardDescription>
        </CardHeader>
        <CardContent>
          <WorkspaceSettingsForm workspace={workspace} canEdit={isAdmin} />
        </CardContent>
      </Card>

      {/* Team Members */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Team Members</CardTitle>
          <CardDescription>People who have access to this workspace</CardDescription>
        </CardHeader>
        <CardContent>
          <TeamMembers
            members={workspace.memberships}
            currentUserId={session.user.id}
            isOwner={role === "OWNER"}
          />
        </CardContent>
      </Card>

      {/* Workspace Info */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Workspace Info</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {[
            { label: "Workspace ID", value: workspace.id },
            { label: "Slug", value: workspace.slug },
            { label: "Timezone", value: workspace.timezone },
            { label: "Currency", value: workspace.currency.toUpperCase() },
            { label: "Your role", value: <Badge variant={role === "OWNER" ? "default" : "secondary"}>{role}</Badge> },
          ].map((item) => (
            <div key={item.label} className="flex items-center justify-between py-1 border-b last:border-0">
              <span className="text-sm text-gray-500">{item.label}</span>
              <span className="text-sm font-medium text-gray-900 font-mono">{item.value}</span>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Danger Zone */}
      {role === "OWNER" && (
        <Card className="border-red-200">
          <CardHeader>
            <CardTitle className="text-base text-red-600">Danger Zone</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-600 mb-4">
              These actions are permanent and cannot be undone.
            </p>
            <div className="flex items-center justify-between rounded-lg border border-red-200 p-4">
              <div>
                <div className="text-sm font-medium text-gray-900">Delete workspace</div>
                <div className="text-xs text-gray-400">Remove all data, members, and integrations</div>
              </div>
              <button
                className="rounded-md border border-red-300 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 transition-colors"
                onClick={() => alert("Contact support to delete your workspace")}
              >
                Delete workspace
              </button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
