"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

type ExplainResult = {
  userId: string;
  userName: string;
  knowledge: number;
  confidence: number;
  clarity: number;
  understanding: number;
  overall: number; // 0-10
};

function ExplainResultsPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const sessionId = searchParams.get("sessionId") || "";

  const [resultsData, setResultsData] = useState<any>(null);

  const currentUserId = useMemo(() => {
    try {
      const u = localStorage.getItem("user");
      return u ? (JSON.parse(u).userId as string) : "guest";
    } catch {
      return "guest";
    }
  }, []);

  useEffect(() => {
    try {
      const status = sessionStorage.getItem('gameSessionStatus');
      if (status !== 'completed') {
        router.replace('/studybuddy');
        return;
      }
    } catch {}
    const stored = sessionStorage.getItem("gameResults");
    if (stored) {
      setResultsData(JSON.parse(stored));
    } else {
      router.replace("/studybuddy");
    }
  }, [router]);

  if (!resultsData) {
    return (
      <main className="min-h-screen bg-black text-white flex items-center justify-center">
        <p>Loading results...</p>
      </main>
    );
  }

  const players: Array<{ userId: string; userName: string }> = resultsData.players || [];
  const results: ExplainResult[] = Array.isArray(resultsData.results) ? resultsData.results : [];

  // name resolver similar to main results page
  const nameMap = players.reduce((acc: any, p) => { acc[p.userId] = p.userName; return acc; }, {} as Record<string, string>);
  const getDisplayName = (userId: string, fallback: string) => {
    const src = (nameMap[userId] || fallback || "").trim();
    if (!src) return "Guest";
    if (src.toLowerCase().startsWith("guest")) return "Guest";
    if (src.includes("@")) return src.split("@")[0];
    return src.split(" ")[0];
  };

  const sorted = [...results].sort((a, b) => (b.overall ?? 0) - (a.overall ?? 0));
  const winner = sorted[0];
  const subject = resultsData?.title || "Explain It Better";

  const metricsFor = (r: ExplainResult | undefined) => (
    r ? [
      { label: "Knowledge", value: r.knowledge },
      { label: "Confidence", value: r.confidence },
      { label: "Clarity", value: r.clarity },
      { label: "Understanding", value: r.understanding }
    ] : []
  );

  const current = sorted.find(r => r.userId === currentUserId) || winner;

  return (
    <main className="min-h-screen bg-black text-white p-8">
      <div className="max-w-5xl mx-auto">
        {/* Top actions */}
        <div className="mb-6 flex items-center justify-between">
          <button
            onClick={() => {
              try {
                const u = localStorage.getItem("user");
                const userId = u ? JSON.parse(u).userId as string : "guest";
                if (sessionId && userId) {
                  const { socketEmit } = require("@/lib/socket");
                  socketEmit.leaveRoom({ sessionId, userId });
                }
              } catch {}
              try { sessionStorage.setItem('gameSessionStatus', 'left'); } catch {}
              router.replace("/studybuddy");
            }}
            className="px-4 py-2 rounded-xl bg-[#0f0f0f] hover:bg-[#1a1a1a] border border-[#FFFFFF1A] text-white text-sm"
          >
            Back
          </button>
        </div>

        {/* Center card */}
        <div className="mx-auto max-w-3xl rounded-3xl border border-[#FFFFFF1A] bg-[rgba(255,255,255,0.03)] backdrop-blur-md p-10 text-center">
          <h1 className="text-4xl font-semibold mb-8">Your Results !</h1>

          <p className="text-lg text-white/90 mb-2">Congratulations</p>
          <p className="text-2xl font-semibold mb-4">{getDisplayName(current.userId, current.userName)} 🎉</p>

          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-sm text-white/90 mb-8">
            <span className="opacity-90">🏆</span>
            <span>You are champion on {subject}</span>
          </div>

          {/* Metrics (single column) */}
          <div className="grid grid-cols-1 gap-y-6 justify-center mb-10 max-w-xs mx-auto">
            {metricsFor(current).map((m) => (
              <div key={m.label} className="flex items-center justify-between min-w-[240px]">
                <span className="text-white/80">{m.label}</span>
                <span className="text-white text-lg font-semibold">{String(m.value ?? 0).padStart(2, '0')}</span>
              </div>
            ))}
          </div>

          {/* CTA row */}
          <div className="flex items-center justify-center">
            <button
              onClick={() => { try { sessionStorage.setItem('gameSessionStatus', 'left'); } catch {}; router.replace('/studybuddy'); }}
              className="px-6 py-3 rounded-xl bg-[#0f0f0f] hover:bg-[#1a1a1a] border border-[#FFFFFF1A] text-white text-sm"
            >
              Play again
            </button>
          </div>
        </div>

      </div>
    </main>
  );
}

export default ExplainResultsPage;


