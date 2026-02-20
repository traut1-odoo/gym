"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createWorkspace } from "@/lib/actions/workspace";
import { Loader2, Dumbbell, CheckCircle2, Zap } from "lucide-react";

const TIMEZONES = [
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Anchorage",
  "Pacific/Honolulu",
  "Europe/London",
  "Europe/Paris",
  "Australia/Sydney",
];

const STEPS = [
  { id: 1, title: "Name your gym", description: "This will be your workspace name" },
  { id: 2, title: "Add demo data", description: "See the platform in action instantly" },
];

export default function OnboardingPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [timezone, setTimezone] = useState("America/New_York");

  async function handleCreateWorkspace(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const formData = new FormData(e.currentTarget);
    formData.set("timezone", timezone);

    try {
      const { workspace } = await createWorkspace(formData);
      setWorkspaceId(workspace.id);
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create workspace");
    } finally {
      setLoading(false);
    }
  }

  async function handleSeedData() {
    if (!workspaceId) return;
    setSeeding(true);

    try {
      const response = await fetch("/api/seed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId }),
      });

      if (!response.ok) throw new Error("Seed failed");

      // Store workspace ID
      if (typeof window !== "undefined") {
        localStorage.setItem("currentWorkspaceId", workspaceId);
      }

      router.push("/dashboard");
    } catch (err) {
      setError("Seeding failed. You can seed data later from the Jobs page.");
      router.push("/dashboard");
    } finally {
      setSeeding(false);
    }
  }

  async function handleSkipSeed() {
    if (workspaceId && typeof window !== "undefined") {
      localStorage.setItem("currentWorkspaceId", workspaceId);
    }
    router.push("/dashboard");
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-violet-950 to-slate-900">
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="w-full max-w-lg">
          {/* Header */}
          <div className="mb-8 text-center">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-600 mb-4">
              <Dumbbell className="h-6 w-6 text-white" />
            </div>
            <h1 className="text-3xl font-bold text-white">
              {step === 1 ? "Set up your workspace" : "Load demo data?"}
            </h1>
            <p className="mt-2 text-slate-400">
              {step === 1
                ? "Let's get your gym configured in under a minute."
                : "We'll populate your dashboard with realistic sample data so you can explore every feature immediately."}
            </p>
          </div>

          {/* Progress */}
          <div className="mb-8 flex items-center gap-2">
            {STEPS.map((s, i) => (
              <div key={s.id} className="flex items-center gap-2 flex-1">
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-medium transition-colors ${
                    step > s.id
                      ? "bg-violet-600 text-white"
                      : step === s.id
                      ? "bg-violet-600 text-white"
                      : "bg-white/10 text-slate-400"
                  }`}
                >
                  {step > s.id ? <CheckCircle2 className="h-4 w-4" /> : s.id}
                </div>
                {i < STEPS.length - 1 && (
                  <div
                    className={`h-px flex-1 transition-colors ${
                      step > s.id ? "bg-violet-600" : "bg-white/10"
                    }`}
                  />
                )}
              </div>
            ))}
          </div>

          {/* Step 1: Create Workspace */}
          {step === 1 && (
            <div className="rounded-2xl border border-white/10 bg-white/5 p-8 backdrop-blur-md">
              <form onSubmit={handleCreateWorkspace} className="space-y-4">
                {error && (
                  <div className="rounded-lg bg-red-500/10 p-3 text-sm text-red-400">
                    {error}
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="name" className="text-slate-300">
                    Gym / Studio Name
                  </Label>
                  <Input
                    id="name"
                    name="name"
                    placeholder="Iron Paradise Fitness"
                    required
                    className="border-white/10 bg-white/5 text-white placeholder:text-slate-500 focus-visible:ring-violet-500"
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-slate-300">Timezone</Label>
                  <Select value={timezone} onValueChange={setTimezone}>
                    <SelectTrigger className="border-white/10 bg-white/5 text-white focus:ring-violet-500">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TIMEZONES.map((tz) => (
                        <SelectItem key={tz} value={tz}>
                          {tz}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="address" className="text-slate-300">
                    Address <span className="text-slate-500">(optional)</span>
                  </Label>
                  <Input
                    id="address"
                    name="address"
                    placeholder="123 Main St, New York, NY"
                    className="border-white/10 bg-white/5 text-white placeholder:text-slate-500 focus-visible:ring-violet-500"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-violet-600 hover:bg-violet-700"
                >
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    "Create workspace →"
                  )}
                </Button>
              </form>
            </div>
          )}

          {/* Step 2: Seed Data */}
          {step === 2 && (
            <div className="rounded-2xl border border-white/10 bg-white/5 p-8 backdrop-blur-md">
              {error && (
                <div className="mb-4 rounded-lg bg-red-500/10 p-3 text-sm text-red-400">
                  {error}
                </div>
              )}

              <div className="mb-6 space-y-3">
                {[
                  "347 gym members with realistic profiles",
                  "6 months of attendance history",
                  "MRR, churn, and revenue snapshots",
                  "Member risk scores + recommendations",
                  "Google reviews with sentiment analysis",
                  "Instagram engagement metrics",
                ].map((item) => (
                  <div key={item} className="flex items-center gap-3">
                    <CheckCircle2 className="h-5 w-5 flex-shrink-0 text-violet-400" />
                    <span className="text-sm text-slate-300">{item}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-3">
                <Button
                  onClick={handleSeedData}
                  disabled={seeding}
                  className="w-full bg-violet-600 hover:bg-violet-700"
                >
                  {seeding ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Loading demo data... (30-60 seconds)
                    </>
                  ) : (
                    <>
                      <Zap className="mr-2 h-4 w-4" />
                      Yes, load demo data
                    </>
                  )}
                </Button>
                <Button
                  onClick={handleSkipSeed}
                  variant="ghost"
                  className="w-full text-slate-400 hover:text-white"
                >
                  Skip, I&apos;ll connect real data
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
