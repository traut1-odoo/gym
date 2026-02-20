import type { 
  Workspace, WorkspaceMembership, User, GymMember, GymSubscription,
  PaymentEvent, AttendanceEvent, Review, SocialMetric, MetricSnapshot,
  RiskScore, Recommendation, AutomationRule, AutomationRun, JobRun
} from "@prisma/client";

export type WorkspaceWithMembers = Workspace & {
  memberships: (WorkspaceMembership & { user: User })[];
};

export type GymMemberWithRisk = GymMember & {
  riskScores: RiskScore[];
  subscriptions: GymSubscription[];
};

export type DashboardData = {
  workspace: Workspace;
  snapshot: MetricSnapshot | null;
  previousSnapshot: MetricSnapshot | null;
  atRiskCount: number;
  recentRecommendations: Recommendation[];
  recentPayments: PaymentEvent[];
};

export type RevenueChartData = {
  month: string;
  mrr: number;
  revenue: number;
  members: number;
  churnRate: number;
};

export type AttendanceHeatmapData = {
  day: string;
  hour: number;
  count: number;
};

export type NavItem = {
  title: string;
  href: string;
  icon: string;
  badge?: number;
};

export type SessionUser = {
  id: string;
  name?: string | null;
  email?: string | null;
  image?: string | null;
};

declare module "next-auth" {
  interface Session {
    user: SessionUser;
  }
}
