"use client";

import { useState } from "react";
import { api, messageOf } from "@/lib/client";
import { REPORT_REASONS, type ItemType } from "@/lib/types";
import Dialog from "./Dialog";

export default function ReportButton({ type, id }: { type: ItemType; id: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="min-h-10 px-2 text-sm text-soft hover:text-ink">
        Report
      </button>
      {open && <ReportForm type={type} id={id} onClose={() => setOpen(false)} />}
    </>
  );
}

function ReportForm({ type, id, onClose }: { type: ItemType; id: string; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setStatus("sending");
    setError("");
    try {
      await api("reports", "POST", { type, id, reason });
      setStatus("sent");
    } catch (cause) {
      setError(messageOf(cause));
      setStatus("idle");
    }
  };

  return (
    <Dialog label="Report" onClose={onClose} className="max-w-sm">
      <div className="p-6">
        {status === "sent" ? (
          <>
            <p role="status">Thank you. We’ll take a look.</p>
            <button type="button" onClick={onClose} className="btn mt-5">Close</button>
          </>
        ) : (
          <form onSubmit={submit}>
            <fieldset>
              <legend className="font-serif text-xl font-medium">What’s wrong with this?</legend>
              <div className="mt-3">
                {REPORT_REASONS.map((option) => (
                  <label key={option} className="flex min-h-10 items-center gap-3">
                    <input type="radio" name="reason" required checked={reason === option} onChange={() => setReason(option)} className="size-4 accent-ink" />
                    {option}
                  </label>
                ))}
              </div>
            </fieldset>
            {error && <p role="alert" className="mt-3 text-sm text-felt">{error}</p>}
            <div className="mt-5 flex gap-2">
              <button type="submit" disabled={status === "sending"} className="btn btn-primary">Send report</button>
              <button type="button" onClick={onClose} className="btn">Cancel</button>
            </div>
          </form>
        )}
      </div>
    </Dialog>
  );
}
