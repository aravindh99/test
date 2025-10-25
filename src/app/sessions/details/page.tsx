"use client";

import { useQuery } from "@tanstack/react-query";
import { useSearchParams, useRouter } from "next/navigation";
import axios from "axios";
import { useState } from "react";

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
	// New structure from learn-now flow
	detail?: string;
	revisionQuestions?: Array<{
		id: string;
		question: string;
		answer: string;
	}>;
};

function SessionDetailsPage() {
	const baseApiUrl = process.env.NEXT_PUBLIC_BASE_API;
	const searchParams = useSearchParams();
	const router = useRouter();
	const sessionId = searchParams.get('sessionId');
	const from = searchParams.get('from'); // Check if user came from sessions page

	// Fetch session details
  const { data, isLoading, isError } = useQuery({
		queryKey: ["session-details", sessionId],
    enabled: !!sessionId || true,
		queryFn: async (): Promise<SessionDetails> => {
      // Prefer data from learn-now flow if present
      try {
        const cached = sessionStorage.getItem('learnSessionDetail');
        if (cached) {
          const parsed = JSON.parse(cached);
          // Clear after reading
          sessionStorage.removeItem('learnSessionDetail');
          // Return new structure with detail and revisionQuestions
          return {
            session: {
              _id: parsed.sessionId || 'learn-now',
              userId: '', 
              sessionId: parsed.sessionId || '', 
              title: 'Session Details', 
              description: parsed.detail || '', 
              keywords: [], 
              chatDate: new Date().toISOString(), 
              createdAt: '', 
              updatedAt: '', 
              __v: 0
            },
            messages: [],
            detail: parsed.detail,
            revisionQuestions: parsed.revisionQuestions || []
          } as SessionDetails;
        }
      } catch {}
      if (!baseApiUrl || !sessionId) throw new Error("Missing");
      const res = await axios.get(`${baseApiUrl}/api/ix-user-service/chats/session/${sessionId}`);
      return res.data.data as SessionDetails;
		},
	});

	const session = data?.session;
	const messages = data?.messages || [];
	const detail = data?.detail;
	const revisionQuestions = data?.revisionQuestions || [];
	const [expandedQuestions, setExpandedQuestions] = useState<Set<string>>(new Set());

	const toggleQuestion = (id: string) => {
		const newExpanded = new Set(expandedQuestions);
		if (newExpanded.has(id)) {
			newExpanded.delete(id);
		} else {
			newExpanded.add(id);
		}
		setExpandedQuestions(newExpanded);
	};

	if (!sessionId) {
		return (
			<main className="min-h-[calc(100vh-80px)] bg-black text-white px-8 pb-12">
				<div className="max-w-7xl mx-auto pt-10">
					<div className="text-center text-white/70">No session ID provided.</div>
				</div>
			</main>
		);
	}

	if (isLoading) {
		return (
			<main className="min-h-[calc(100vh-80px)] bg-black text-white px-8 pb-12">
				<div className="max-w-7xl mx-auto pt-10">
					<div className="text-center text-white/70">Loading session details...</div>
				</div>
			</main>
		);
	}

	if (isError || !session) {
		return (
			<main className="min-h-[calc(100vh-80px)] bg-black text-white px-8 pb-12">
				<div className="max-w-7xl mx-auto pt-10">
					<div className="text-center text-white/70">Failed to load session details.</div>
				</div>
			</main>
		);
	}

	const chatDate = new Date(session.chatDate);
	const formattedDate = chatDate.toLocaleDateString('en-US', { 
		weekday: 'long', 
		year: 'numeric', 
		month: 'long', 
		day: 'numeric' 
	});

	return (
		<main className="min-h-[calc(100vh-80px)] bg-black text-white px-8 pb-12">
			<div className="max-w-7xl mx-auto pt-10">
				{/* Back Button */}
				<div className="mb-6">
					<button
						onClick={() => router.push('/sessions')}
						className="flex items-center space-x-2 text-white hover:text-purple-400 transition-colors"
						aria-label='Back to sessions' 
					>
						<svg
							width="24"
							height="24"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							strokeWidth="2"
							strokeLinecap="round"
							strokeLinejoin="round"
						>
							<path d="M19 12H5M12 19l-7-7 7-7" />
						</svg>
						<span className="text-lg font-medium">
							 Back to Sessions
						</span>
					</button>
				</div>

				{/* Header */}
				<div className="mb-8">
					<h1 className="text-4xl font-semibold mb-2">{session.title}</h1>
					<div className="text-sm text-white/70 mb-6">{formattedDate}</div>
					<div className="border-t border-[#FFFFFF14]"></div>
				</div>

				{/* Content based on data type */}
				{detail ? (
					<>
						{/* Detailed Description */}
						<div className="mb-8">
							<h2 className="text-2xl font-semibold mb-4">Overview</h2>
							<div className="bg-[#0c0c0c] border border-[#FFFFFF14] rounded-2xl p-6">
								<p className="text-white/80 leading-relaxed whitespace-pre-line">{detail}</p>
							</div>
						</div>

						{/* Revision Questions */}
						{revisionQuestions.length > 0 && (
							<div>
								<h2 className="text-2xl font-semibold mb-4">Revision Questions</h2>
								<div className="space-y-4">
									{revisionQuestions.map((q) => (
										<div key={q.id} className="bg-[#0c0c0c] border border-[#FFFFFF14] rounded-2xl overflow-hidden">
											<button
												onClick={() => toggleQuestion(q.id)}
												className="w-full px-6 py-4 flex items-center justify-between hover:bg-[#FFFFFF05] transition-colors"
											>
												<h3 className="text-lg font-medium text-left flex-1">{q.question}</h3>
												<svg
													className={`w-5 h-5 text-white/70 transition-transform ${expandedQuestions.has(q.id) ? 'rotate-180' : ''}`}
													fill="none"
													stroke="currentColor"
													viewBox="0 0 24 24"
												>
													<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
												</svg>
											</button>
											{expandedQuestions.has(q.id) && (
												<div className="px-6 pb-4 pt-2 border-t border-[#FFFFFF14]">
													<p className="text-white/70 leading-relaxed">{q.answer}</p>
												</div>
											)}
										</div>
									))}
								</div>
							</div>
						)}
					</>
				) : (
					/* Old session format with messages */
					<div className="space-y-6">
						{messages.map((msg) => {
							const msgTime = new Date(msg.chatDate);
							const timeString = msgTime.toLocaleTimeString('en-US', { 
								hour: '2-digit', 
								minute: '2-digit',
								hour12: true 
							});

							return (
								<article key={msg._id} className="bg-[#0c0c0c] border border-[#FFFFFF14] rounded-2xl p-6">
									<div className="flex items-start justify-between mb-4">
										<div className="flex-1">
											<div className="flex items-center justify-between mb-2">
												<h3 className="text-lg font-semibold">{msg.question}</h3>
											</div>
											<p className="text-white/70 text-sm mb-4">
												{msg.answer}
											</p>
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
				)}
			</div>
		</main>
	);
}

export default SessionDetailsPage;
