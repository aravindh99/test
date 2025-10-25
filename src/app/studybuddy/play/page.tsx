"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { useState, useEffect, useMemo, useCallback } from "react";
import { getSocket, socketEmit, Question, Player, EvaluationCompleteEvent } from "@/lib/socket";

function StudyBuddyPlayPage() {
	const searchParams = useSearchParams();
	const router = useRouter();
	const sessionId = searchParams.get("sessionId") || "";

	const [gameData, setGameData] = useState<any>(null);
	const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
	const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
	const [textAnswer, setTextAnswer] = useState("");
	const [players, setPlayers] = useState<Player[]>([]);
	const [answeredQuestions, setAnsweredQuestions] = useState<Set<number>>(new Set());
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [showHint, setShowHint] = useState(false);
	const [waitingForPlayers, setWaitingForPlayers] = useState(false);
	// Deprecated manual evaluation flag; rely on server auto-evaluation
	const [playersReady, setPlayersReady] = useState(0);
	const [totalPlayers, setTotalPlayers] = useState(0);
	const [isListening, setIsListening] = useState(false);
const [kicked, setKicked] = useState<{ reason?: string; message?: string } | null>(null);
const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
	const [errorText, setErrorText] = useState<string>("");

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
			if (status !== 'active') {
				router.replace('/studybuddy');
				return;
			}
		} catch {}

		const stored = sessionStorage.getItem('gameData');
		if (stored) {
			const data = JSON.parse(stored);
			setGameData(data);
			setPlayers(data.players || []);
		} else {
			router.replace('/studybuddy');
		}
	}, [router]);

	useEffect(() => {
		if (!sessionId || !currentUserId) return;

		const socket = getSocket();

		// Do not mark completion on per-question answers; rely on readiness updates

		socket.on('evaluationReadinessUpdate', (data: any) => {
			console.log('⏳ EVALUATION READINESS:', data);
			setPlayersReady(data.summary?.completed || 0);
			setTotalPlayers(data.summary?.total || 0);
			// Update per-player completion status accurately
			if (Array.isArray(data.playerStatus)) {
				setPlayers(prev => prev.map(p => {
					const s = data.playerStatus.find((ps: any) => ps.userId === p.userId);
					return s ? { ...p, hasAnswered: !!s.isComplete } : p;
				}));
			}
			// If this user has answered all questions, show waiting state until ready
			const allAnswered = answeredQuestions.size >= (gameData?.questions?.length || 0);
			if (allAnswered) {
				setWaitingForPlayers(!data.isReady);
			}
		});

		socket.on('evaluationStarted', (data: any) => {
			console.log('🎯 EVALUATION STARTED:', data);
			// As soon as evaluation starts and we've answered everything, ensure waiting UI
			const allAnswered = answeredQuestions.size >= (gameData?.questions?.length || 0);
			if (allAnswered) {
				setWaitingForPlayers(true);
			}
		});

		socket.on('evaluationComplete', (data: any) => {
			console.log('Evaluation complete:', data);
			// Persist and route based on mode
			if (data && typeof data === 'object') {
				sessionStorage.setItem('gameResults', JSON.stringify(data));
				try { sessionStorage.setItem('gameSessionStatus', 'completed'); } catch {}
			}
			const isExplainArray = Array.isArray(data?.results);
			if (isExplainArray) {
				router.replace(`/studybuddy/explain-results?sessionId=${sessionId}`);
			} else {
				router.replace(`/studybuddy/results?sessionId=${sessionId}`);
			}
		});

		socket.on('answerSubmitted', (data: any) => {
			console.log('Answer submitted:', data);
			setIsSubmitting(false);
		});

		socket.on('answerError', (data: any) => {
			console.error('Answer error:', data);
			setErrorText(data?.message || 'Failed to submit answer');
			setIsSubmitting(false);
		});

		// If current user was kicked, lock UI and offer back navigation
		socket.on('playerKicked', (data: any) => {
			try {
				const u = localStorage.getItem('user');
				const userId = u ? JSON.parse(u).userId as string : 'guest';
				if (data?.userId === userId) {
					setKicked({ reason: data?.reason, message: data?.message });
				}
			} catch {}
		});

		return () => {
			socket.off('playerAnswered');
			socket.off('evaluationReadinessUpdate');
			socket.off('evaluationStarted');
			socket.off('evaluationComplete');
			socket.off('answerSubmitted');
			socket.off('answerError');
			socket.off('playerKicked');
		};
	}, [sessionId, currentUserId, router, answeredQuestions.size, gameData]);

	const handleAnswerSelect = useCallback((optionIndex: number) => {
		if (answeredQuestions.has(currentQuestionIndex)) return;
		setSelectedAnswer(optionIndex);
	}, [answeredQuestions, currentQuestionIndex]);

	const handleSubmitAnswer = useCallback(() => {
		if (!gameData || isSubmitting) return;
		
		const currentQuestion = gameData.questions[currentQuestionIndex];
		const questionId = currentQuestionIndex.toString();

		if (answeredQuestions.has(currentQuestionIndex)) {
			// Move to next question if already answered
			if (currentQuestionIndex < gameData.questions.length - 1) {
				setCurrentQuestionIndex(prev => prev + 1);
				setSelectedAnswer(null);
				setTextAnswer("");
				setShowHint(false);
			}
			return;
		}

		// Validate answer per mode
		const isExplain = gameData.mode === 'explain-better' || gameData.mode === 'explain-wars';
		const isIndexBased = gameData.mode === 'quiz-rally' || gameData.mode === 'quiz-duel' || gameData.mode === 'fill-gaps';
		if (isExplain && !textAnswer.trim()) {
			setErrorText('Please enter an answer');
			return;
		}
		if (isIndexBased && selectedAnswer === null) {
			setErrorText('Please select an answer');
			return;
		}

		setIsSubmitting(true);

		// Submit answer
		const answerData: any = {
			sessionId,
			userId: currentUserId,
			questionId
		};

		if (gameData.mode === 'explain-better' || gameData.mode === 'explain-wars') {
			answerData.answer = textAnswer.trim();
		} else {
			answerData.selectedIndex = selectedAnswer;
		}

		socketEmit.submitAnswer(answerData);
		setErrorText("");

		// Mark as answered
		setAnsweredQuestions(prev => new Set(prev).add(currentQuestionIndex));

        // Move to next question or finish sequence (no artificial delay)
        if (currentQuestionIndex < gameData.questions.length - 1) {
            setCurrentQuestionIndex(prev => prev + 1);
            setSelectedAnswer(null);
            setTextAnswer("");
            setShowHint(false);
        }
        setIsSubmitting(false);
	}, [gameData, currentQuestionIndex, selectedAnswer, textAnswer, answeredQuestions, isSubmitting, sessionId, currentUserId]);

	// Remove manual evaluation trigger; server will evaluate automatically

	// Final submit on last question: submit the last answer if needed, then request evaluation
	const handleFinalSubmit = useCallback(() => {
		if (!gameData) return;
		const lastIndex = gameData.questions.length - 1;
		const isLastAnswered = answeredQuestions.has(lastIndex);
		
		if (!isLastAnswered) {
			// Submit the last question's answer first
			const isExplain = gameData.mode === 'explain-better' || gameData.mode === 'explain-wars';
			const isIndexBased = gameData.mode === 'quiz-rally' || gameData.mode === 'quiz-duel' || gameData.mode === 'fill-gaps';
			if (isExplain && !textAnswer.trim()) {
				setErrorText('Please enter an answer');
				return;
			}
			if (isIndexBased && selectedAnswer === null) {
				setErrorText('Please select an answer');
				return;
			}

			setIsSubmitting(true);
			const questionId = lastIndex.toString();
			const answerData: any = { sessionId, userId: currentUserId, questionId };
			if (gameData.mode === 'explain-better' || gameData.mode === 'explain-wars') {
				answerData.answer = textAnswer.trim();
			} else {
				answerData.selectedIndex = selectedAnswer;
			}
			socketEmit.submitAnswer(answerData);
			setAnsweredQuestions(prev => new Set(prev).add(lastIndex));
            setIsSubmitting(false);
            // Show waiting overlay immediately; server will drive readiness/evaluation
            setWaitingForPlayers(true);
			return;
		}

		// Already answered last question; just show waiting overlay
		setWaitingForPlayers(true);
	}, [gameData, answeredQuestions, textAnswer, selectedAnswer, sessionId, currentUserId, players.length]);

	const handleQuestionJump = useCallback((index: number) => {
		setCurrentQuestionIndex(index);
		setSelectedAnswer(null);
		setTextAnswer("");
		setShowHint(false);
	}, []);

	const handleVoiceInput = useCallback(() => {
			const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
		
			if (!SpeechRecognition) {
				setErrorText("Speech recognition is not supported in your browser");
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
			setTextAnswer(prev => prev ? `${prev} ${transcript}` : transcript);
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

	if (!gameData) {
		return (
			<div className="min-h-screen bg-black text-white flex items-center justify-center">
				<p>Loading game...</p>
			</div>
		);
	}

	const currentQuestion = gameData.questions[currentQuestionIndex];
	const progress = ((answeredQuestions.size) / gameData.questions.length) * 100;
	const isExplainMode = gameData.mode === 'explain-better' || gameData.mode === 'explain-wars';

	// Avatars and gradient borders (match waiting room look)
	const playerAvatars = ["/s (1).svg", "/s (9).svg", "/s (10).svg", "/s (11).svg"];
	const borderGradients = [
		"linear-gradient(135deg, rgba(10, 132, 255, 0.8) 0%, rgba(0, 0, 0, 0) 100%)",
		"linear-gradient(135deg, rgba(34, 197, 94, 0.8) 0%, rgba(0, 0, 0, 0) 100%)",
		"linear-gradient(135deg, rgba(255, 159, 10, 0.8) 0%, rgba(0, 0, 0, 0) 100%)",
		"linear-gradient(135deg, rgba(239, 68, 68, 0.8) 0%, rgba(0, 0, 0, 0) 100%)",
	];

	// Kicked overlay has highest priority
	if (kicked) {
		return (
			<main className="min-h-screen bg-black text-white flex items-center justify-center p-8">
				<div className="max-w-md text-center">
					<h2 className="text-3xl font-semibold mb-4 text-red-400">You were removed from this game</h2>
					<p className="text-white/70 mb-8">{kicked.message || 'You were kicked from the session and cannot rejoin.'}</p>
					<button
						onClick={() => {
							try {
								const u = localStorage.getItem('user');
								const userId = u ? JSON.parse(u).userId as string : 'guest';
								if (sessionId && userId) {
									socketEmit.leaveRoom({ sessionId, userId });
								}
							} catch {}
							router.push('/studybuddy');
						}}
						className="px-6 py-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-medium"
					>
						Back to Studybuddy
					</button>
				</div>
			</main>
		);
	}

	// Waiting for players overlay
	if (waitingForPlayers) {
		return (
			<main className="min-h-screen bg-black text-white flex items-center justify-center p-8">
				<div className="text-center">
					<div className="w-24 h-24 rounded-full border-4 border-purple-500/30 border-t-purple-500 animate-spin mx-auto mb-6" />
					<h2 className="text-3xl font-semibold mb-4">Waiting for other players...</h2>
					{/* Submission count hidden for explain modes due to inaccurate 0/0 display */}
					<div className="flex items-center justify-center gap-8">
						{players.map((player, index) => (
							<div key={player.userId} className="flex flex-col items-center gap-3">
								<div 
									className="w-24 h-24 rounded-2xl border-2 border-transparent bg-clip-padding flex items-center justify-center overflow-hidden"
									style={{
										background: `linear-gradient(#000000, #000000) padding-box, ${borderGradients[index % borderGradients.length]} border-box`
									}}
								>
									<img 
										src={playerAvatars[index % playerAvatars.length]} 
										alt={player.userName}
										className="w-full h-full object-cover rounded-xl"
									/>
									{player.hasAnswered && (
										<div className="absolute -bottom-3 w-10 h-10 rounded-full bg-green-500/90 border-4 border-black flex items-center justify-center">
											<svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
												<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
											</svg>
										</div>
									)}
								</div>
								<span className="text-white/80 text-sm font-medium">{player.userName}</span>
							</div>
						))}
					</div>
				</div>
			</main>
		);
	}

return (
    <main className="min-h-screen bg-black text-white relative">
        {/* Top-right close (leave) */}
        <button
            type="button"
            aria-label="Leave game"
            onClick={() => setShowLeaveConfirm(true)}
            className="absolute top-4 right-4 w-9 h-9 rounded-full hover:bg-[#FFFFFF1A] flex items-center justify-center focus:outline-none"
        >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M18 6L6 18M6 6l12 12" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
        </button>
        <div className="flex h-[calc(100vh-64px)]">
				{/* Left Panel */}
				<div className="w-96 bg-[#0f0f0f] border-r border-white/10 p-6 flex flex-col">
					{/* Breadcrumb */}
					<div className="text-white/60 text-sm mb-6">
						<span className="hover:text-white cursor-pointer" onClick={() => history.back()}>
							&lt; Play
						</span>
						<span className="mx-2">&gt;</span>
						<span>Questions</span>
        </div>

					{/* Quiz Info */}
					<div className="mb-8">
						<h1 className="text-2xl font-semibold mb-2">{gameData.mode === 'quiz-duel' ? 'Quiz Duel' : 'Play'}</h1>
						<h2 className="text-lg text-white/90 mb-1">{gameData.title}</h2>
						<p className="text-white/60 text-sm">Question {currentQuestionIndex + 1} / {gameData.questions.length}</p>
					</div>

					{/* Question Numbers Grid */}
					<div className="grid grid-cols-4 gap-3">
						{gameData.questions.map((_: any, index: number) => (
							<button
								key={index}
								onClick={() => handleQuestionJump(index)}
								className={`w-12 h-12 rounded-lg text-sm font-medium transition-colors ${
									index === currentQuestionIndex
										? 'border-2 border-transparent bg-clip-padding'
										: 'bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A]'
								}`}
								style={
									index === currentQuestionIndex
										? {
											background:
												"linear-gradient(#131313,#131313) padding-box, linear-gradient(90deg, rgba(10, 132, 255, 0.8) 0%, rgba(94, 92, 230, 0.8) 25%, rgba(191, 90, 242, 0.8) 50%, rgba(255, 55, 95, 0.8) 75%, rgba(255, 159, 10, 0.8) 94.71%) border-box",
											border: '2px solid transparent',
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
				<div className="flex-1 p-8 flex flex-col">
					{/* Question */}
					<div className="flex-1">
						<h3 className="text-xl font-semibold mb-6">Question {currentQuestionIndex + 1}:</h3>
						<p className="text-lg text-white/90 mb-8 leading-relaxed">{currentQuestion.text}</p>

						{/* Options for index-based modes */}
						{(gameData.mode === 'quiz-rally' || gameData.mode === 'quiz-duel' || gameData.mode === 'fill-gaps') && currentQuestion.options && (
							<div className="space-y-4 mb-8">
                                {currentQuestion.options.map((option: any, index: number) => (
                                    <label
                                        key={index}
                                        className={`flex items-center gap-4 p-4 rounded-lg cursor-pointer transition-colors ${
                                            selectedAnswer === index
                                                ? 'bg-[#FFFFFF1A] border border-white/30'
                                                : 'bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] border border-transparent'
                                        }`}
                                    >
                                        {/* Visually hidden native radio */}
                                        <input
                                            type="radio"
                                            name={`question-${currentQuestionIndex}`}
                                            checked={selectedAnswer === index}
                                            onChange={() => handleAnswerSelect(index)}
                                            className="sr-only peer"
                                        />
                                        {/* Custom radio with app gradient border when selected */}
                                        <span
                                            className="relative w-5 h-5 rounded-full flex-shrink-0 border-2 border-[#FFFFFF40]"
                                            style={
                                                selectedAnswer === index
                                                    ? {
                                                        background:
                                                            'linear-gradient(#131313,#131313) padding-box, linear-gradient(90deg, #0A84FF 0%, #5E5CE6 25%, #BF5AF2 50%, #FF375F 75%, #FF9F0A 94.71%) border-box',
                                                        border: '2px solid transparent',
                                                    }
                                                    : undefined
                                            }
                                            aria-hidden
                                        >
                                            {selectedAnswer === index && (
                                                <span className="absolute inset-1 rounded-full bg-[#141414]" />
                                            )}
                                        </span>
                                        <span className="text-white/90">{option.text}</span>
                                    </label>
                                ))}
							</div>
						)}

						{/* Explain modes textarea */}
						{(gameData.mode === 'explain-better' || gameData.mode === 'explain-wars') && (
							<div className="relative mb-8">
								<textarea
									value={textAnswer}
									onChange={(e) => setTextAnswer(e.target.value)}
									disabled={answeredQuestions.has(currentQuestionIndex)}
									placeholder={isExplainMode ? 'Explain your answer or use voice...' : 'Enter your answer...'}
									className="w-full min-h-[120px] px-4 py-3 pr-14 bg-[#1A1A1A] border border-[#FFFFFF1A] rounded-xl text-white placeholder-white/60 focus:outline-none focus:border-white/40 disabled:opacity-50 disabled:cursor-not-allowed resize-none"
								/>
								{isExplainMode && !answeredQuestions.has(currentQuestionIndex) && (
                                    <button
                                        onClick={handleVoiceInput}
                                        disabled={isListening}
                                        className={`absolute bottom-4 right-4 w-10 h-10 rounded-full flex items-center justify-center transition-colors border border-transparent bg-clip-padding ${
                                            isListening ? 'bg-red-600 animate-pulse' : ''
                                        }`}
                                        style={!isListening ? { background: 'linear-gradient(#1A1A1A,#1A1A1A) padding-box, linear-gradient(90deg, #0A84FF 0%, #5E5CE6 25%, #BF5AF2 50%, #FF375F 75%, #FF9F0A 94.71%) border-box' } : undefined}
                                        aria-label="Voice input"
                                    >
										<svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
											<path d="M12 14c1.66 0 2.99-1.34 2.99-3L15 5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c1.66 0 3 1.34 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z"/>
										</svg>
									</button>
								)}
							</div>
						)}

						{/* Hint and actions */}
						<div className="flex justify-between">
							<button
								onClick={() => setShowHint(!showHint)}
								className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] transition-colors"
							>
								<svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
									<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
								</svg>
								{showHint ? 'Close Hint' : 'View Hint'}
							</button>

							{currentQuestionIndex < gameData.questions.length - 1 ? (
								<button
									onClick={() => {
										if (answeredQuestions.has(currentQuestionIndex)) {
											setCurrentQuestionIndex(prev => prev + 1);
											setSelectedAnswer(null);
											setTextAnswer('');
											setShowHint(false);
										} else {
											handleSubmitAnswer();
										}
									}}
									disabled={isSubmitting || waitingForPlayers}
									className="px-6 py-2 rounded-lg bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
								>
									{isSubmitting ? 'Submitting...' : answeredQuestions.has(currentQuestionIndex) ? 'Next Question' : 'Next Question'}
								</button>
							) : (
                                <button
                                    onClick={handleFinalSubmit}
                                    disabled={isSubmitting || waitingForPlayers}
                                    className="px-6 py-2 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-white font-medium border border-transparent bg-clip-padding"
                                    style={{ background: 'linear-gradient(#131313,#131313) padding-box, linear-gradient(90deg, #0A84FF 0%, #5E5CE6 25%, #BF5AF2 50%, #FF375F 75%, #FF9F0A 94.71%) border-box' }}
                                >
									{isSubmitting ? 'Submitting...' : 'Finish Quiz'}
								</button>
							)}
						</div>

						{showHint && currentQuestion.hint && (
							<div className="mt-6 p-4 rounded-lg bg-[#FFFFFF0F] border border-white/20">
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
					</div>
				</div>
			</div>

			{/* Inline error text */}
			{errorText && (
				<p className="mt-3 text-sm text-red-400">{errorText}</p>
			)}
        {/* Leave confirm modal */}
        {showLeaveConfirm && (
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
                <div className="bg-[#0f0f0f] border border-[#FFFFFF1A] rounded-2xl p-6 w-full max-w-sm mx-4">
                    <div className="flex items-start justify-between mb-4">
                        <h4 className="text-lg font-semibold text-white">Leave game?</h4>
                        <button className="w-8 h-8 rounded-full hover:bg-[#FFFFFF1A] flex items-center justify-center" aria-label="Close" onClick={() => setShowLeaveConfirm(false)}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <path d="M18 6L6 18M6 6l12 12" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                            </svg>
                        </button>
                    </div>
                    <p className="text-white/70 mb-6">You will exit the room. Are you sure you want to leave?</p>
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
                            className="px-4 py-2 rounded-xl text-white border border-transparent bg-clip-padding"
                            style={{ background: 'linear-gradient(#131313,#131313) padding-box, linear-gradient(90deg, #0A84FF 0%, #5E5CE6 25%, #BF5AF2 50%, #FF375F 75%, #FF9F0A 94.71%) border-box' }}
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

export default StudyBuddyPlayPage;

