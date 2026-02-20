import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { format, subDays, startOfWeek, eachDayOfInterval } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { AttendanceTrendChart } from "@/components/charts/AttendanceTrendChart";
import { Calendar, Users, TrendingUp, Clock } from "lucide-react";

async function getWorkspaceId(userId: string) {
  const m = await prisma.workspaceMembership.findFirst({ where: { userId } });
  return m?.workspaceId;
}

export default async function AttendancePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");
  const workspaceId = await getWorkspaceId(session.user.id);
  if (!workspaceId) redirect("/onboarding");

  const now = new Date();
  const thirtyDaysAgo = subDays(now, 30);
  const ninetyDaysAgo = subDays(now, 90);

  const [recentAttendance, classPopularity, topMembers, snapshot] = await Promise.all([
    prisma.attendanceEvent.groupBy({
      by: ["attendedAt"],
      where: { workspaceId, attendedAt: { gte: thirtyDaysAgo } },
      _count: true,
      orderBy: { attendedAt: "asc" },
    }),
    prisma.attendanceEvent.groupBy({
      by: ["className"],
      where: { workspaceId, attendedAt: { gte: ninetyDaysAgo } },
      _count: true,
      orderBy: { _count: { className: "desc" } },
      take: 8,
    }),
    prisma.attendanceEvent.groupBy({
      by: ["gymMemberId"],
      where: { workspaceId, attendedAt: { gte: thirtyDaysAgo } },
      _count: true,
      orderBy: { _count: { gymMemberId: "desc" } },
      take: 5,
    }),
    prisma.metricSnapshot.findFirst({ where: { workspaceId, period: "MONTHLY" }, orderBy: { periodStart: "desc" } }),
  ]);

  // Get member names for top members
  const memberIds = topMembers.map((m) => m.gymMemberId);
  const memberDetails = await prisma.gymMember.findMany({
    where: { id: { in: memberIds } },
    select: { id: true, name: true },
  });
  const memberMap = Object.fromEntries(memberDetails.map((m) => [m.id, m.name]));

  // Build daily chart data (last 30 days)
  const days = eachDayOfInterval({ start: thirtyDaysAgo, end: now });
  const attendanceByDay = Object.fromEntries(
    recentAttendance.map((a) => [format(new Date(a.attendedAt), "yyyy-MM-dd"), a._count])
  );
  const dailyData = days.map((d) => ({
    date: format(d, "MMM dd"),
    count: attendanceByDay[format(d, "yyyy-MM-dd")] || 0,
  }));

  const maxClass = classPopularity[0]?._count || 1;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Attendance</h1>
        <p className="text-sm text-gray-500">Class attendance trends and member engagement</p>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Total Attendances (30d)", value: recentAttendance.reduce((s, a) => s + a._count, 0), icon: Calendar, color: "text-violet-600 bg-violet-50" },
          { label: "Avg Attendance / Member", value: (snapshot?.avgAttendancePerMember || 0).toFixed(1), icon: Users, color: "text-blue-600 bg-blue-50" },
          { label: "Class Utilization", value: `${(snapshot?.classUtilization || 0).toFixed(0)}%`, icon: TrendingUp, color: "text-emerald-600 bg-emerald-50" },
          { label: "Classes Tracked", value: classPopularity.length, icon: Clock, color: "text-amber-600 bg-amber-50" },
        ].map((s) => (
          <Card key={s.label}>
            <CardContent className="p-6">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-gray-400">{s.label}</p>
                  <p className="mt-2 text-3xl font-bold text-gray-900">{s.value}</p>
                </div>
                <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${s.color}`}>
                  <s.icon className="h-5 w-5" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Attendance Trend */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Daily Attendance (Last 30 Days)</CardTitle>
          <CardDescription>Total class check-ins per day</CardDescription>
        </CardHeader>
        <CardContent>
          <AttendanceTrendChart data={dailyData} />
        </CardContent>
      </Card>

      {/* Class Popularity + Top Members */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Class Popularity</CardTitle>
            <CardDescription>Most attended classes (90 days)</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {classPopularity.map((c, i) => (
                <div key={c.className}>
                  <div className="mb-1 flex justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-gray-400 w-4">{i + 1}</span>
                      <span className="font-medium text-gray-700">{c.className}</span>
                    </div>
                    <span className="text-gray-500">{c._count} sessions</span>
                  </div>
                  <div className="h-2 rounded-full bg-gray-100">
                    <div
                      className="h-2 rounded-full bg-violet-500"
                      style={{ width: `${(c._count / maxClass) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
              {classPopularity.length === 0 && (
                <p className="text-sm text-gray-400 text-center py-4">No attendance data</p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Most Active Members</CardTitle>
            <CardDescription>Highest attendance in last 30 days</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {topMembers.map((m, i) => (
                <div key={m.gymMemberId} className="flex items-center gap-4">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-violet-100 text-xs font-bold text-violet-700">
                    {i + 1}
                  </div>
                  <div className="flex-1">
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-900">
                        {memberMap[m.gymMemberId] || "Member"}
                      </span>
                      <span className="text-sm font-semibold text-violet-600">
                        {m._count} classes
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 rounded-full bg-gray-100">
                      <div
                        className="h-1.5 rounded-full bg-violet-500"
                        style={{ width: `${(m._count / (topMembers[0]?._count || 1)) * 100}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
              {topMembers.length === 0 && (
                <p className="text-sm text-gray-400 text-center py-4">No attendance data</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
