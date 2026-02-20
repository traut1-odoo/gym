import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  TrendingUp,
  Users,
  Zap,
  Shield,
  BarChart3,
  Brain,
  ArrowRight,
  CheckCircle2,
  Star,
  Dumbbell,
} from "lucide-react";

const FEATURES = [
  {
    icon: TrendingUp,
    title: "Revenue Intelligence",
    description:
      "Track MRR, churn rate, LTV, and ARPM in real-time. Know exactly where your revenue is growing or leaking.",
    color: "text-violet-600 bg-violet-50",
  },
  {
    icon: Users,
    title: "Member Retention",
    description:
      "AI risk scoring flags at-risk members before they cancel. Automated campaigns win them back.",
    color: "text-blue-600 bg-blue-50",
  },
  {
    icon: BarChart3,
    title: "Attendance Analytics",
    description:
      "Understand class utilization, peak hours, and individual attendance trends to optimize your schedule.",
    color: "text-emerald-600 bg-emerald-50",
  },
  {
    icon: Brain,
    title: "Smart Recommendations",
    description:
      "Get actionable playbooks with email/SMS templates and step-by-step guides to grow your gym.",
    color: "text-amber-600 bg-amber-50",
  },
  {
    icon: Zap,
    title: "Automation Engine",
    description:
      "Set rules once. Automatically send recovery emails, reactivation sequences, and payment reminders.",
    color: "text-pink-600 bg-pink-50",
  },
  {
    icon: Shield,
    title: "Stripe Integration",
    description:
      "Connect your Stripe account in seconds. Sync customers, subscriptions, and invoices automatically.",
    color: "text-indigo-600 bg-indigo-50",
  },
];

const METRICS = [
  { value: "23%", label: "Average churn reduction" },
  { value: "$4,200", label: "Additional MRR in 90 days" },
  { value: "67%", label: "Faster payment recovery" },
  { value: "4.8★", label: "Review score improvement" },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-50">
      {/* Navigation */}
      <nav className="sticky top-0 z-50 border-b bg-white/80 backdrop-blur-md">
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-600">
              <Dumbbell className="h-4 w-4 text-white" />
            </div>
            <span className="text-lg font-bold text-gray-900">Gym Revenue OS</span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/login">
              <Button variant="ghost" size="sm">
                Sign in
              </Button>
            </Link>
            <Link href="/register">
              <Button size="sm" className="bg-violet-600 hover:bg-violet-700">
                Get started free
              </Button>
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="container mx-auto px-4 py-24 text-center">
        <Badge className="mb-6 border-violet-200 bg-violet-50 text-violet-700" variant="outline">
          <Star className="mr-1 h-3 w-3 fill-violet-500 text-violet-500" />
          Built for gym owners, by gym operators
        </Badge>
        <h1 className="mb-6 text-5xl font-extrabold tracking-tight text-gray-900 sm:text-6xl lg:text-7xl">
          Turn your gym data into{" "}
          <span className="bg-gradient-to-r from-violet-600 to-indigo-600 bg-clip-text text-transparent">
            revenue growth
          </span>
        </h1>
        <p className="mx-auto mb-10 max-w-2xl text-xl text-gray-600">
          Gym Revenue OS connects your Stripe, booking system, and social media to give you
          AI-powered insights, churn prediction, and automated campaigns — all in one dashboard.
        </p>
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
          <Link href="/register">
            <Button
              size="lg"
              className="h-12 bg-violet-600 px-8 text-base hover:bg-violet-700"
            >
              Start free trial
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
          <Link href="/login">
            <Button size="lg" variant="outline" className="h-12 px-8 text-base">
              View demo dashboard
            </Button>
          </Link>
        </div>

        {/* Social Proof */}
        <div className="mt-12 flex flex-wrap items-center justify-center gap-8">
          {METRICS.map((m) => (
            <div key={m.label} className="text-center">
              <div className="text-3xl font-bold text-gray-900">{m.value}</div>
              <div className="text-sm text-gray-500">{m.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Dashboard Preview */}
      <section className="container mx-auto px-4 pb-24">
        <div className="overflow-hidden rounded-2xl border border-gray-200 shadow-2xl shadow-violet-100">
          <div className="bg-gray-100 px-4 py-2">
            <div className="flex items-center gap-2">
              <div className="h-3 w-3 rounded-full bg-red-400" />
              <div className="h-3 w-3 rounded-full bg-yellow-400" />
              <div className="h-3 w-3 rounded-full bg-green-400" />
              <div className="ml-4 text-xs text-gray-500">app.gymrevenueos.com/dashboard</div>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-px bg-gray-200 p-px">
            {[
              { label: "MRR", value: "$42,800", change: "+12.4%" },
              { label: "Active Members", value: "347", change: "+8 this month" },
              { label: "Churn Rate", value: "2.1%", change: "-0.4% ↓" },
              { label: "At-Risk Members", value: "14", change: "Needs attention" },
            ].map((stat) => (
              <div key={stat.label} className="bg-white p-6">
                <div className="text-xs font-medium uppercase tracking-wide text-gray-400">
                  {stat.label}
                </div>
                <div className="mt-2 text-2xl font-bold text-gray-900">{stat.value}</div>
                <div className="mt-1 text-xs text-emerald-600">{stat.change}</div>
              </div>
            ))}
          </div>
          <div className="bg-white p-6">
            <div className="h-48 rounded-lg bg-gradient-to-br from-violet-50 to-indigo-50 flex items-center justify-center">
              <div className="text-center">
                <BarChart3 className="mx-auto h-16 w-16 text-violet-300" />
                <p className="mt-2 text-sm text-gray-400">Interactive revenue & retention charts</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="container mx-auto px-4 pb-24">
        <div className="mb-16 text-center">
          <h2 className="text-4xl font-bold text-gray-900">
            Everything you need to grow
          </h2>
          <p className="mt-4 text-lg text-gray-600">
            One platform to replace five different spreadsheets and tools.
          </p>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <div
              key={feature.title}
              className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm transition-shadow hover:shadow-md"
            >
              <div
                className={`mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl ${feature.color}`}
              >
                <feature.icon className="h-6 w-6" />
              </div>
              <h3 className="mb-2 text-lg font-semibold text-gray-900">
                {feature.title}
              </h3>
              <p className="text-sm text-gray-600">{feature.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="container mx-auto px-4 pb-24">
        <div className="rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 px-8 py-16 text-center text-white">
          <h2 className="mb-4 text-4xl font-bold">
            Ready to grow your gym revenue?
          </h2>
          <p className="mb-8 text-lg text-violet-100">
            Join gym owners who use Gym Revenue OS to retain members and grow MRR.
          </p>
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <Link href="/register">
              <Button
                size="lg"
                className="h-12 bg-white px-8 text-base text-violet-700 hover:bg-violet-50"
              >
                Get started — it&apos;s free
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-6">
            {["No credit card required", "5-minute setup", "Cancel anytime"].map((item) => (
              <div key={item} className="flex items-center gap-2 text-sm text-violet-100">
                <CheckCircle2 className="h-4 w-4 text-violet-300" />
                {item}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t bg-white">
        <div className="container mx-auto px-4 py-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-6 w-6 items-center justify-center rounded bg-violet-600">
                <Dumbbell className="h-3 w-3 text-white" />
              </div>
              <span className="text-sm font-semibold text-gray-700">Gym Revenue OS</span>
            </div>
            <p className="text-sm text-gray-400">
              © 2025 Gym Revenue OS. Built with love for gym owners.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
