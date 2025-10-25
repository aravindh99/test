"use client";

import { useState, useEffect, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import axios from "axios";

type Question = {
  index: number;
  text: string;
  options: Array<{ text: string }>;
  correctIndex: number;
  hint: string;
};

type QuizResponse = {
  sessionId: string;
  gameMode: string;
  mode: string;
  difficulty: string;
  questionCount: number;
  questions: Question[];
  metadata: {
    generationTime: number;
    sessionCreatedAt: string;
  };
};

function QuizPlayPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const baseApiUrl = process.env.NEXT_PUBLIC_BASE_API;

  const [quizData, setQuizData] = useState<QuizResponse | null>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState<(number | null)[]>([]);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);

  const sessionId = searchParams.get("sessionId");
  const title = searchParams.get("title") || "Quiz";
  const difficulty = searchParams.get("difficulty") || "easy";
  const questionCount = parseInt(searchParams.get("questionCount") || "10");

  // Reset selected option when question changes
  useEffect(() => {
    setSelectedOption(userAnswers[currentQuestionIndex] ?? null);
  }, [currentQuestionIndex, userAnswers]);

  // Fetch quiz questions
  const { mutate: fetchQuiz } = useMutation({
    mutationFn: async () => {
      if (!baseApiUrl) throw new Error("API URL not configured");
      const userStr = typeof window !== "undefined" ? localStorage.getItem("user") : null;
      const parsed = userStr ? JSON.parse(userStr) : null;
      const userId = parsed?.userId || "guest";

      const payload = {
        mode: "quiz-rally",
        difficulty,
        questionCount,
        title,
        creatorUserId: userId,
        gameMode: "solo"
      };

      const res = await axios.post(
        `${baseApiUrl}/api/ix-ai-service/quiz/quiz-rally/questions`,
        payload,
        { headers: { "Content-Type": "application/json" } }
      );

      return res.data?.data as QuizResponse;
    },
    onSuccess: (data) => {
      setQuizData(data);
      setUserAnswers(new Array(data.questions.length).fill(null));
      setIsLoading(false);
    },
    onError: (error) => {
      console.error("Failed to fetch quiz:", error);
      setIsLoading(false);
    }
  });

  useEffect(() => {
    // Check if quiz data is already available from file upload
    if (sessionId) {
      try {
        const storedQuizData = sessionStorage.getItem('quizData');
        if (storedQuizData) {
          const parsedData = JSON.parse(storedQuizData) as QuizResponse;
          setQuizData(parsedData);
          setUserAnswers(new Array(parsedData.questions.length).fill(null));
          setIsLoading(false);
          sessionStorage.removeItem('quizData'); // Clean up after loading
          return;
        }
      } catch (error) {
        console.error("Error loading quiz data from session storage:", error);
      }
    }
    
    // Otherwise, fetch quiz normally
    fetchQuiz();
  }, [sessionId, fetchQuiz]);

  const handleAnswerSelect = useCallback((optionIndex: number) => {
    setSelectedOption(optionIndex);
  }, []);

  const handleQuestionJump = useCallback((index: number) => {
    setCurrentQuestionIndex(index);
    setShowHint(false);
  }, []);

  const handleNextQuestion = useCallback(() => {
    if (selectedOption !== null) {
      // Save the answer
      setUserAnswers(prev => {
        const newAnswers = [...prev];
        newAnswers[currentQuestionIndex] = selectedOption;
        return newAnswers;
      });
    }

    if (currentQuestionIndex < (quizData?.questions.length || 0) - 1) {
      setCurrentQuestionIndex(prev => prev + 1);
      setShowHint(false);
    }
  }, [currentQuestionIndex, quizData?.questions.length, selectedOption]);

  const handleFinishQuiz = useCallback(async () => {
    if (!quizData || !baseApiUrl) return;

    setIsSubmitting(true);

    try {
      const userStr = typeof window !== "undefined" ? localStorage.getItem("user") : null;
      const parsed = userStr ? JSON.parse(userStr) : null;
      const userId = parsed?.userId || "guest";

      // Save current answer if any
      const finalAnswers = [...userAnswers];
      if (selectedOption !== null) {
        finalAnswers[currentQuestionIndex] = selectedOption;
      }

      // Prepare answers payload
      const answers = finalAnswers.map((selectedIndex, index) => ({
        questionId: index.toString(),
        selectedIndex: selectedIndex ?? 0
      }));

      // Submit answers
      await axios.post(
        `${baseApiUrl}/api/ix-ai-service/quiz/quiz-rally/answers`,
        {
          sessionId: quizData.sessionId,
          userId,
          answers
        },
        { headers: { "Content-Type": "application/json" } }
      );

      // Navigate to results page with sessionId
      router.push(`/quiz/results?sessionId=${quizData.sessionId}`);
    } catch (error) {
      console.error("Failed to submit quiz:", error);
      alert("Failed to submit quiz. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }, [quizData, baseApiUrl, userAnswers, selectedOption, currentQuestionIndex, router]);

  if (isLoading) {
    return (
      <main className="min-h-screen bg-black text-white flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white mx-auto mb-4"></div>
          <p>Loading quiz...</p>
        </div>
      </main>
    );
  }

  if (!quizData) {
    return (
      <main className="min-h-screen bg-black text-white flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-400 mb-4">Failed to load quiz</p>
          <button
            onClick={() => router.back()}
            className="px-4 py-2 rounded-lg bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] transition-colors"
          >
            Go Back
          </button>
        </div>
      </main>
    );
  }

  const currentQuestion = quizData.questions[currentQuestionIndex];
  const isLastQuestion = currentQuestionIndex === quizData.questions.length - 1;

  return (
    <main className="min-h-screen bg-black text-white overflow-x-hidden relative">
      {/* Top-right close (leave) */}
      <button
        type="button"
        aria-label="Leave quiz"
        onClick={() => setShowLeaveConfirm(true)}
        className="absolute top-4 right-4 w-9 h-9 rounded-full hover:bg-[#FFFFFF1A] flex items-center justify-center focus:outline-none"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M18 6L6 18M6 6l12 12" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </button>
      <div className="flex min-h-screen">
        {/* Left Panel */}
        <div className="w-96 bg-[#0f0f0f] border-r border-white/10 p-6 flex flex-col">
          {/* Breadcrumb */}
          <div className="text-white/60 text-sm mb-6">
            <span className="hover:text-white cursor-pointer" onClick={() => router.back()}>
              &lt; Play quiz
            </span>
            <span className="mx-2">&gt;</span>
            <span>Questions</span>
          </div>

          {/* Quiz Info */}
          <div className="mb-8">
            <h1 className="text-2xl font-semibold mb-2">Play Quiz</h1>
            <h2 className="text-lg text-white/90 mb-1">{title}</h2>
            <p className="text-white/60 text-sm">Physics / Quantum Physics</p>
          </div>

          {/* Question Numbers Grid */}
          <div className="grid grid-cols-4 gap-3">
            {quizData.questions.map((_, index) => (
              <button
                key={index}
                type="button"
                disabled
                aria-disabled="true"
                className={`w-12 h-12 rounded-lg text-sm font-medium transition-colors cursor-default ${
                  index === currentQuestionIndex
                    ? "border-2 border-transparent bg-clip-padding"
                    : "bg-[#FFFFFF0F]"
                }`}
                style={
                  index === currentQuestionIndex
                    ? {
                        background:
                          "linear-gradient(#131313,#131313) padding-box, linear-gradient(90deg, rgba(10, 132, 255, 0.8) 0%, rgba(94, 92, 230, 0.8) 25%, rgba(191, 90, 242, 0.8) 50%, rgba(255, 55, 95, 0.8) 75%, rgba(255, 159, 10, 0.8) 94.71%) border-box",
                        border: "2px solid transparent",
                      }
                    : undefined
                }
              >
                {index + 1}
              </button>
            ))}
          </div>
        </div>

        {/* Right Panel */}
        <div className="flex-1 p-8 flex flex-col overflow-y-auto">
          {/* Question */}
          <div className="flex-1">
            <h3 className="text-xl font-semibold mb-6">
              Question {currentQuestionIndex + 1}:
            </h3>
            
            <p className="text-lg text-white/90 mb-8 leading-relaxed">
              {currentQuestion.text}
            </p>

            {/* Options */}
            <div className="space-y-4 mb-8">
              {currentQuestion.options.map((option, index) => (
                <label
                  key={index}
                  className={`flex items-center gap-4 p-4 rounded-lg cursor-pointer transition-colors ${
                    selectedOption === index
                      ? 'bg-[#FFFFFF1A] border border-white/30'
                      : 'bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] border border-transparent'
                  }`}
                >
                  {/* Visually-hidden native radio for accessibility */}
                  <input
                    type="radio"
                    name={`question-${currentQuestionIndex}`}
                    checked={selectedOption === index}
                    onChange={() => handleAnswerSelect(index)}
                    className="sr-only peer"
                  />
                  {/* Custom radio indicator with gradient border when selected */}
                  <span
                    className="relative w-5 h-5 rounded-full flex-shrink-0 border-2 border-[#FFFFFF40]"
                    style={
                      selectedOption === index
                        ? {
                            background:
                              'linear-gradient(#131313,#131313) padding-box, linear-gradient(90deg, rgba(10, 132, 255, 0.8) 0%, rgba(94, 92, 230, 0.8) 25%, rgba(191, 90, 242, 0.8) 50%, rgba(255, 55, 95, 0.8) 75%, rgba(255, 159, 10, 0.8) 94.71%) border-box',
                            border: '2px solid transparent',
                          }
                        : undefined
                    }
                    aria-hidden
                  >
                    {selectedOption === index && (
                      <span className="absolute inset-1 rounded-full bg-[#141414]" />
                    )}
                  </span>
                  <span className="text-white/90">{option.text}</span>
                </label>
              ))}
            </div>

            {/* Hint Section */}
            {showHint && (
              <div className="mb-6 p-4 rounded-lg bg-[#FFFFFF0F] border border-white/20">
                <div className="flex items-start gap-3">
                  <svg className="w-5 h-5 text-yellow-400 mt-0.5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
                  </svg>
                  <div>
                    <h4 className="font-medium text-white mb-1">Hint</h4>
                    <p className="text-white/80 text-sm">{currentQuestion.hint}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex justify-between mt-6 pb-4">
              <button
                onClick={() => setShowHint(!showHint)}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] transition-colors"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
                </svg>
                {showHint ? "Close Hint" : "View Hint"}
              </button>

              {isLastQuestion ? (
                <button
                  onClick={handleFinishQuiz}
                  disabled={isSubmitting || selectedOption === null}
                  className="px-6 py-2 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-white font-medium border border-transparent bg-clip-padding"
                  style={{
                    background:
                      'linear-gradient(#131313,#131313) padding-box, linear-gradient(90deg, #0A84FF 0%, #5E5CE6 25%, #BF5AF2 50%, #FF375F 75%, #FF9F0A 94.71%) border-box',
                  }}
                >
                  {isSubmitting ? "Submitting..." : "Finish Quiz"}
                </button>
              ) : (
                <button
                  onClick={handleNextQuestion}
                  disabled={selectedOption === null}
                  className="px-6 py-2 rounded-lg bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Next Question
                </button>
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
              <h4 className="text-lg font-semibold text-white">Leave quiz?</h4>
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
                  // No socket leave for solo quiz; just navigate out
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

export default QuizPlayPage;
