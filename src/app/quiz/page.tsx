"use client";

import { useMemo, useState, useCallback, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { useRouter } from "next/navigation";
import { getBaseApiUrl, getCurrentUser } from "@/lib/utils";

type Interest = {
  interestsId: string;
  interestName: string;
  interestS3Filename?: string | null;
  totalSessions: number;
};

type SessionItem = {
  sessionId: string;
  title: string;
  description: string;
  keywords?: string[];
  chatDate?: string;
  createdAt: string;
  updatedAt: string;
};

type InterestSessionsResponse = {
  interestsId: string;
  interestName: string;
  interestS3Filename?: string | null;
  totalSessions: number;
  sessions: {
    totalItems: number;
    totalPages: number;
    skip: number;
    limit: number;
    items: SessionItem[];
  };
};

type RecentSession = {
  _id: string;
  sessionId: string;
  mode: string;
  difficulty: string;
  gameMode: string;
  questions: any[];
  title: string;
  createdAt: string;
  updatedAt: string;
};

type RecentSessionsResponse = {
  data: {
    totalItems: number;
    totalPages: number;
    skip: number;
    limit: number;
    items: RecentSession[];
  };
};

const CustomQuizModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onStart: (config: { difficulty: string; questionCount: number; title: string }) => void;
}> = ({ isOpen, onClose, onStart }) => {
  const router = useRouter();
  const [difficulty, setDifficulty] = useState("easy");
  const [questionCount, setQuestionCount] = useState(5);
  const [title, setTitle] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const handleSubmit = async () => {
    if (uploadedFile) {
      // Call API with file upload
      setIsUploading(true);
      try {
        const baseApiUrl = process.env.NEXT_PUBLIC_BASE_API;
        const userStr = typeof window !== "undefined" ? localStorage.getItem("user") : null;
        const parsedUser = userStr ? JSON.parse(userStr) : null;
        const userId = parsedUser?.userId || "guest";

        const formData = new FormData();
        formData.append('attachment', uploadedFile);
        formData.append('mode', 'quiz-rally');
        formData.append('difficulty', difficulty);
        formData.append('questionCount', questionCount.toString());
        formData.append('creatorUserId', userId);
        formData.append('gameMode', 'solo');

        const response = await axios.post(
          `${baseApiUrl}/api/ix-ai-service/quiz/quiz-rally/questions`,
          formData,
          {
            headers: {
              'Content-Type': 'multipart/form-data',
            },
          }
        );

        // Store quiz data in sessionStorage and navigate
        const quizData = response.data?.data;
        if (quizData?.sessionId) {
          sessionStorage.setItem('quizData', JSON.stringify(quizData));
          router.push(`/quiz/play?sessionId=${quizData.sessionId}`);
        }
        onClose();
      } catch (error) {
        console.error("Error uploading file:", error);
        alert("Failed to create quiz with file. Please try again.");
      } finally {
        setIsUploading(false);
      }
    } else {
      // Normal flow without file
      const finalTitle = title.trim() || "Quantum Physics and Nuclear Physics";
      onStart({ difficulty, questionCount, title: finalTitle });
      onClose();
    }
  };

  const handleFileUpload = useCallback(() => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.pdf,.doc,.docx,.txt';
    input.onchange = (e: Event) => {
      const target = e.target as HTMLInputElement;
      const file = target.files?.[0];
      if (file) {
        setUploadedFile(file);
        setTitle(""); // Clear title when file is uploaded
      }
    };
    input.click();
  }, []);

  const handleRemoveFile = useCallback(() => {
    setUploadedFile(null);
  }, []);

  const handleVoiceInput = useCallback(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      alert("Speech recognition is not supported in your browser");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = "en-US";

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setTitle(transcript);
      setIsListening(false);
    };

    recognition.onerror = (event: any) => {
      if (event.error !== 'aborted' && event.error !== 'no-speech') {
        console.error("Speech recognition error:", event.error);
      }
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognition.start();
  }, []);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-black border border-white/20 rounded-2xl p-8 max-w-md w-full mx-4">
        <h2 className="text-2xl font-semibold text-white mb-6">Create a Quiz</h2>
        
        {/* Difficulty Level */}
        <div className="mb-6">
          <h3 className="text-lg font-medium text-white mb-3">Difficulty Level</h3>
          <div className="flex gap-3">
            {["easy", "medium", "hard"].map((level) => (
              <button
                key={level}
                onClick={() => setDifficulty(level)}
                aria-pressed={difficulty === level}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  difficulty === level
                    ? "border border-transparent bg-clip-padding text-white"
                    : "border border-[#FFFFFF1A] bg-[#FFFFFF0F] text-white/80 hover:text-white"
                }`}
                style={
                  difficulty === level
                    ? {
                        background:
                          "linear-gradient(#131313,#131313) padding-box, linear-gradient(90deg, rgba(10, 132, 255, 0.8) 0%, rgba(94, 92, 230, 0.8) 25%, rgba(191, 90, 242, 0.8) 50%, rgba(255, 55, 95, 0.8) 75%, rgba(255, 159, 10, 0.8) 94.71%) border-box",
                        border: "1px solid transparent",
                      }
                    : undefined
                }
              >
                {level.charAt(0).toUpperCase() + level.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {/* Number of Questions */}
        <div className="mb-6">
          <h3 className="text-lg font-medium text-white mb-3">No of Questions</h3>
          <div className="grid grid-cols-3 gap-2">
            {[5, 10, 15, 25, 30].map((count) => (
              <button
                key={count}
                onClick={() => setQuestionCount(count)}
                aria-pressed={questionCount === count}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  questionCount === count
                    ? "border border-transparent bg-clip-padding text-white"
                    : "border border-[#FFFFFF1A] bg-[#FFFFFF0F] text-white/80 hover:text-white"
                }`}
                style={
                  questionCount === count
                    ? {
                        background:
                          "linear-gradient(#131313,#131313) padding-box, linear-gradient(90deg, rgba(10, 132, 255, 0.8) 0%, rgba(94, 92, 230, 0.8) 25%, rgba(191, 90, 242, 0.8) 50%, rgba(255, 55, 95, 0.8) 75%, rgba(255, 159, 10, 0.8) 94.71%) border-box",
                        border: "1px solid transparent",
                      }
                    : undefined
                }
              >
                {count} Questions
              </button>
            ))}
          </div>
        </div>

        {/* Core Topics */}
        <div className="mb-6">
          <h3 className="text-lg font-medium text-white mb-3">Core Topics Learning Objectives</h3>
          <div className="relative">
            <input
              type="text"
              value={uploadedFile ? uploadedFile.name : title}
              onChange={(e) => !uploadedFile && setTitle(e.target.value)}
              disabled={!!uploadedFile}
              className="w-full px-4 py-3 bg-[#FFFFFF0F] border border-white/20 rounded-lg text-white placeholder-white/60 focus:outline-none focus:border-white/40 disabled:opacity-70 disabled:cursor-not-allowed"
              placeholder="Enter topics..."
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex gap-2">
              {uploadedFile ? (
                <button 
                  onClick={handleRemoveFile}
                  className="w-6 h-6 text-red-500 hover:text-red-400"
                  aria-label="Remove file"
                >
                  <svg fill="currentColor" viewBox="0 0 24 24">
                    <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
                  </svg>
                </button>
              ) : (
                <>
                  <button 
                    onClick={handleFileUpload}
                    className="w-6 h-6 text-white/60 hover:text-white"
                    aria-label="Upload file"
                  >
                    <svg fill="currentColor" viewBox="0 0 24 24">
                      <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/>
                    </svg>
                  </button>
                  <button 
                    onClick={handleVoiceInput}
                    className={`w-6 h-6 transition-colors ${isListening ? 'text-red-500 animate-pulse' : 'text-white/60 hover:text-white'}`}
                    aria-label={isListening ? "Listening..." : "Voice input"}
                  >
                    <svg fill="currentColor" viewBox="0 0 24 24">
                      <path d="M12 14c1.66 0 2.99-1.34 2.99-3L15 5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z"/>
                    </svg>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3 mt-6">
          <button
            onClick={onClose}
            disabled={isUploading}
            className="flex-1 px-4 py-2 rounded-lg bg-[#FFFFFF0F] text-white hover:bg-[#FFFFFF1A] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={isUploading}
            className="flex-1 px-4 py-2 rounded-lg bg-[#FFFFFF0F] text-white hover:bg-[#FFFFFF1A] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isUploading ? "Creating Quiz..." : "Start Quiz"}
          </button>
        </div>
      </div>
    </div>
  );
};

const Chip: React.FC<{
  label: string;
  active?: boolean;
  onClick?: () => void;
}> = ({ label, active, onClick }) => {
  return (
    <button
      type="button"
      aria-label={`Filter by ${label}`}
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") onClick?.();
      }}
      className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm whitespace-nowrap transition-colors ${
        active
          ? "border border-transparent bg-clip-padding"
          : "border border-[#FFFFFF1A] bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A]"
      }`}
      style={
        active
          ? {
              background:
                "linear-gradient(#131313,#131313) padding-box, linear-gradient(90deg, rgba(10, 132, 255, 0.8) 0%, rgba(94, 92, 230, 0.8) 25%, rgba(191, 90, 242, 0.8) 50%, rgba(255, 55, 95, 0.8) 75%, rgba(255, 159, 10, 0.8) 94.71%) border-box",
              border: "1px solid transparent",
            }
          : undefined
      }
    >
      {/* Placeholder icon dot */}
      <span className="w-2 h-2 rounded-full bg-white/70" aria-hidden />
      <span className="text-white/90">{label}</span>
    </button>
  );
};

function QuizPage() {
  const router = useRouter();
  const baseApiUrl = getBaseApiUrl();
  const [selectedInterestId, setSelectedInterestId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(0);
  const [isCustomModalOpen, setIsCustomModalOpen] = useState(false);
  const cardsPerPage = 6;


  const { data: interestsData, isLoading: isLoadingInterests } = useQuery({
    queryKey: ["user-interests"],
    queryFn: async () => {
      const u = getCurrentUser();
      const userId = u?.userId || "guest";
      const res = await axios.get(
        `${baseApiUrl}/api/ix-user-service/chats/user-interests`,
        { params: { userId } }
      );
      return res.data?.data as {
        totalItems: number;
        totalPages: number;
        skip: number;
        limit: number;
        items: Interest[];
      };
    },
    staleTime: 5 * 60 * 1000,
  });

  // Auto-select first interest when interests load
  useEffect(() => {
    if (interestsData?.items && interestsData.items.length > 0 && !selectedInterestId) {
      setSelectedInterestId(interestsData.items[0].interestsId);
    }
  }, [interestsData, selectedInterestId]);

  const { data: sessionsData, isLoading: isLoadingSessions, isError, refetch } = useQuery({
    queryKey: ["interest-sessions", selectedInterestId, currentPage],
    queryFn: async () => {
      const u = getCurrentUser();
      const userId = u?.userId || "guest";
      const res = await axios.get(
        `${baseApiUrl}/api/ix-user-service/chats/user-interests`,
        {
          params: {
            userId,
            interestsId: selectedInterestId,
            skip: currentPage * cardsPerPage,
            limit: cardsPerPage,
          },
        }
      );
      return res.data?.data as InterestSessionsResponse;
    },
    enabled: !!selectedInterestId,
    staleTime: 5 * 60 * 1000,
  });

  // Recent sessions query
  const { data: recentSessionsData, isLoading: isLoadingRecentSessions, refetch: refetchRecentSessions } = useQuery({
    queryKey: ["recent-sessions"],
    queryFn: async () => {
      const u = getCurrentUser();
      const userId = u?.userId || "guest";
      const res = await axios.get(
        `${baseApiUrl}/api/ix-ai-service/quiz/sessions`,
        {
          params: {
            userId,
            skip: 0,
            limit: 10,
            gameMode: "solo",
          },
        }
      );
      return res.data as RecentSessionsResponse;
    },
    staleTime: 2 * 60 * 1000, // 2 minutes
  });

  const displayCards = useMemo(() => sessionsData?.sessions?.items ?? [], [sessionsData]);
  const totalPages = sessionsData?.sessions?.totalPages ?? 1;
  const currentInterestImage = sessionsData?.interestS3Filename;

  const handlePrev = useCallback(() => {
    setCurrentPage((p) => Math.max(0, p - 1));
  }, []);

  const handleNext = useCallback(() => {
    setCurrentPage((p) => Math.min(totalPages - 1, p + 1));
  }, [totalPages]);

  const handlePlayNow = useCallback((title: string, imageUrl?: string | null) => {
    // Save background image for results page
    if (imageUrl && typeof window !== "undefined") {
      sessionStorage.setItem("quizBgImage", imageUrl);
    }
    
    const params = new URLSearchParams({
      title: title,
      difficulty: "easy",
      questionCount: "10"
    });
    router.push(`/quiz/play?${params.toString()}`);
  }, [router]);

  const handleCustomQuiz = useCallback((config: { difficulty: string; questionCount: number; title: string }) => {
    const params = new URLSearchParams({
      title: config.title,
      difficulty: config.difficulty,
      questionCount: config.questionCount.toString()
    });
    router.push(`/quiz/play?${params.toString()}`);
  }, [router]);

  return (
    <main className="min-h-screen bg-black text-white px-8 pb-12">
      <section className="max-w-7xl mx-auto pt-10">
        <h1 className="text-4xl font-semibold text-center mb-8">Quizzes</h1>

        {/* Interests chips and Create a Quiz button */}
        <div className="flex items-center justify-between flex-wrap gap-4 mb-10">
          <div className="flex items-center gap-3 flex-wrap">
            {(interestsData?.items || []).map((interest) => (
              <Chip
                key={interest.interestsId}
                label={interest.interestName}
                active={selectedInterestId === interest.interestsId}
                onClick={() => {
                  setSelectedInterestId(interest.interestsId);
                  setCurrentPage(0);
                }}
              />
            ))}
          </div>
          {(interestsData?.items?.length || 0) > 0 && (
            <button
              onClick={() => setIsCustomModalOpen(true)}
              className="gradient-border relative overflow-hidden cursor-pointer inline-flex items-center justify-center rounded-full select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 px-6 py-3 whitespace-nowrap"
            >
              <span className="relative z-[2] text-white font-medium">Create a Quiz</span>
            </button>
          )}
        </div>

        {/* Centered Create a Quiz card when no interests */}
        {!isLoadingInterests && interestsData?.items?.length === 0 && (
          <div className="flex justify-center mb-10">
            <div className="w-full max-w-md p-[1px] rounded-2xl bg-gradient-to-r from-[#0A84FF] via-[#5E5CE6] via-[#BF5AF2] to-[#FF375F] to-[#FF9F0A]">
              <div className="bg-[#0f0f0f] rounded-2xl p-8 text-center">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gradient-to-r from-[#0A84FF] via-[#5E5CE6] via-[#BF5AF2] to-[#FF375F] to-[#FF9F0A] flex items-center justify-center">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M9 12L11 14L15 10M21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3C16.9706 3 21 7.02944 21 12Z" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </div>
                <h3 className="text-xl font-semibold text-white mb-2">Create Your Quiz</h3>
                <p className="text-white/70 text-sm mb-6">Start with a custom quiz tailored to your learning needs</p>
                <div className="w-full p-[1px] rounded-xl bg-gradient-to-r from-[#0A84FF] via-[#5E5CE6] via-[#BF5AF2] to-[#FF375F] to-[#FF9F0A]">
                  <button
                    onClick={() => setIsCustomModalOpen(true)}
                    className="w-full px-6 py-3 rounded-xl bg-[#0f0f0f] text-white font-medium transition-all duration-200 hover:bg-[#1a1a1a] transform hover:scale-105"
                  >
                    Create a Quiz
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Cards grid with horizontal scroll on overflow */}

        {/* Cards grid with horizontal scroll on overflow */}
        <div className="relative">
          {(isLoadingInterests || isLoadingSessions) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-[320px] rounded-2xl bg-[#FFFFFF0F] border border-[#FFFFFF1A] animate-pulse" />
              ))}
            </div>
          )}

          {isError && (
            <div className="text-center text-white/70">
              Failed to load. <button className="underline" onClick={() => refetch()}>Retry</button>
            </div>
          )}

          {!isLoadingInterests && !isLoadingSessions && !isError && (
            <div className="overflow-x-auto">
              {(displayCards.length === 0) ? (
                <div className="text-center text-white/70 py-12">
                  No quiz sessions found.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 min-w-max lg:min-w-0">
                  {displayCards.map((session) => {
                    return (
                      <article
                        key={session.sessionId}
                        className="rounded-2xl border border-[#FFFFFF1A] bg-[#0f0f0f] overflow-hidden flex flex-col"
                      >
                        {currentInterestImage ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={currentInterestImage}
                            alt="Interest"
                            className="w-full h-40 object-cover"
                          />
                        ) : (
                          <div className="w-full h-40 bg-[#131313]" />
                        )}
                        <div className="p-5 flex-1 flex flex-col">
                          <h3 className="text-white/95 font-medium mb-1 line-clamp-2">{session.title}</h3>
                          <p className="text-white/70 text-sm line-clamp-2 mb-4">{session.description}</p>
                          <div className="mt-auto flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => handlePlayNow(session.title, currentInterestImage)}
                              className="px-4 py-2 rounded-lg bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] transition-colors"
                              aria-label={`Play now: ${session.title}`}
                            >
                              Play now
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Pagination */}
        {!isLoadingInterests && !isLoadingSessions && !isError && displayCards.length > 0 && (
          <div className="mt-6 flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
              disabled={currentPage === 0}
              className="px-6 py-2 rounded-lg bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-white"
              aria-label="Previous page"
            >
              Prev
            </button>
            <span className="text-white/70 text-sm">
              Page {currentPage + 1} of {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min((totalPages || 1) - 1, p + 1))}
              disabled={currentPage >= (totalPages || 1) - 1}
              className="px-6 py-2 rounded-lg bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-white"
              aria-label="Next page"
            >
              Next
            </button>
          </div>
        )}

        {/* Recent Sessions Section */}
        <section className="mt-12">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-semibold text-white">Your Recent Sessions</h2>
            <button
              onClick={() => refetchRecentSessions()}
              disabled={isLoadingRecentSessions}
              className="px-4 py-2 rounded-lg bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] transition-colors text-white text-sm flex items-center gap-2 disabled:opacity-50"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Refresh
            </button>
          </div>

          {isLoadingRecentSessions ? (
            <div className="flex gap-4 overflow-x-auto pb-4 thin-dark-scrollbar">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex-shrink-0 w-80 h-48 rounded-2xl bg-[#FFFFFF0F] border border-[#FFFFFF1A] animate-pulse" />
              ))}
            </div>
          ) : recentSessionsData?.data?.items && recentSessionsData.data.items.length > 0 ? (
            <div className="flex gap-4 overflow-x-auto pb-4 thin-dark-scrollbar">
              {recentSessionsData.data.items.map((session) => (
                <div
                  key={session._id}
                  className="flex-shrink-0 w-80 rounded-2xl border border-[#FFFFFF1A] bg-[#0f0f0f] p-6 hover:bg-[#1a1a1a] transition-colors"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h3 className="text-white font-medium text-lg line-clamp-1 mb-1">{session.title}</h3>
                      <p className="text-white/60 text-sm capitalize">{session.difficulty} • {session.mode}</p>
                    </div>
                    <div className="text-white/40 text-xs">
                      {new Date(session.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                  
                  <div className="mb-4">
                    <div className="flex items-center gap-2 text-white/70 text-sm">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                      </svg>
                      {session.questions?.length || 0} Questions
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        const params = new URLSearchParams({
                          sessionId: session.sessionId,
                          mode: session.mode,
                          difficulty: session.difficulty,
                          questionCount: (session.questions?.length || 0).toString(),
                          title: session.title,
                        });
                        router.push(`/quiz/play?${params.toString()}`);
                      }}
                      className="flex-1 px-4 py-2 rounded-lg bg-gradient-to-r from-[#FF375F] to-[#FF9F0A] hover:opacity-90 transition-opacity text-white font-medium text-sm"
                    >
                      Play Again
                    </button>
                    <button
                      onClick={() => {
                        // Copy session ID to clipboard
                        navigator.clipboard.writeText(session.sessionId);
                        // Show a subtle notification instead of alert
                        const button = event.currentTarget;
                        const originalContent = button.innerHTML;
                        button.innerHTML = `
                          <div class="flex flex-col items-center gap-1">
                            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path>
                            </svg>
                            <span class="text-xs">Copied</span>
                          </div>
                        `;
                        button.className = "px-3 py-2 rounded-lg bg-green-500/20 hover:bg-green-500/30 transition-colors text-green-400";
                        setTimeout(() => {
                          button.innerHTML = originalContent;
                          button.className = "px-3 py-2 rounded-lg bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] transition-colors text-white/70";
                        }, 2000);
                      }}
                      className="px-3 py-2 rounded-lg bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] transition-colors text-white/70"
                      title="Copy Session ID"
                    >
                      <div className="flex flex-col items-center gap-1">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                        </svg>
                        <span className="text-xs">Copy</span>
                      </div>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center text-white/70 py-12">
              No recent sessions found.
            </div>
          )}
        </section>
      </section>

      {/* Create a Quiz Modal */}
      <CustomQuizModal
        isOpen={isCustomModalOpen}
        onClose={() => setIsCustomModalOpen(false)}
        onStart={handleCustomQuiz}
      />

      {/* Gradient border styles */}
      <style jsx>{`
        .gradient-border::before {
          content: '';
          position: absolute;
          inset: 0;
          border-radius: inherit;
          background-image: conic-gradient(from var(--angle, 0deg), #3B82F6 0%, #8B5CF6 19.71%, #A855F7 39.9%, #EC4899 59.62%, #EF4444 78.37%, #EAB308 94.71%, #3B82F6 100%);
          z-index: 0;
          animation: spin 3s linear infinite;
        }

        .gradient-border::after {
          content: '';
          position: absolute;
          inset: 2px; 
          border-radius: inherit;
          background: #111111; 
          z-index: 1;
        }

        @keyframes spin {
          from { --angle: 0deg; }
          to { --angle: 360deg; }
        }
      `}</style>
    </main>
  );
}

export default QuizPage;


