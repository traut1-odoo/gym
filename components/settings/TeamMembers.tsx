"use client";

import type { WorkspaceMembership, User } from "@prisma/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { getInitials } from "@/lib/utils";
import { format } from "date-fns";

type MembershipWithUser = WorkspaceMembership & { user: User };

interface TeamMembersProps {
  members: MembershipWithUser[];
  currentUserId: string;
  isOwner: boolean;
}

const ROLE_COLORS: Record<string, string> = {
  OWNER: "bg-violet-100 text-violet-800 border-violet-200",
  ADMIN: "bg-blue-100 text-blue-800 border-blue-200",
  MEMBER: "bg-gray-100 text-gray-700 border-gray-200",
};

export function TeamMembers({ members, currentUserId, isOwner }: TeamMembersProps) {
  return (
    <div className="space-y-3">
      {members.map((membership) => (
        <div
          key={membership.id}
          className="flex items-center justify-between rounded-lg border p-3"
        >
          <div className="flex items-center gap-3">
            <Avatar className="h-9 w-9">
              <AvatarImage src={membership.user.image || ""} />
              <AvatarFallback className="bg-violet-100 text-violet-700 text-xs font-medium">
                {getInitials(membership.user.name || membership.user.email || "?")}
              </AvatarFallback>
            </Avatar>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-gray-900">
                  {membership.user.name || "Unnamed User"}
                </span>
                {membership.userId === currentUserId && (
                  <Badge variant="outline" className="text-[10px] px-1">you</Badge>
                )}
              </div>
              <div className="text-xs text-gray-400">{membership.user.email}</div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-gray-400">
              Joined {format(new Date(membership.createdAt), "MMM yyyy")}
            </span>
            <Badge
              variant="outline"
              className={`text-xs ${ROLE_COLORS[membership.role] || ROLE_COLORS.MEMBER}`}
            >
              {membership.role}
            </Badge>
          </div>
        </div>
      ))}

      {members.length === 0 && (
        <p className="text-sm text-gray-400 text-center py-4">No team members yet</p>
      )}

      <div className="rounded-lg border border-dashed border-gray-200 p-4 text-center">
        <p className="text-sm text-gray-400">
          Invite team members by sharing your workspace link
        </p>
      </div>
    </div>
  );
}
