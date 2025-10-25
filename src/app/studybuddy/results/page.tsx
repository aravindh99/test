"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { useState, useEffect, useMemo } from "react";
import { socketEmit } from "@/lib/socket";

interface LeaderboardEntry {
	userId: string;
	userName: string;
	score: number;
	rank: number;
}

function StudyBuddyResultsPage() {
	const searchParams = useSearchParams();
	const router = useRouter();
	const sessionId = searchParams.get("sessionId") || "";

	const [results, setResults] = useState<any>(null);
	const [showAllPlayers, setShowAllPlayers] = useState(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);

	const currentUserId = useMemo(() => {
		try {
			const u = localStorage.getItem("user");
			return u ? JSON.parse(u).userId as string : "guest";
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
		const stored = sessionStorage.getItem('gameResults');
		if (stored) {
			const data = JSON.parse(stored);
			setResults(data);
		} else {
			router.replace('/studybuddy');
		}
	}, [router]);

	if (!results) {
		return (
			<div className="min-h-screen bg-black text-white flex items-center justify-center">
				<p>Loading results...</p>
			</div>
		);
	}

    // Normalize results for both rally/duel/fill-gaps (leaderboard) and explain modes (array)
    const rawResults = results?.results;
    let normalizedLeaderboard: Array<{ userId: string; userName: string; score?: number; rank: number }>= [];
    if (rawResults?.leaderboard && Array.isArray(rawResults.leaderboard)) {
        normalizedLeaderboard = rawResults.leaderboard;
    } else if (Array.isArray(rawResults)) {
        // For explain modes: build a simple ranking from players order
        const players: Array<{ userId: string; userName: string }> = results.players || [];
        normalizedLeaderboard = players.map((p, idx) => ({ userId: p.userId, userName: p.userName, rank: idx + 1 }));
    } else {
        const players: Array<{ userId: string; userName: string }> = results.players || [];
        normalizedLeaderboard = players.map((p, idx) => ({ userId: p.userId, userName: p.userName, rank: idx + 1 }));
    }

    const leaderboard = normalizedLeaderboard;
    const top3 = leaderboard.slice(0, 3);
    const rest = leaderboard.slice(3);
	const displayedRest = showAllPlayers ? rest : rest.slice(0, 4);
	
	const winner = top3[0];
	const isWinner = winner && winner.userId === currentUserId;

	// Podium order: 2nd, 1st, 3rd
	const podiumPlayers = [top3[1], top3[0], top3[2]].filter(Boolean);

	// Player avatars
	const playerAvatars = ["/s (1).svg", "/s (9).svg", "/s (10).svg", "/s (11).svg"];

    // Build lookup of userId -> userName from players array (if provided)
    const playerNameMap: Record<string, string> = Array.isArray(results?.players)
        ? results.players.reduce((acc: any, p: any) => { acc[p.userId] = p.userName; return acc; }, {})
        : {};

    // Helper to compute display name
    const getDisplayName = (userId: string, fallback: string) => {
        const source = playerNameMap[userId] || fallback || '';
        let n = source.trim();
        if (!n) return 'Guest';
        // If it looks like an email, take part before @
        if (n.includes('@')) {
            n = n.split('@')[0];
        }
        if (n.toLowerCase().startsWith('guest')) return 'Guest';
        return n.split(' ')[0];
    };

    return (
        <main className="min-h-screen bg-black text-white p-8 relative">
            {/* Top-right close (leave) */}
            <button
                type="button"
                aria-label="Leave results"
                onClick={() => setShowLeaveConfirm(true)}
                className="absolute top-4 right-4 w-9 h-9 rounded-full hover:bg-[#FFFFFF1A] flex items-center justify-center focus:outline-none"
            >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M18 6L6 18M6 6l12 12" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
            </button>
            {/* Top bar with Back button (left) */}
            <div className="max-w-7xl mx-auto mb-6">
                <button
                    onClick={() => {
                        try {
                            const u = typeof window !== 'undefined' ? localStorage.getItem('user') : null;
                            const userId = u ? JSON.parse(u).userId as string : 'guest';
                            if (sessionId && userId) {
                                socketEmit.leaveRoom({ sessionId, userId });
                            }
                        } catch {}
                        try { sessionStorage.setItem('gameSessionStatus', 'left'); } catch {}
                        router.replace('/studybuddy');
                    }}
                    className="px-4 py-2 rounded-xl bg-[#0f0f0f] hover:bg-[#1a1a1a] border border-[#FFFFFF1A] text-white text-sm font-medium"
                >
                    Back
                </button>
            </div>

            <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-12">
                {/* Left - Podium with Winner pill */}
                <div className="flex flex-col items-center">
                    <div
                        className="mb-8 px-6 py-2 rounded-full text-white/90 text-lg font-medium ml-5"
                        style={{
                            background:
                                "linear-gradient(#0f0f0f,#0f0f0f) padding-box, linear-gradient(90deg, rgba(59, 130, 246, 0.25) 0%, rgba(139, 92, 246, 0.25) 19.71%, rgba(168, 85, 247, 0.25) 39.9%, rgba(236, 72, 153, 0.25) 59.62%, rgba(239, 68, 68, 0.25) 78.37%, rgba(234, 179, 8, 0.25) 94.71%) border-box",
                            border: '1.59px solid transparent'
                        }}
                    >
                        Winner
                    </div>

                    {/* Podium row with static SVGs 2nd, 1st, 3rd and avatars above */}
                    <div className="flex items-end justify-center gap-1 mt-30 ">
                        {/* Second place (left) */}
                        <div className="relative flex flex-col items-center">
                            <img src="/2nd.svg" alt="2nd" className="w-36 h-auto" />
                            {top3[1] && (
                                <div className="absolute -top-35 left-1/2 -translate-x-1/2 flex flex-col items-center">
                                    {/* Plain icon (no border) */}
                                    <img src={playerAvatars[0]} alt={top3[1].userName} className="w-16 h-16 rounded-xl" />
                                    <p className="mt-2 text-sm text-white/90 text-center">{getDisplayName(top3[1].userId, top3[1].userName)}</p>
                                    {(() => {
                                        const sc = typeof top3[1].score === 'number' ? top3[1].score : (results?.results?.playerResults?.[top3[1].userId]?.score);
                                        return typeof sc === 'number' ? (
                                            <span className="mt-1 inline-block px-3 py-1 rounded-xl text-xs text-white/90 bg-white/5 border border-white/10 backdrop-blur-sm min-w-20">
                                                {sc} Points
                                            </span>
                                        ) : null;
                                    })()}
                                </div>
                            )}
                        </div>

                        {/* First place (center) */}
                        <div className="relative flex flex-col items-center">
                            <img src="/1st.svg" alt="1st" className="w-44 h-auto" />
                            {top3[0] && (
                                <div className="absolute -top-35 left-1/2 -translate-x-1/2 flex flex-col items-center">
                                   
                                        <img src={playerAvatars[1]} alt={top3[0].userName} className="w-full h-full object-cover rounded-xl" />
                                   
                                    <p className="mt-2 text-sm text-white/90 text-center">{getDisplayName(top3[0].userId, top3[0].userName)}</p>
                                    {(() => {
                                        const sc = typeof top3[0].score === 'number' ? top3[0].score : (results?.results?.playerResults?.[top3[0].userId]?.score);
                                        return typeof sc === 'number' ? (
                                            <span className="min-w-20 mt-1 inline-block px-3 py-1 rounded-xl text-xs text-white/90 bg-white/5 border border-white/10 backdrop-blur-sm">
                                                {sc} Points
                                            </span>
                                        ) : null;
                                    })()}
                                </div>
                            )}
                        </div>

                        {/* Third place (right) */}
                        <div className="relative flex flex-col items-center">
                            <img src="/3rd.svg" alt="3rd" className="w-32 h-auto" />
                            {top3[2] && (
                                <div className="absolute -top-35 left-1/2 -translate-x-1/2 flex flex-col items-center">
                                    {/* Plain icon (no border) */}
                                    <img src={playerAvatars[2]} alt={top3[2].userName} className="w-16 h-16 rounded-xl" />
                                    <p className="mt-2 text-sm text-white/90 text-center">{getDisplayName(top3[2].userId, top3[2].userName)}</p>
                                    {(() => {
                                        const sc = typeof top3[2].score === 'number' ? top3[2].score : (results?.results?.playerResults?.[top3[2].userId]?.score);
                                        return typeof sc === 'number' ? (
                                            <span className="min-w-20 mt-1 inline-block px-3 py-1 rounded-xl text-xs text-white/90 bg-white/5 border border-white/10 backdrop-blur-sm">
                                                {sc} Points
                                            </span>
                                        ) : null;
                                    })()}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Right - Results + Ranks */}
                <div className="flex flex-col">
                    {winner && (
                        <div className="mb-6">
                            <div className="flex items-center gap-3">
                                <img src="/s (1).svg" alt="Winner" className="w-10 h-10" />
                                <div>
                                    <h2 className="text-lg font-semibold">Congratulations {getDisplayName(winner.userId, winner.userName)} !</h2>
                                    <p className="text-white/70">You have secured 1st place in this Battle</p>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Results list for all players */}
                    <div className="bg-[#0f0f0f] border border-[#FFFFFF1A] rounded-2xl p-4 flex-1">
                        <div className="space-y-3">
                            {leaderboard.map((player: any, index: number) => {
                                const pr = (results?.results?.playerResults && results.results.playerResults[player.userId]) || null;
                                const score = typeof player.score === 'number' ? player.score : (pr && typeof pr.score === 'number' ? pr.score : undefined);
                                const firstName = getDisplayName(player.userId, player.userName);
                                return (
                                    <div key={player.userId} className="flex items-center justify-between p-4 bg-[#1A1A1A] rounded-xl">
                                        <div className="flex items-center gap-4">
                                            {/* Ordinal number at left */}
                                            <span className="w-6 text-center text-white/80 font-semibold">{index + 1}</span>
                                            {/* Icon only, no border */}
                                            <img
                                                src={playerAvatars[index % playerAvatars.length]}
                                                alt={player.userName}
                                                className="w-10 h-10 rounded-xl"
                                            />
                                            <div>
                                                <p className="font-medium">{firstName}</p>
                                                {typeof score === 'number' && (
                                                    <p className="text-sm text-white/60">{score} Points</p>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Action row based on current user's score */}
                    {(() => {
                        const pr = (results?.results?.playerResults && results.results.playerResults[currentUserId]) || null;
                        const myScore = typeof pr?.score === 'number' ? pr.score : (leaderboard.find(l => l.userId === currentUserId)?.score ?? undefined);
                        if (typeof myScore !== 'number') return null;
                        const totalQ = typeof pr?.totalQuestions === 'number' ? pr.totalQuestions : (typeof results?.results?.totalQuestions === 'number' ? results.results.totalQuestions : undefined);
                        const percent = totalQ && totalQ > 0 ? Math.round((myScore / totalQ) * 100) : myScore;
                        const pass = percent >= 60;
                        return (
                            <div className="flex gap-3 mt-6">
                                {pass ? (
                                    <>
                                        <button onClick={() => router.push('/home')} className="px-6 py-3 rounded-xl bg-[#0f0f0f] hover:bg-[#1a1a1a] border border-[#FFFFFF1A] text-white text-sm font-medium">Go Home</button>
                                        <button onClick={() => router.push('/studybuddy')} className="px-6 py-3 rounded-xl bg-[#0f0f0f] hover:bg-[#1a1a1a] border border-[#FFFFFF1A] text-white text-sm font-medium">Play again</button>
                                    </>
                                ) : (
                                    <>
                                        <button onClick={() => router.push('/studybuddy')} className="px-6 py-3 rounded-xl bg-[#0f0f0f] hover:bg-[#1a1a1a] border border-[#FFFFFF1A] text-white text-sm font-medium">Try again</button>
                                    </>
                                )}
                            </div>
                        );
                    })()}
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
                        <p className="text-white/70 mb-6">You will exit this game. Are you sure you want to leave?</p>
                        <div className="flex gap-3 justify-end">
                            <button onClick={() => setShowLeaveConfirm(false)} className="px-4 py-2 rounded-xl bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] text-white">Cancel</button>
                            <button
                                onClick={() => {
                                    try {
                                        const u = typeof window !== 'undefined' ? localStorage.getItem('user') : null;
                                        const userId = u ? JSON.parse(u).userId as string : 'guest';
                                        if (sessionId && userId) {
                                            socketEmit.leaveRoom({ sessionId, userId });
                                        }
                                    } catch {}
                                    try { sessionStorage.setItem('gameSessionStatus', 'left'); } catch {}
                                    router.replace('/studybuddy');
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

export default StudyBuddyResultsPage;

