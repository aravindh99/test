"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";

interface SyllabusItem {
  syllabusId: string;
  syllabusTitle: string;
  filePath: string;
  startDate: string;
  examDate: string;
  startTime: string;
  endTime: string;
  createdAt: string;
  updatedAt: string;
  completionPercentage: number;
}

interface SyllabusResponse {
  data: {
    totalItems: number;
    totalPages: number;
    skip: number;
    limit: number;
    items: SyllabusItem[];
  };
  status: number;
  errors: null;
}

interface PlanDaySession { sessionId: string; time: string; title: string; summary: string; status: string }
interface PlanDaysResponse {
  data: {
    success: boolean;
    message: string;
    data: { syllabusId: string; totalPlanDays: number; planDays: Array<{ planId: string; date: string; sessions: PlanDaySession[] }> };
  };
  status: number;
  errors: null;
}

function SyllabusPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const baseApiUrl = process.env.NEXT_PUBLIC_BASE_API;
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string>("");
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [showDateSelection, setShowDateSelection] = useState(false);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [creationProgress, setCreationProgress] = useState(0);
  const [error, setError] = useState<string>("");
  const [loadingSessionId, setLoadingSessionId] = useState<string | null>(null);

  const currentUserId = useMemo(() => {
    try { const u = localStorage.getItem("user"); return u ? JSON.parse(u).userId as string : undefined; } catch { return undefined; }
  }, []);

  // Fetch syllabus list
  const { data: syllabusData } = useQuery<SyllabusResponse>({
    queryKey: ["syllabus", currentUserId],
    queryFn: async () => {
      if (!baseApiUrl || !currentUserId) throw new Error("Missing config/user");
      const res = await axios.get(`${baseApiUrl}/api/ix-ai-service/qa/syllabus/${encodeURIComponent(currentUserId)}?skip=0&limit=10`);
      return res.data as SyllabusResponse;
    },
    enabled: Boolean(baseApiUrl && currentUserId),
  });

  const syllabusItems = syllabusData?.data?.items || [];
  const [selected, setSelected] = useState<SyllabusItem | null>(null);
  useEffect(() => {
    if (!selected && syllabusItems.length > 0) setSelected(syllabusItems[0]);
  }, [syllabusItems, selected]);

  // Fetch plan days for selected syllabus (second GET API)
  const { data: planDaysRes } = useQuery<PlanDaysResponse>({
    queryKey: ["plan-days", selected?.syllabusId],
    queryFn: async () => {
      if (!baseApiUrl || !selected?.syllabusId) throw new Error("Missing data");
      const res = await axios.get(`${baseApiUrl}/api/ix-ai-service/qa/plan-days/syllabusId/${encodeURIComponent(selected.syllabusId)}`);
      return res.data as PlanDaysResponse;
    },
    enabled: Boolean(baseApiUrl && selected?.syllabusId),
  });

  const planDays = planDaysRes?.data?.data?.planDays || [];
  const [activeDayIdx, setActiveDayIdx] = useState(0);
  useEffect(() => { setActiveDayIdx(0); }, [selected?.syllabusId]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFileName(file.name);
      setUploadedFile(file);
    }
  };

  const handleNextClick = () => {
    if (uploadedFile) {
      setShowDateSelection(true);
    }
  };

  const formatDateForAPI = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const handleCreateSyllabus = async () => {
    if (!uploadedFile || !startDate || !endDate || !currentUserId || !baseApiUrl) {
      setError("Please fill in all required fields");
      return;
    }

    setIsCreating(true);
    setCreationProgress(0);
    setError("");

    try {
      const formData = new FormData();
      formData.append('file', uploadedFile);
      formData.append('startDate', formatDateForAPI(startDate));
      formData.append('examDate', formatDateForAPI(endDate));
      formData.append('userId', currentUserId);

      console.log("Creating study plan with:", {
        fileName: uploadedFile.name,
        startDate: formatDateForAPI(startDate),
        examDate: formatDateForAPI(endDate),
        userId: currentUserId,
        apiUrl: `${baseApiUrl}/api/ix-ai-service/qa/study-plan`
      });

      // Simulate progress
      const progressInterval = setInterval(() => {
        setCreationProgress(prev => {
          if (prev >= 90) {
            clearInterval(progressInterval);
            return prev;
          }
          return prev + 10;
        });
      }, 200);

      const response = await axios.post(
        `${baseApiUrl}/api/ix-ai-service/qa/study-plan`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        }
      );

      clearInterval(progressInterval);
      setCreationProgress(100);

      console.log("Study plan created:", response.data);

      // Wait a bit to show 100%
      await new Promise(resolve => setTimeout(resolve, 500));

      // Reset states
      setShowDateSelection(false);
      setUploadedFile(null);
      setSelectedFileName("");
      setStartDate(null);
      setEndDate(null);
      setIsCreating(false);
      setCreationProgress(0);
      setError("");

      // Refetch syllabus list
      queryClient.invalidateQueries({ queryKey: ["syllabus", currentUserId] });

    } catch (error: any) {
      console.error("Error creating study plan:", error);
      
      let errorMessage = "Failed to create study plan. Please try again.";
      if (error.response) {
        errorMessage = error.response.data?.message || error.response.data?.errors || errorMessage;
      } else if (error.request) {
        errorMessage = "Network error. Please check your connection and try again.";
      } else {
        errorMessage = error.message || errorMessage;
      }
      
      setError(errorMessage);
      setIsCreating(false);
      setCreationProgress(0);
    }
  };

  const getSyllabusIcon = (syllabusId: string) => {
    const icons = ["/syla.svg", "/syla1.svg", "/syla3.svg", "/syla4.svg"];
    const hash = syllabusId.split("").reduce((a, b) => { a = ((a << 5) - a) + b.charCodeAt(0); return a & a; }, 0);
    return icons[Math.abs(hash) % icons.length];
  };

  const handleLearnNow = async (sessionId: string) => {
    try {
      if (!baseApiUrl) {
        console.error("API URL not configured");
        return;
      }

      // Set loading state
      setLoadingSessionId(sessionId);

      // Call the POST API to get session details
      const response = await axios.post(
        `${baseApiUrl}/api/ix-ai-service/qa/sessions/detail`,
        { sessionId }
      );

      console.log("Session detail response:", response.data);

      // Update the session status to "completed" after successful API call
      queryClient.setQueryData<PlanDaysResponse>(["plan-days", selected?.syllabusId], (old) => {
        if (!old) return old;
        
        const updatedPlanDays = old.data.data.planDays.map(day => ({
          ...day,
          sessions: day.sessions.map(session =>
            session.sessionId === sessionId
              ? { ...session, status: "completed" }
              : session
          )
        }));

        return {
          ...old,
          data: {
            ...old.data,
            data: {
              ...old.data.data,
              planDays: updatedPlanDays
            }
          }
        };
      });

      // Store the response in sessionStorage for the details page
      if (typeof window !== 'undefined') {
        sessionStorage.setItem('learnSessionDetail', JSON.stringify({
          sessionId,
          detail: response.data.data.detail,
          revisionQuestions: response.data.data.revisionQuestions
        }));
      }

      // Navigate to session details page
      router.push(`/sessions/details?sessionId=${sessionId}`);
    } catch (error) {
      console.error("Error fetching session details:", error);
      setLoadingSessionId(null);
      alert("Failed to load session. Please try again.");
    }
  };

  const formatDate = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const getDaysBetween = (start?: string, end?: string) => {
    if (!start || !end) return 0;
    const sd = new Date(start); const ed = new Date(end);
    return Math.max(0, Math.ceil((ed.getTime() - sd.getTime()) / (1000*60*60*24)) + 1);
  };

  const totalSessions = planDays.reduce((sum, d) => sum + (d.sessions?.length || 0), 0);
  const totalHours = totalSessions; // 1 hour per session visual
  const totalDays = planDays.length || (selected ? getDaysBetween(selected.startDate, selected.examDate) : 0);

  // Calendar helpers (visual only)
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => new Date());
  const getCalendarDays = () => {
    const refDate = selected ? new Date(selected.startDate) : calendarMonth;
    const month = new Date(refDate.getFullYear(), refDate.getMonth(), 1);
    const firstDay = new Date(month);
    const startWeekday = firstDay.getDay(); // 0=Sun
    const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const days: { date: Date; inMonth: boolean }[] = [];
    for (let i = 0; i < startWeekday; i++) {
      const d = new Date(month); d.setDate(d.getDate() - (startWeekday - i)); days.push({ date: d, inMonth: false });
    }
    for (let i = 1; i <= daysInMonth; i++) { days.push({ date: new Date(month.getFullYear(), month.getMonth(), i), inMonth: true }); }
    while (days.length % 7 !== 0) { const last = days[days.length - 1].date; const d = new Date(last); d.setDate(d.getDate() + 1); days.push({ date: d, inMonth: false }); }
    return { days, month };
  };
  const isInSelectedRange = (d: Date) => {
    if (!selected) return false;
    const s = new Date(selected.startDate); const e = new Date(selected.examDate);
    const ds = new Date(d); [s,e,ds].forEach(x => x.setHours(0,0,0,0));
    return ds.getTime() >= s.getTime() && ds.getTime() <= e.getTime();
  };

  return (
    <main className="min-h-[calc(100vh-80px)] bg-black text-white px-6 py-8">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-8 lg:items-start">
          {/* Left column */}
          <div className="space-y-8">
            <div>
              <h1 className="text-4xl font-bold mb-4 text-white">Syllabus Notes</h1>
              <p className="text-white/70 text-lg">View all your personal details and account features here</p>
            </div>

            {/* Upload card (icon-only trigger) */}
            <div className="bg-[#0c0c0c] border border-[#FFFFFF14] rounded-2xl p-6">
              <div className="flex items-center gap-4">
                <button type="button" aria-label="Upload document" onClick={() => fileInputRef.current?.click()} className="w-16 h-16 bg-[#FFFFFF0F] rounded-xl flex items-center justify-center focus:outline-none">
                  <img src="/upload.svg" alt="Upload" className="w-8 h-8" />
                </button>
                <div className="flex-1">
                  <h3 className="text-white font-semibold text-lg mb-2">Upload Document</h3>
                  <p className="text-white/70 text-sm mb-3">Upload your syllabus/notes to generate a complete Course</p>
                  <input ref={fileInputRef} type="file" onChange={handleFileChange} className="hidden" accept=".pdf,.doc,.docx" />
                  {selectedFileName && (
                    <div className="flex items-center gap-3">
                      <span className="text-white/80 text-sm truncate max-w-[200px] block">{selectedFileName}</span>
                      <button
                        onClick={handleNextClick}
                        className="px-4 py-2 bg-gradient-to-r from-pink-500 via-purple-500 to-blue-500 rounded-lg text-white text-sm font-medium hover:opacity-90 transition-opacity"
                      >
                        Next
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* My Syllabus list */}
            <div>
              <h2 className="text-white text-xl font-semibold mb-4">My syllabus</h2>
              <div className="space-y-3 h-155 overflow-y-auto pr-2 no-scrollbar">
                {syllabusItems.map((item) => (
                  <button
                    key={item.syllabusId}
                    onClick={() => setSelected(item)}
                    className={`w-full text-left bg-[#0c0c0c] border rounded-2xl p-4 transition-all ${selected?.syllabusId === item.syllabusId ? "border-[#FFFFFF40] bg-[#FFFFFF0A]" : "border-[#FFFFFF14] hover:border-[#FFFFFF20]"}`}
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 flex items-center justify-center">
                        <img src={getSyllabusIcon(item.syllabusId)} alt="Syllabus" className="w-12 h-12" />
                      </div>
                      <div className="flex-1">
                        <h3 className="text-white font-medium mb-1 line-clamp-2">{item.syllabusTitle}</h3>
                        <p className="text-white/60 text-sm mb-2">Started : {formatDate(item.startDate)}</p>
                        <div className="flex items-center gap-3">
                          <div className="flex-1 bg-[#FFFFFF0F] rounded-full h-1.5">
                            <div className="h-1.5 rounded-full" style={{ width: `${item.completionPercentage}%`, background: "linear-gradient(90deg, #BF5AF2 0%, #FF9F0A 100%)" }} />
                          </div>
                          <span className="text-white/60 text-sm">{item.completionPercentage}% completed</span>
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right column */}
          <div className="space-y-6">
            {!showDateSelection ? (
              <>
            {/* How well do you know */}
            <div className="bg-[#0c0c0c] border border-[#FFFFFF14] rounded-2xl p-6">
              <h3 className="text-white text-xl font-semibold mb-4">How Well Do You Know Your Syllabus ?</h3>
              <h4 className="text-white text-lg font-medium mb-2">{selected?.syllabusTitle || ""}</h4>
              <p className="text-white/70 text-sm mb-4">Your Document consist of 15 major topics and below are the roadmap for each topic to be covered to improve your skills</p>

              <div className="border border-[#FFFFFF14] rounded-xl p-4 mb-6">
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                    <img src="/sugges.svg" alt="Suggestion" className="w-4 h-4" />
                  </div>
                  <div>
                    <h5 className="font-semibold mb-1 text-[#DEB940]">Suggestion</h5>
                    <p className="text-white/70 text-sm">Your Syllabus needs {totalHours} Hours so select your days you gonna learn your topics</p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 mb-2">
                <div className="bg-[#FFFFFF0F] border border-[#FFFFFF14] rounded-xl px-4 py-2" style={{ background: "linear-gradient(#0b0b0b,#0b0b0b) padding-box, linear-gradient(90deg, rgba(10,132,255,.8) 0%, rgba(94,92,230,.8) 25%, rgba(191,90,242,.8) 50%, rgba(255,55,95,.8) 75%, rgba(255,159,10,.8) 94.71%) border-box", border: "1px solid transparent" }}>
                  <span className="text-white text-sm">Start: {selected ? formatDate(selected.startDate) : ""}</span>
                </div>
                <div className="bg-[#FFFFFF0F] border border-[#FFFFFF14] rounded-xl px-4 py-2" style={{ background: "linear-gradient(#0b0b0b,#0b0b0b) padding-box, linear-gradient(90deg, rgba(10,132,255,.8) 0%, rgba(94,92,230,.8) 25%, rgba(191,90,242,.8) 50%, rgba(255,55,95,.8) 75%, rgba(255,159,10,.8) 94.71%) border-box", border: "1px solid transparent" }}>
                  <span className="text-white text-sm">End: {selected ? formatDate(selected.examDate) : ""}</span>
                </div>
                <div className="flex gap-3 mt-1 w-full sm:w-auto">
                  <div className="flex items-center gap-2 bg-[#0c0c0c] border border-[#FFFFFF14] rounded-xl px-4 py-2">
                    <img src="/file.svg" alt="Topics" className="w-4 h-4" />
                    <span className="text-white text-sm">{totalSessions} Topics</span>
                  </div>
                  <div className="flex items-center gap-2 bg-[#0c0c0c] border border-[#FFFFFF14] rounded-xl px-4 py-2">
                    <img src="/solar_keyboard-bold.svg" alt="Hours" className="w-4 h-4" />
                    <span className="text-white text-sm">{totalHours} Hrs</span>
                  </div>
                  <div className="flex items-center gap-2 bg-[#0c0c0c] border border-[#FFFFFF14] rounded-xl px-4 py-2">
                    <img src="/calendar.svg" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} alt="Days" className="w-4 h-4" />
                    <span className="text-white text-sm">{totalDays} Days</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Calendar Card - Commented out as start/end dates already shown in "How well do you know" card */}
            {/* <div className="bg-[#0c0c0c] border border-[#FFFFFF14] rounded-2xl p-6">
              <h3 className="text-white text-lg font-semibold mb-4">Select date</h3>
              {(() => {
                const { days, month } = getCalendarDays();
                const monthLabel = month.toLocaleDateString("en-US", { month: "long", year: "numeric" });
                const weeks: Array<Array<{date: Date; inMonth: boolean}>> = [];
                for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
                const sDate = selected ? new Date(selected.startDate) : null;
                const eDate = selected ? new Date(selected.examDate) : null;
                [sDate, eDate].forEach((d) => d && d.setHours(0,0,0,0));
                const gradient = "linear-gradient(135deg, #0A84FF 0%, #5E5CE6 25%, #BF5AF2 50%, #FF375F 75%, #FF9F0A 100%)";
                const dayHeaders = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
                
                return (
                  <div>
                    <div className="flex items-center justify-end mb-4">
                      <div className="text-white text-base font-medium px-4 py-2 rounded-full bg-black border border-white/10">{monthLabel} ▾</div>
                    </div>
                    
                    <div className="grid grid-cols-7 gap-2 mb-3 px-2">
                      {dayHeaders.map((day) => (
                        <div key={day} className="text-center text-white/50 text-xs font-medium">
                          {day}
                        </div>
                      ))}
                    </div>
                    
                    <div className="space-y-2">
                      {weeks.map((week, wi) => (
                        <div key={wi} className="grid grid-cols-7 gap-2">
                          {week.map(({date, inMonth}, di) => {
                            const d0 = new Date(date); d0.setHours(0,0,0,0);
                            const isRange = sDate && eDate && d0.getTime() >= sDate.getTime() && d0.getTime() <= eDate.getTime();
                            const isStart = sDate && d0.getTime() === sDate.getTime();
                            const isEnd = eDate && d0.getTime() === eDate.getTime();
                            
                            return (
                              <div key={di} className="flex items-center justify-center h-12">
                                {inMonth ? (
                                  <>
                                    {(isStart || isEnd) ? (
                                      <div className="w-12 h-12 rounded-full flex items-center justify-center" style={{ background: gradient }}>
                                        <span className="text-white text-base font-bold">{date.getDate()}</span>
                                      </div>
                                    ) : (
                                      <div className={`w-12 h-12 rounded-full flex items-center justify-center ${isRange ? 'bg-white/10' : ''}`}>
                                        <span className={`text-sm font-medium ${isRange ? 'text-white' : 'text-white/60'}`}>{date.getDate()}</span>
                                      </div>
                                    )}
                                  </>
                                ) : (
                                  <div className="w-12 h-12" />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div> */}

            {/* Learning Curve */}
            <div className="bg-[#0c0c0c] border border-[#FFFFFF14] rounded-2xl pt-6 pb-0 pr-6 pl-6">
              <h3 className="text-white text-lg font-semibold mb-4">Learning Curve</h3>
              <div className="flex items-center justify-between mb-3">
                <div className="text-white/70 text-sm">Day {Math.max(1, activeDayIdx + 1)} of {planDays.length || 1}</div>
                <div className="flex gap-2">
                  <button disabled={activeDayIdx <= 0} onClick={() => setActiveDayIdx((d) => Math.max(0, d - 1))} className="px-3 py-1 rounded bg-[#131313] border border-[#FFFFFF1A] text-white disabled:opacity-50">Prev</button>
                  <button disabled={activeDayIdx >= (planDays.length - 1)} onClick={() => setActiveDayIdx((d) => Math.min((planDays.length || 1) - 1, d + 1))} className="px-3 py-1 rounded bg-[#131313] border border-[#FFFFFF1A] text-white disabled:opacity-50">Next</button>
                </div>
              </div>
              <div className="space-y-2 h-[400px] overflow-y-auto pr-2 no-scrollbar">
                {(planDays?.[activeDayIdx]?.sessions || []).map((s) => (
                  <div key={s.sessionId} className="bg-[#1A1A1A] border border-[#FFFFFF14] rounded-xl p-3">
                    <div className="flex items-center gap-4">
                      <div className="text-white/70 text-sm font-medium w-16">{s.time}</div>
                      <div className="flex-1">
                        <h4 className="text-white font-medium text-sm mb-1">{s.title}</h4>
                        <div className="flex items-center gap-2">
                          {loadingSessionId === s.sessionId ? (
                            <button
                              disabled
                              className="text-yellow-400 text-xs font-medium cursor-wait"
                            >
                              Loading...
                            </button>
                          ) : s.status === "pending" ? (
                            <button
                              onClick={() => handleLearnNow(s.sessionId)}
                              className="text-blue-400 text-xs font-medium hover:text-blue-300 transition-colors"
                            >
                              Learn Now
                            </button>
                          ) : s.status === "completed" ? (
                            <button
                              onClick={() => handleLearnNow(s.sessionId)}
                              className="text-green-400 text-xs font-medium hover:text-green-300 transition-colors"
                            >
                              Already learnt
                            </button>
                          ) : null}
                          <span className="text-white/60 text-xs">{s.summary}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
              </>
            ) : (
              /* Date Selection Calendar */
              <div className="bg-[#0c0c0c] border border-[#FFFFFF14] rounded-2xl p-6">
                <h3 className="text-white text-lg font-semibold mb-4">Select Study Period</h3>
                <p className="text-white/70 text-sm mb-6">Choose your start date and exam date to create a personalized study plan</p>
                
                {/* Calendar Implementation */}
                {(() => {
                  const today = new Date();
                  today.setHours(0, 0, 0, 0);
                  const month = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1);
                  const firstDay = new Date(month);
                  const startWeekday = firstDay.getDay();
                  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
                  const days: { date: Date; inMonth: boolean }[] = [];
                  
                  for (let i = 0; i < startWeekday; i++) {
                    days.push({ date: new Date(), inMonth: false });
                  }
                  for (let i = 1; i <= daysInMonth; i++) {
                    days.push({ date: new Date(month.getFullYear(), month.getMonth(), i), inMonth: true });
                  }
                  while (days.length % 7 !== 0) {
                    days.push({ date: new Date(), inMonth: false });
                  }
                  
                  const weeks: Array<Array<{date: Date; inMonth: boolean}>> = [];
                  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
                  
                  const dayHeaders = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
                  const monthLabel = month.toLocaleDateString("en-US", { month: "long", year: "numeric" });
                  const gradient = "linear-gradient(135deg, #0A84FF 0%, #5E5CE6 25%, #BF5AF2 50%, #FF375F 75%, #FF9F0A 100%)";
                  
                  const handleDateClick = (date: Date) => {
                    const clickedDate = new Date(date);
                    clickedDate.setHours(0, 0, 0, 0);
                    
                    if (clickedDate < today) {
                      setError("Start date cannot be earlier than today");
                      return;
                    }
                    
                    if (!startDate) {
                      setStartDate(clickedDate);
                      setError(""); // Clear any previous errors
                    } else if (!endDate) {
                      if (clickedDate < startDate) {
                        // If end date is earlier than start date, make it the new start date
                        setStartDate(clickedDate);
                        setEndDate(null);
                        setError(""); // Clear any previous errors
                      } else {
                        setEndDate(clickedDate);
                        setError(""); // Clear any previous errors
                      }
                    } else {
                      // Reset and start over
                      setStartDate(clickedDate);
                      setEndDate(null);
                      setError(""); // Clear any previous errors
                    }
                  };
                  
                  const handlePrevMonth = () => {
                    setCalendarMonth(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
                  };
                  
                  const handleNextMonth = () => {
                    setCalendarMonth(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
                  };
                  
                  return (
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <button
                          onClick={handlePrevMonth}
                          className="px-3 py-1 rounded-lg bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] text-white text-sm transition-colors"
                        >
                          ← Prev
                        </button>
                        <div className="text-white text-base font-medium">{monthLabel}</div>
                        <button
                          onClick={handleNextMonth}
                          className="px-3 py-1 rounded-lg bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] text-white text-sm transition-colors"
                        >
                          Next →
                        </button>
                      </div>
                      
                      {/* Day Headers */}
                      <div className="grid grid-cols-7 gap-2 mb-3 px-2">
                        {dayHeaders.map((day) => (
                          <div key={day} className="text-center text-white/50 text-xs font-medium">
                            {day.slice(0, 3)}
                          </div>
                        ))}
                      </div>
                      
                      {/* Calendar Grid */}
                      <div className="space-y-2 mb-6">
                        {weeks.map((week, wi) => (
                          <div key={wi} className="grid grid-cols-7 gap-2">
                            {week.map(({date, inMonth}, di) => {
                              if (!inMonth) return <div key={di} className="h-12" />;
                              
                              const d0 = new Date(date);
                              d0.setHours(0, 0, 0, 0);
                              const isStart = startDate && d0.getTime() === startDate.getTime();
                              const isEnd = endDate && d0.getTime() === endDate.getTime();
                              const isInRange = startDate && endDate && d0.getTime() > startDate.getTime() && d0.getTime() < endDate.getTime();
                              const isPast = d0 < today;
                              
                              return (
                                <button
                                  key={di}
                                  onClick={() => !isPast && handleDateClick(date)}
                                  disabled={isPast}
                                  className={`h-12 rounded-lg flex items-center justify-center transition-all ${
                                    isPast ? 'text-white/20 cursor-not-allowed' : 'hover:bg-white/10 cursor-pointer'
                                  }`}
                                >
                                  {(isStart || isEnd) ? (
                                    <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: gradient }}>
                                      <span className="text-white text-sm font-bold">{date.getDate()}</span>
                                    </div>
                                  ) : (
                                    <div className={`w-10 h-10 rounded-full flex items-center justify-center ${isInRange ? 'bg-white/10' : ''}`}>
                                      <span className={`text-sm ${isInRange ? 'text-white' : 'text-white/60'}`}>{date.getDate()}</span>
                                    </div>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        ))}
                      </div>
                      
                      {/* Selected Dates Display */}
                      <div className="flex gap-4 mb-6">
                        <div className="flex-1">
                          <label className="text-white/70 text-xs mb-1 block">Start Date</label>
                          <div className="bg-white/5 rounded-lg px-4 py-2 border border-white/10">
                            <span className="text-white text-sm">
                              {startDate ? startDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Not selected'}
                            </span>
                          </div>
                        </div>
                        <div className="flex-1">
                          <label className="text-white/70 text-xs mb-1 block">Exam Date</label>
                          <div className="bg-white/5 rounded-lg px-4 py-2 border border-white/10">
                            <span className="text-white text-sm">
                              {endDate ? endDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Not selected'}
                            </span>
                          </div>
                        </div>
                      </div>
                      
                      {/* Error Message */}
                      {error && (
                        <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
                          <p className="text-red-400 text-sm">{error}</p>
                        </div>
                      )}
                      
                      {/* Create Syllabus Button */}
                      <button
                        onClick={handleCreateSyllabus}
                        disabled={!startDate || !endDate || isCreating}
                        className="w-full py-3 bg-gradient-to-r from-pink-500 via-purple-500 to-blue-500 rounded-lg text-white font-medium hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {isCreating ? `Creating... ${creationProgress}%` : 'Create Syllabus'}
                      </button>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

export default SyllabusPage;
