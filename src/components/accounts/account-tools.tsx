"use client";

import { useState } from "react";
import { accountBriefAction, draftEmailAction } from "@/lib/actions";
import type { VisitNextAction } from "@/lib/domain/visit-next-action";

export function BriefButton({ accountId }: { accountId: string; load?: typeof accountBriefAction }) {
  const [text, setText] = useState<string | null>(null);
  const [recommendation, setRecommendation] = useState<VisitNextAction | null>(null);
  const [loading, setLoading] = useState(false);
  const [sources, setSources] = useState<{ label: string; href: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="rounded-2xl bg-[#10263E] p-4 text-white">
      <button
        type="button"
        className="h-11 rounded-xl bg-[#19B78A] px-4 text-sm font-semibold text-[#06281f]"
        disabled={loading}
        onClick={async () => {
          setLoading(true);
          setError(null);
          try {
            const result = await accountBriefAction(accountId);
            if ("error" in result && result.error) setError(result.error);
            if ("text" in result && result.text) {
              setText(result.text);
              setRecommendation(result.recommendation);
              setSources(result.sources);
            }
          } catch {
            setError("Unable to load the account brief. Please try again.");
          } finally {
            setLoading(false);
          }
        }}
      >
        {loading ? "Preparing brief..." : "Account Brief & Next Action"}
      </button>
      {error ? <p className="mt-2 text-sm text-[#F3B544]">{error}</p> : null}
      {text ? <p className="mt-3 text-sm leading-6">{text}</p> : null}
      {recommendation ? (
        <div className="mt-4 rounded-xl border border-white/20 bg-white/10 p-3" aria-live="polite">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#89D8C3]">Suggested next step · {recommendation.urgency} priority</p>
          <p className="mt-2 font-semibold">{recommendation.heading}</p>
          <p className="mt-2 text-sm">{recommendation.detail}</p>
          <p className="mt-2 text-xs leading-5 text-white/70">Why: {recommendation.reason}</p>
        </div>
      ) : null}
      <div className="mt-2 flex gap-3 text-xs">
        {sources.map((source) => (
          <a key={source.label} href={source.href} className="underline">{source.label}</a>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-white/60">Based only on recorded visits, open tasks, and scheduled lunches. Suggestions are not predictions and do not send messages or modify records.</p>
    </div>
  );
}

export function DraftButton({ accountId }: { accountId: string }) {
  const [draft, setDraft] = useState<{ subject: string; body: string; to: string } | null>(null);
  return (
    <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
      <button type="button" className="text-sm font-medium underline" onClick={async () => {
        const result = await draftEmailAction(accountId);
        if ("subject" in result) setDraft(result);
      }}>Draft follow-up</button>
      {draft ? (
        <div className="mt-3 text-sm">
          <p className="font-medium">{draft.subject}</p>
          <pre className="mt-2 whitespace-pre-wrap font-sans">{draft.body}</pre>
          <a className="mt-2 inline-block underline" href={`mailto:${draft.to}?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.body)}`}>Open in email</a>
          <p className="mt-1 text-xs text-[#66758B]">Nothing is sent until you send it from your email app.</p>
        </div>
      ) : null}
    </div>
  );
}
