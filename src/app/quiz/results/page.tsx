"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";

type EvaluationResult = {
  totalQuestions: number;
  correctAnswers: number;
  score: number;
  userId: string;
  userName: string;
};

type EvaluationData = {
  gameMode: string;
  result: EvaluationResult;
  leaderboard: Array<{
    userId: string;
    userName: string;
    score: number;
    position: number;
  }>;
};

function QuizResultsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const baseApiUrl = process.env.NEXT_PUBLIC_BASE_API;
  const sessionId = searchParams.get("sessionId");
  const [bgImage, setBgImage] = useState("");
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);

  // Get background image from the quiz card if available
  useEffect(() => {
    const savedBg = sessionStorage.getItem("quizBgImage");
    if (savedBg) {
      setBgImage(savedBg);
    }
  }, []);

  // Fetch evaluation results
  const { data, isLoading, isError } = useQuery({
    queryKey: ["quiz-evaluation", sessionId],
    enabled: !!sessionId && !!baseApiUrl,
    queryFn: async (): Promise<EvaluationData> => {
      if (!baseApiUrl || !sessionId) throw new Error("Missing data");
      
      const res = await axios.post(
        `${baseApiUrl}/api/ix-ai-service/quiz/quiz-rally/evaluate`,
        { sessionId },
        { headers: { "Content-Type": "application/json" } }
      );
      
      return res.data?.data as EvaluationData;
    },
  });

  const handlePlayAgain = () => {
    router.push("/quiz");
  };

  if (isLoading) {
    return (
      <main className="min-h-screen bg-black text-white flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white mx-auto mb-4"></div>
          <p>Calculating results...</p>
        </div>
      </main>
    );
  }

  if (isError || !data) {
    return (
      <main className="min-h-screen bg-black text-white flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-400 mb-4">Failed to load results</p>
          <button
            onClick={() => router.push("/quiz")}
            className="px-4 py-2 rounded-lg bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] transition-colors"
          >
            Back to Quiz
          </button>
        </div>
      </main>
    );
  }

  const { result } = data;
  const percent = result.totalQuestions > 0 ? Math.round((result.correctAnswers / result.totalQuestions) * 100) : 0;
  const isPass = percent >= 60;

  const handleGoHome = () => {
    router.push("/home");
  };

  return (
    <main className="min-h-screen bg-black text-white relative overflow-hidden">
      {/* Top-right close (leave) */}
      <button
        type="button"
        aria-label="Leave results"
        onClick={() => setShowLeaveConfirm(true)}
        className="absolute top-4 right-4 w-9 h-9 rounded-full hover:bg-[#FFFFFF1A] flex items-center justify-center focus:outline-none z-50"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M18 6L6 18M6 6l12 12" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </button>
      {/* Solid black background (removed gradient/blur overlays) */}

      {/* Main Content */}
      <div className="relative z-10 flex flex-col items-center justify-center min-h-screen px-4 py-20">
        {/* Title */}
        <h1 className="text-6xl font-bold text-center mb-12 text-white">
          Your Results !
        </h1>

        {/* Results Card - App theme styling */}
        <div className="relative max-w-2xl w-full">
          {/* App theme card */}
          <div 
            className="relative bg-[#0f0f0f] backdrop-blur-md border rounded-3xl p-12"
            style={{
              background: "linear-gradient(#0f0f0f,#0f0f0f) padding-box, linear-gradient(90deg, rgba(10, 132, 255, 0.8) 0%, rgba(94, 92, 230, 0.8) 25%, rgba(191, 90, 242, 0.8) 50%, rgba(255, 55, 95, 0.8) 75%, rgba(255, 159, 10, 0.8) 94.71%) border-box",
              border: "1px solid transparent"
            }}
          >
            {/* Heading */}
            <div className="text-center mb-8">
              {isPass ? (
                <>
                  <h2 className="text-3xl font-semibold text-white mb-4">Congratulations</h2>
                  <div className="flex items-center justify-center gap-3 mb-6">
                    <span className="text-4xl font-bold text-white">{result.userName}</span>
                    <span className="text-3xl">🎉</span>
                  </div>
                </>
              ) : (
                <>
                  <h2 className="text-3xl font-semibold text-white mb-2">Keep going!</h2>
                  <p className="text-white/80">Top up your knowledge and try again.</p>
                </>
              )}
            </div>

            {/* Score Display */}
            <div className="text-center mb-10">
              <p className="text-2xl text-white/90 mb-2">You have scored</p>
              <div className="text-6xl font-bold text-white mb-2">
                {result.correctAnswers} <span className="text-white/60">out of</span> {result.totalQuestions}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-center gap-4 pt-6 border-t border-white/10">
              {isPass ? (
                <>
                  <button
                    onClick={handleGoHome}
                    className="px-8 py-3 rounded-xl bg-[#0f0f0f] hover:bg-[#1a1a1a] border border-[#FFFFFF1A] text-white font-medium transition-colors"
                  >
                    Go Home
                  </button>
                  <button
                    onClick={handlePlayAgain}
                    className="px-8 py-3 rounded-xl bg-[#0f0f0f] hover:bg-[#1a1a1a] border border-[#FFFFFF1A] text-white font-medium transition-colors"
                  >
                    Play again
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => router.push('/quiz')}
                    className="px-8 py-3 rounded-xl bg-[#0f0f0f] hover:bg-[#1a1a1a] border border-[#FFFFFF1A] text-white font-medium transition-colors"
                  >
                    Try again
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Leave confirm modal */}
      {showLeaveConfirm && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-[#0f0f0f] border border-[#FFFFFF1A] rounded-2xl p-6 w-full max-w-sm mx-4">
            <div className="flex items-start justify-between mb-4">
              <h4 className="text-lg font-semibold text-white">Leave results?</h4>
              <button className="w-8 h-8 rounded-full hover:bg-[#FFFFFF1A] flex items-center justify-center" aria-label="Close" onClick={() => setShowLeaveConfirm(false)}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M18 6L6 18M6 6l12 12" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </button>
            </div>
            <p className="text-white/70 mb-6">You will exit this quiz. Are you sure you want to leave?</p>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setShowLeaveConfirm(false)} className="px-4 py-2 rounded-xl bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] text-white">Cancel</button>
              <button
                onClick={() => {
                  router.replace('/quiz');
                }}
                className="px-4 py-2 rounded-xl bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] text-white"
              >
                Leave
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default QuizResultsPage;
