import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { format, formatDistanceToNow } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { JobRunButton } from "@/components/jobs/JobRunButton";
import { Briefcase, CheckCircle2, XCircle, Clock, RefreshCw } from "lucide-react";

async function getWorkspaceId(userId: string) {
  const m = await prisma.workspaceMembership.findFirst({ where: { userId } });
  return m?.workspaceId;
}

const JOB_DEFINITIONS = [
  {
    name: "booking-sync",
    label: "Booking Sync",
    description: "Sync attendance events from booking system",
    type: "BOOKING_SYNC",
    icon: "📅",
  },
  {
    name: "reviews-sync",
    label: "Reviews Sync",
    description: "Sync Google reviews with sentiment analysis",
    type: "REVIEWS_SYNC",
    icon: "⭐",
  },
  {
    name: "instagram-sync",
    label: "Instagram Sync",
    description: "Sync social metrics from Instagram",
    type: "INSTAGRAM_SYNC",
    icon: "📸",
  },
  {
    name: "metrics-compute",
    label: "Metrics Compute",
    description: "Recompute MRR, churn, attendance snapshots",
    type: "METRICS_COMPUTE",
    icon: "📊",
  },
  {
    name: "risk-compute",
    label: "Risk Scoring",
    description: "Recompute member churn risk scores",
    type: "RISK_COMPUTE",
    icon: "⚠️",
  },
  {
    name: "recommendations-generate",
    label: "Recommendations",
    description: "Generate new AI recommendations",
    type: "RECOMMENDATIONS_GENERATE",
    icon: "🎯",
  },
];

export default async function JobsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");
  const workspaceId = await getWorkspaceId(session.user.id);
  if (!workspaceId) redirect("/onboarding");

  const [jobHistory, lastRunByType] = await Promise.all([
    prisma.jobRun.findMany({
      where: { workspaceId },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    prisma.jobRun.groupBy({
      by: ["type"],
      where: { workspaceId },
      _max: { startedAt: true },
    }),
  ]);

  const lastRunMap = Object.fromEntries(
    lastRunByType.map((r) => [r.type, r._max.startedAt])
  );

  const getLastRun = (type: string) => {
    const date = lastRunMap[type];
    if (!date) return "Never";
    return formatDistanceToNow(new Date(date), { addSuffix: true });
  };

  const totalJobs = jobHistory.length;
  const successJobs = jobHistory.filter((j) => j.status === "COMPLETED").length;
  const failedJobs = jobHistory.filter((j) => j.status === "FAILED").length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Jobs & Ingestion</h1>
        <p className="text-sm text-gray-500">
          Data ingestion jobs, metrics computation, and job history
        </p>
      </div>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Total Runs", value: totalJobs, icon: Briefcase, color: "text-blue-600 bg-blue-50" },
          { label: "Successful", value: successJobs, icon: CheckCircle2, color: "text-emerald-600 bg-emerald-50" },
          { label: "Failed", value: failedJobs, icon: XCircle, color: "text-red-600 bg-red-50" },
        ].map((s) => (
          <Card key={s.label}>
            <CardContent className="p-6 flex items-center gap-4">
              <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${s.color}`}>
                <s.icon className="h-5 w-5" />
              </div>
              <div>
                <div className="text-xs font-medium uppercase tracking-wide text-gray-400">{s.label}</div>
                <div className="text-2xl font-bold text-gray-900">{s.value}</div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Job Runners */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Available Jobs</CardTitle>
          <CardDescription>Run individually or schedule via cron</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2">
            {JOB_DEFINITIONS.map((job) => (
              <div
                key={job.name}
                className="flex items-center justify-between rounded-lg border p-4"
              >
                <div className="flex items-center gap-3">
                  <div className="text-2xl">{job.icon}</div>
                  <div>
                    <div className="text-sm font-medium text-gray-900">{job.label}</div>
                    <div className="text-xs text-gray-400">{job.description}</div>
                    <div className="mt-0.5 flex items-center gap-1 text-xs text-gray-400">
                      <Clock className="h-3 w-3" />
                      Last run: {getLastRun(job.type)}
                    </div>
                  </div>
                </div>
                <JobRunButton jobName={job.name} workspaceId={workspaceId} />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Job History */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Job History</CardTitle>
          <CardDescription>Recent job runs and their outcomes</CardDescription>
        </CardHeader>
        <CardContent>
          {jobHistory.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Briefcase className="h-12 w-12 text-gray-200 mb-3" />
              <p className="text-sm text-gray-400">No jobs have been run yet</p>
            </div>
          ) : (
            <div className="space-y-2">
              {jobHistory.map((job) => (
                <div
                  key={job.id}
                  className="flex items-center justify-between rounded-lg border p-3 text-sm"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`h-2 w-2 rounded-full flex-shrink-0 ${
                        job.status === "COMPLETED" ? "bg-emerald-500" :
                        job.status === "FAILED" ? "bg-red-500" :
                        job.status === "RUNNING" ? "bg-blue-500 animate-pulse" :
                        "bg-gray-300"
                      }`}
                    />
                    <div>
                      <span className="font-medium text-gray-900">{job.name}</span>
                      <span className="ml-2 text-xs text-gray-400">
                        {format(new Date(job.createdAt), "MMM d, HH:mm:ss")}
                      </span>
                      {job.error && (
                        <div className="text-xs text-red-500 mt-0.5">{job.error}</div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {job.completedAt && (
                      <span className="text-xs text-gray-400">
                        {Math.round(
                          (new Date(job.completedAt).getTime() - new Date(job.startedAt).getTime()) / 1000
                        )}s
                      </span>
                    )}
                    <Badge
                      variant={
                        job.status === "COMPLETED" ? "success" :
                        job.status === "FAILED" ? "destructive" :
                        "outline"
                      }
                      className="text-xs"
                    >
                      {job.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
