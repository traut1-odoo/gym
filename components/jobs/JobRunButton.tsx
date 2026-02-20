"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { useRouter } from "next/navigation";
import { Play, Loader2 } from "lucide-react";

interface JobRunButtonProps {
  jobName: string;
  workspaceId: string;
}

export function JobRunButton({ jobName, workspaceId }: JobRunButtonProps) {
  const [running, setRunning] = useState(false);
  const router = useRouter();

  async function handleRun() {
    setRunning(true);
    try {
      const res = await fetch("/api/jobs/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobName, workspaceId }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        toast({
          title: "Job completed!",
          description: data.log?.slice(-1)[0] || "Job ran successfully.",
        });
        router.refresh();
      } else {
        toast({
          title: "Job failed",
          description: data.error || "Check job logs for details.",
          variant: "destructive",
        });
        router.refresh();
      }
    } catch (err) {
      toast({
        title: "Error",
        description: "Failed to start job",
        variant: "destructive",
      });
    } finally {
      setRunning(false);
    }
  }

  return (
    <Button
      size="sm"
      variant="outline"
      onClick={handleRun}
      disabled={running}
      className="flex-shrink-0"
    >
      {running ? (
        <Loader2 className="h-3 w-3 animate-spin" />
      ) : (
        <>
          <Play className="mr-1 h-3 w-3" />
          Run
        </>
      )}
    </Button>
  );
}
