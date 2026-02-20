"use client";

import { useState } from "react";
import { type Recommendation } from "@prisma/client";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { updateRecommendationStatus } from "@/lib/actions/recommendations";
import { toast } from "@/hooks/use-toast";
import { formatCurrency } from "@/lib/utils";
import {
  TrendingUp,
  CheckCircle,
  X,
  ChevronDown,
  ChevronUp,
  Mail,
  MessageSquare,
  Zap,
  Users,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface RecommendationCardProps {
  recommendation: Recommendation;
  compact?: boolean;
}

const IMPACT_CONFIG = {
  HIGH: { label: "High Impact", class: "bg-emerald-100 text-emerald-800 border-emerald-200" },
  MEDIUM: { label: "Medium Impact", class: "bg-amber-100 text-amber-800 border-amber-200" },
  LOW: { label: "Low Impact", class: "bg-gray-100 text-gray-700 border-gray-200" },
};

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  RETENTION: <Users className="h-4 w-4" />,
  REVENUE: <TrendingUp className="h-4 w-4" />,
  MARKETING: <Zap className="h-4 w-4" />,
  OPERATIONS: <CheckCircle className="h-4 w-4" />,
  ENGAGEMENT: <MessageSquare className="h-4 w-4" />,
};

export function RecommendationCard({
  recommendation: rec,
  compact,
}: RecommendationCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [status, setStatus] = useState(rec.status);
  const [loading, setLoading] = useState<string | null>(null);

  const impactConfig = IMPACT_CONFIG[rec.impact as keyof typeof IMPACT_CONFIG];

  async function handleAction(newStatus: "ACCEPTED" | "DISMISSED" | "COMPLETED") {
    setLoading(newStatus);
    try {
      await updateRecommendationStatus(rec.id, newStatus);
      setStatus(newStatus);
      toast({
        title:
          newStatus === "ACCEPTED"
            ? "Added to your playbook!"
            : newStatus === "COMPLETED"
            ? "Marked as completed!"
            : "Dismissed",
        description:
          newStatus === "ACCEPTED"
            ? "Check the Marketing page for next steps."
            : undefined,
      });
    } catch {
      toast({ title: "Error", variant: "destructive" });
    } finally {
      setLoading(null);
    }
  }

  if (status === "DISMISSED") return null;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
    >
      <Card className="overflow-hidden hover:shadow-md transition-shadow">
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-100 text-violet-600 flex-shrink-0">
                {CATEGORY_ICONS[rec.category] || <Zap className="h-4 w-4" />}
              </div>
              <h3 className="text-sm font-semibold text-gray-900 leading-tight">
                {rec.title}
              </h3>
            </div>
            <Badge
              variant="outline"
              className={`text-xs flex-shrink-0 ${impactConfig?.class}`}
            >
              {impactConfig?.label}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="pt-0">
          <p className="text-xs text-gray-600 mb-3">{rec.description}</p>

          {/* Stats */}
          <div className="flex items-center gap-4 mb-3">
            {rec.estimatedRevenue && (
              <div className="flex items-center gap-1 text-xs">
                <TrendingUp className="h-3 w-3 text-emerald-500" />
                <span className="text-emerald-600 font-medium">
                  +{formatCurrency(rec.estimatedRevenue)} potential
                </span>
              </div>
            )}
            {rec.affectedMembers && (
              <div className="flex items-center gap-1 text-xs text-gray-500">
                <Users className="h-3 w-3" />
                {rec.affectedMembers} members affected
              </div>
            )}
          </div>

          {/* Expandable content */}
          {!compact && (
            <>
              <button
                onClick={() => setExpanded(!expanded)}
                className="flex items-center gap-1 text-xs text-violet-600 hover:text-violet-700 mb-3"
              >
                {expanded ? (
                  <>
                    <ChevronUp className="h-3 w-3" /> Less details
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3 w-3" /> View playbook
                  </>
                )}
              </button>

              <AnimatePresence>
                {expanded && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="mb-3 rounded-lg bg-gray-50 p-3">
                      <p className="mb-2 text-xs font-medium text-gray-700">
                        Why it matters
                      </p>
                      <p className="text-xs text-gray-600">{rec.whyItMatters}</p>
                    </div>

                    <div className="mb-3">
                      <p className="mb-2 text-xs font-medium text-gray-700">
                        Step-by-step playbook
                      </p>
                      <ol className="space-y-1">
                        {(rec.playbook as string[]).map((step, i) => (
                          <li key={i} className="flex gap-2 text-xs text-gray-600">
                            <span className="flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full bg-violet-100 text-[10px] font-bold text-violet-700">
                              {i + 1}
                            </span>
                            {step}
                          </li>
                        ))}
                      </ol>
                    </div>

                    {rec.emailTemplate && (
                      <div className="mb-3 rounded-lg border border-blue-100 bg-blue-50 p-3">
                        <div className="mb-1 flex items-center gap-1">
                          <Mail className="h-3 w-3 text-blue-600" />
                          <span className="text-xs font-medium text-blue-700">
                            Email template
                          </span>
                        </div>
                        <p className="text-xs text-blue-800 italic">
                          &ldquo;{rec.emailTemplate}&rdquo;
                        </p>
                      </div>
                    )}

                    {rec.smsTemplate && (
                      <div className="mb-3 rounded-lg border border-emerald-100 bg-emerald-50 p-3">
                        <div className="mb-1 flex items-center gap-1">
                          <MessageSquare className="h-3 w-3 text-emerald-600" />
                          <span className="text-xs font-medium text-emerald-700">
                            SMS template
                          </span>
                        </div>
                        <p className="text-xs text-emerald-800 italic">
                          &ldquo;{rec.smsTemplate}&rdquo;
                        </p>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </>
          )}

          {/* Actions */}
          {status === "NEW" && (
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                className="h-7 flex-1 text-xs bg-violet-600 hover:bg-violet-700"
                onClick={() => handleAction("ACCEPTED")}
                disabled={loading !== null}
              >
                Accept
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs"
                onClick={() => handleAction("DISMISSED")}
                disabled={loading !== null}
              >
                <X className="h-3 w-3" />
              </Button>
            </div>
          )}
          {status === "ACCEPTED" && (
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                className="h-7 flex-1 text-xs text-emerald-600 border-emerald-200"
                onClick={() => handleAction("COMPLETED")}
                disabled={loading !== null}
              >
                <CheckCircle className="mr-1 h-3 w-3" />
                Mark done
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}
