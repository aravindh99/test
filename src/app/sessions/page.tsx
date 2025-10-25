"use client";

import { useMemo, useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";

// API response for date-scoped sessions
type DateSessions = {
	date: string; // yyyy-mm-dd
	totalSessions: number;
	sessions: Array<{
		sessionId: string;
		title: string;
		keywords?: string[];
		chatDate: string;
		conversation?: Array<{ question: string; answer: string }>;
	}>;
};

// Details API response structure
type SessionDetails = {
	session: {
		_id: string;
		userId: string;
		sessionId: string;
		title: string;
		description: string;
		keywords: string[];
		chatDate: string;
		createdAt: string;
		updatedAt: string;
		__v: number;
	};
	messages: Array<{
		_id: string;
		sessionId: string;
		question: string;
		answer: string;
		chatId: string;
		chatDate: string;
		createdAt: string;
		updatedAt: string;
		__v: number;
	}>;
};

const dayNames = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"] as const;

function formatYMD(date: Date): string {
	const y = date.getFullYear();
	const m = `${date.getMonth() + 1}`.padStart(2, "0");
	const d = `${date.getDate()}`.padStart(2, "0");
	return `${y}-${m}-${d}`;
}

function getMonthMatrix(year: number, monthIdx0: number) {
	// Build a 6x7 grid (some cells may be outside current month)
	const first = new Date(year, monthIdx0, 1);
	const startDay = first.getDay();
	const daysInMonth = new Date(year, monthIdx0 + 1, 0).getDate();
	const prevDays = new Date(year, monthIdx0, 0).getDate();
	const cells: Array<{ date: Date; inMonth: boolean }>[] = [];
	let rows: Array<{ date: Date; inMonth: boolean }> = [];
	for (let i = 0; i < 42; i++) {
		const cellDay = i - startDay + 1;
		let cellDate: Date;
		let inMonth = true;
		if (cellDay <= 0) {
			cellDate = new Date(year, monthIdx0 - 1, prevDays + cellDay);
			inMonth = false;
		} else if (cellDay > daysInMonth) {
			cellDate = new Date(year, monthIdx0 + 1, cellDay - daysInMonth);
			inMonth = false;
		} else {
			cellDate = new Date(year, monthIdx0, cellDay);
		}
		rows.push({ date: cellDate, inMonth });
		if ((i + 1) % 7 === 0) {
			cells.push(rows);
			rows = [];
		}
	}
	return cells;
}

function SessionsPage() {
	const baseApiUrl = process.env.NEXT_PUBLIC_BASE_API;
	const [isClient, setIsClient] = useState(false);

	// userId from localStorage
	const userId = useMemo(() => {
		if (typeof window === "undefined") return null;
		try {
			const str = localStorage.getItem("user");
			const parsed = str ? JSON.parse(str) : null;
			return parsed?.userId || null;
		} catch {
			return null;
		}
	}, []);

	// Prevent hydration mismatch
	useEffect(() => {
		setIsClient(true);
	}, []);

	// calendar state
	const now = new Date();
	const [activeYear, setActiveYear] = useState<number>(now.getFullYear());
	const [activeMonthIdx0, setActiveMonthIdx0] = useState<number>(now.getMonth());
	const [selectedDate, setSelectedDate] = useState<string>(formatYMD(now));

	// Build month grid
	const monthGrid = useMemo(() => getMonthMatrix(activeYear, activeMonthIdx0), [activeYear, activeMonthIdx0]);
	const monthLabel = useMemo(() => new Date(activeYear, activeMonthIdx0, 1).toLocaleString(undefined, { month: "long", year: "numeric" }), [activeYear, activeMonthIdx0]);

	// Fetch sessions by selected date
	const { data, isLoading, isError, refetch } = useQuery({
		queryKey: ["sessions-by-date", userId, selectedDate],
		enabled: !!userId && !!selectedDate,
		queryFn: async (): Promise<DateSessions> => {
			if (!baseApiUrl) throw new Error("API URL not configured");
			if (!userId) throw new Error("User not found");
			const res = await axios.get(`${baseApiUrl}/api/ix-user-service/chats/user/${userId}/date/${selectedDate}`);
			return res.data.data as DateSessions;
		},
	});

	const sessions = data?.sessions || [];

	// Prevent hydration mismatch by not rendering until client-side
	if (!isClient) {
		return (
			<main className="min-h-[calc(100vh-80px)] bg-black text-white px-8 pb-12">
				<div className="max-w-7xl mx-auto pt-10">
					<div className="text-center text-white/70">Loading...</div>
				</div>
			</main>
		);
	}

	return (
		<main className="min-h-[calc(100vh-80px)] bg-black text-white px-8 pb-12">
			<div className="max-w-7xl mx-auto pt-10 grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-10">
				{/* Left: Title + Calendar */}
				<section>
					<h1 className="text-4xl font-semibold mb-2">Session Notes</h1>
					<p className="text-white/70 mb-6">View all your topic under this note</p>

					<div className="rounded-3xl border border-[#FFFFFF14] bg-[#0c0c0c] p-6">
						{/* Month header */}
						<div className="flex items-center justify-between mb-4">
							<div className="text-sm text-white/70">{new Date(selectedDate).toLocaleDateString(undefined, { weekday: "long" }).toUpperCase()}</div>
							<div className="flex items-center gap-2">
								<button
									className="px-2 py-1 rounded-lg bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A]"
									onClick={() => {
										const m = new Date(activeYear, activeMonthIdx0 - 1, 1);
										setActiveYear(m.getFullYear());
										setActiveMonthIdx0(m.getMonth());
									}}
									aria-label="Prev month"
								>
									‹
								</button>
								<div className="px-3 py-1 rounded-xl bg-[#FFFFFF0F] border border-[#FFFFFF14] text-white/90">
									{monthLabel}
								</div>
								<button
									className="px-2 py-1 rounded-lg bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A]"
									onClick={() => {
										const m = new Date(activeYear, activeMonthIdx0 + 1, 1);
										setActiveYear(m.getFullYear());
										setActiveMonthIdx0(m.getMonth());
									}}
									aria-label="Next month"
								>
									›
                        </button>
                    </div>
                    </div>

                    {/* Day names */}
						<div className="grid grid-cols-7 text-center text-xs text-white/60 mb-2">
							{dayNames.map((d) => (
								<div key={d} className="py-1">{d}</div>
							))}
						</div>
						{/* Dates grid */}
						<div className="grid grid-cols-7 gap-2">
							{monthGrid.flat().map(({ date, inMonth }) => {
								const ymd = formatYMD(date);
								const isSelected = ymd === selectedDate;
								return (
									<button
										key={ymd}
										onClick={() => setSelectedDate(ymd)}
										className={`h-10 rounded-xl text-sm transition-colors ${
											isSelected
												? "border bg-clip-padding"
												: inMonth
												? "bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A]"
												: "bg-transparent text-white/30"
										}`}
										style={
											isSelected
												? {
													background:
														"linear-gradient(#0b0b0b,#0b0b0b) padding-box, linear-gradient(90deg, rgba(10, 132, 255, 0.8) 0%, rgba(94, 92, 230, 0.8) 25%, rgba(191, 90, 242, 0.8) 50%, rgba(255, 55, 95, 0.8) 75%, rgba(255, 159, 10, 0.8) 94.71%) border-box",
													border: "1px solid transparent",
												}
											: undefined
										}
									>
										{date.getDate()}
									</button>
								);
							})}
						</div>
					</div>
				</section>

				{/* Right: Sessions list for day */}
				<section>
					<div className="mb-6">
						<h2 className="text-2xl font-semibold">All Topics</h2>
					</div>

					{isLoading && (
						<div className="grid md:grid-cols-2 gap-6">
							{Array.from({ length: 4 }).map((_, i) => (
								<div key={i} className="h-48 rounded-2xl border border-[#FFFFFF14] bg-[#0c0c0c] animate-pulse" />
							))}
						</div>
					)}

					{isError && (
						<div className="text-white/70">Failed to load. Try again.</div>
					)}

                    {!isLoading && !isError && (
                        <div className="max-h-[600px] overflow-y-auto no-scrollbar pr-2">
                            <div className="grid md:grid-cols-2 gap-6">
                            {sessions.map((s) => {
								const snippet = s.conversation?.[0]?.answer || s.conversation?.[0]?.question || "No description available";
								const chatDate = new Date(s.chatDate);
								const timeString = typeof window !== 'undefined' 
									? chatDate.toLocaleTimeString('en-US', { 
										hour: '2-digit', 
										minute: '2-digit',
										hour12: true 
									})
									: '00:00 AM';
								
								return (
									<article key={s.sessionId} className="bg-[#0c0c0c] border border-[#FFFFFF14] rounded-2xl p-6">
										<div className="flex items-start justify-between mb-4">
											<div className="flex-1">
												<div className="flex items-center justify-between mb-2">
													<h3 className="text-lg font-semibold">{s.title}</h3>
												</div>
												<p className="text-white/70 text-sm mb-2 line-clamp-1">
													{snippet}
												</p>
												<span className="text-blue-400 text-sm cursor-pointer mb-2 inline-block" onClick={() => window.location.href = `/sessions/details?sessionId=${s.sessionId}&from=sessions`}>
													Read more
												</span>
												<div className="flex flex-wrap gap-2 mb-4">
													{(s.keywords || []).slice(0, 3).map((k, idx) => (
														<span key={idx} className="px-3 py-1 rounded-full text-xs bg-[#FFFFFF0F] border border-[#FFFFFF14] text-white/90">
															{k}
														</span>
													))}
												</div>
												<div className="flex items-center gap-4 text-xs text-white/50">
													<div className="flex items-center gap-1">
														<svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
															<path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
														</svg>
														{timeString}
													</div>
													
												</div>
											</div>
										</div>
									</article>
								);
                            })}
                            </div>
                        </div>
					)}
				</section>
			</div>

		</main>
	);
}

export default SessionsPage;