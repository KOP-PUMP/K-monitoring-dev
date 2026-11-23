import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent } from "@/components/ui/card";
import { VibrationCheckSection } from "@/components/VibrationCheckSection";

function VibrationAnalyze() {
  return (
    <div className="flex-1 space-y-4 p-8 pt-6">
      <div className="flex items-center justify-between space-y-2">
        <h2 className="text-3xl font-bold tracking-tight">
          Vibration Analyze
        </h2>
      </div>

      <Card className="w-full mt-5">
        <CardContent>
          <VibrationCheckSection />
        </CardContent>
      </Card>
    </div>
  );
}

export const Route = createFileRoute("/_auth/analytic/vibration_analyze")({
  component: VibrationAnalyze,
});
