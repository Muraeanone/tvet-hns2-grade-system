"use client";

import { AlertCircle, CheckCircle2 } from "lucide-react";

export interface ActionResult {
  success: boolean;
  message: string;
}

export function FormFeedback({ state }: { state: ActionResult | null }) {
  if (!state || !state.message) return null;

  return (
    <div
      role="status"
      className={`flex items-start gap-2 rounded-md border px-3 py-2.5 text-sm ${
        state.success
          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
          : "border-destructive/30 bg-destructive/10 text-destructive"
      }`}
    >
      {state.success ? (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
      ) : (
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      )}
      <span>{state.message}</span>
    </div>
  );
}
