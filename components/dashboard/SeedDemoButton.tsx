"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { Zap, Loader2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface SeedDemoButtonProps {
  workspaceId: string;
  compact?: boolean;
}

export function SeedDemoButton({ workspaceId, compact }: SeedDemoButtonProps) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleSeed() {
    setLoading(true);
    try {
      const res = await fetch("/api/seed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId }),
      });

      if (!res.ok) throw new Error("Seed failed");

      toast({
        title: "Demo data loaded!",
        description: "Your dashboard is now populated with realistic sample data.",
      });

      router.refresh();
    } catch (err) {
      toast({
        title: "Error",
        description: "Failed to load demo data. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }

  if (compact) {
    return (
      <Button
        onClick={handleSeed}
        disabled={loading}
        variant="outline"
        size="sm"
        className="text-violet-700 border-violet-200 bg-violet-50 hover:bg-violet-100"
      >
        {loading ? (
          <Loader2 className="h-3 w-3 animate-spin" />
        ) : (
          <Zap className="h-3 w-3" />
        )}
        {loading ? "Loading..." : "Reload demo data"}
      </Button>
    );
  }

  return (
    <Button
      onClick={handleSeed}
      disabled={loading}
      size="lg"
      className="bg-violet-600 hover:bg-violet-700"
    >
      {loading ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Loading demo data...
        </>
      ) : (
        <>
          <Zap className="mr-2 h-4 w-4" />
          Load demo data (instant wow)
        </>
      )}
    </Button>
  );
}
