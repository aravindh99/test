"use client";

import { useMemo, useState, useCallback } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import axios from "axios";
import { useRouter } from "next/navigation";
import { getBaseApiUrl, getCurrentUser } from "@/lib/utils";

type Game = {
	id: string;
	title: string;
	description: string;
	mode: "online" | "inperson";
	image: string;
};

const allGames: Game[] = [
	{
		id: "quiz-duel",
		title: "Quiz Duel",
		description:
			"Face-off in real time. Challenge a friend and see who answers fastest and most accurately.",
		mode: "online",
		image: "/quiz-duel.svg",
	},
	{
		id: "fill-in-the-gaps-online",
		title: "Fill in the Gaps",
		description:
			"Complete key statements and formulas. Perfect for reinforcing concepts quickly.",
		mode: "online",
		image: "/fillgaps.svg",
	},
	{
		id: "explain-wars",
		title: "Explain Wars",
		description:
			"Explain tough topics in simple words. Earn points for clarity and accuracy.",
		mode: "online",
		image: "/explainwars.svg",
	},
	{
		id: "quiz-rally-inperson",
		title: "Quizz Rally",
		description:
			"Face-off in real time. Challenge a friend and see who answers fastest and most accurately.",
		mode: "inperson",
		image: "/quiz-duel.svg",
	},
	{
		id: "explain-it-better",
		title: "Explain It Better",
		description:
			"Master the concept by teaching it. The clearer your explanation, the higher you score.",
		mode: "inperson",
		image: "/explainbetter.svg",
	},
];

const difficulties = ["easy", "medium", "hard"] as const;
const questionCounts = [5, 10, 15, 25, 30] as const;

type Difficulty = typeof difficulties[number];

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

const StepIndicator = ({ stepNumber, title, isActive, isCompleted }: { 
  stepNumber: number; 
  title: string; 
  isActive: boolean;
  isCompleted: boolean;
}) => (
  <div className="flex items-center gap-3">
    <div 
      className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold transition-all ${
        isCompleted 
          ? 'bg-gradient-to-r from-[#FF375F] to-[#FF9F0A] text-white' 
          : isActive
          ? 'border-2 bg-clip-padding text-white'
          : 'bg-[#1A1A1A] text-white/40 border border-[#FFFFFF1A]'
      }`}
      style={isActive && !isCompleted ? {
        background: "linear-gradient(#0b0b0b,#0b0b0b) padding-box, linear-gradient(90deg, #FF375F 0%, #FF9F0A 100%) border-box",
        border: "2px solid transparent"
      } : undefined}
    >
      {isCompleted ? '✓' : stepNumber}
    </div>
    <span className={`text-sm font-medium ${isActive || isCompleted ? 'text-white' : 'text-white/40'}`}>
      {title}
    </span>
  </div>
);

function StudyBuddyPage() {
	const router = useRouter();
	const [activeMode, setActiveMode] = useState<"online" | "inperson">("online");
	const [selectedGameId, setSelectedGameId] = useState<string | null>(null);
	const [selectedDifficulty, setSelectedDifficulty] = useState<Difficulty | null>("easy");
	const [selectedCount, setSelectedCount] = useState<number | null>(5);
	const [topics, setTopics] = useState<string>("");
	const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);
	const [inviteToken, setInviteToken] = useState("");
	const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
	const [isListening, setIsListening] = useState(false);
	const [uploadedFile, setUploadedFile] = useState<File | null>(null);
	const [isJoining, setIsJoining] = useState(false);
	const [joinError, setJoinError] = useState<string>("");

	const games = useMemo(() => allGames.filter((g) => g.mode === activeMode), [activeMode]);
	const isConfigVisible = selectedGameId !== null;
	const isCreateDisabled = !selectedDifficulty || !selectedCount || (!uploadedFile && topics.trim().length === 0);

	// Step completion tracking
	const step1Complete = selectedGameId !== null;
	const step2Complete = step1Complete && selectedDifficulty !== null && selectedCount !== null;
	const step3Complete = step2Complete && (topics.trim().length > 0 || uploadedFile !== null);
	const step4Complete = false; // Always incomplete until Create Room is clicked

	// Recent sessions query
	const baseApiUrl = getBaseApiUrl();
	const { data: recentSessionsData, isLoading: isLoadingRecentSessions, refetch: refetchRecentSessions } = useQuery({
		queryKey: ["recent-sessions-multiplayer"],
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
						gameMode: "multiplayer",
					},
				}
			);
			return res.data as RecentSessionsResponse;
		},
		staleTime: 2 * 60 * 1000, // 2 minutes
	});

	const handleMode = useCallback((mode: "online" | "inperson") => setActiveMode(mode), []);
	const handleSelectGame = useCallback((id: string) => setSelectedGameId(id), []);
	const handleDifficulty = useCallback((d: Difficulty) => setSelectedDifficulty(d), []);
	const handleCount = useCallback((n: number) => setSelectedCount(n), []);
	const handleTopics = useCallback((v: string) => setTopics(v), []);

	const handleOpenJoin = useCallback(() => {
		setIsJoinModalOpen(true);
		setJoinError("");
	}, []);
	
	const handleCloseJoin = useCallback(() => {
		setInviteToken("");
		setIsJoinModalOpen(false);
		setJoinError("");
		setIsJoining(false);
	}, []);
	
	const handleJoin = useCallback(async () => {
		if (!inviteToken.trim()) {
			setJoinError("Please enter an invite token");
			return;
		}

		setIsJoining(true);
		setJoinError("");

		try {
			const userStr = typeof window !== "undefined" ? localStorage.getItem("user") : null;
			const parsedUser = userStr ? JSON.parse(userStr) : null;
			const userId = parsedUser?.userId || "guest";

			// Use socket to join by token
			const { getSocket, socketEmit } = await import("@/lib/socket");
			const socket = getSocket();

			let isResolved = false;

			// Set up one-time listeners for join response
			const handleJoinSuccess = (data: any) => {
				if (isResolved) return;
				isResolved = true;

				console.log('Join success:', data);
				
				// Store session data
				sessionStorage.setItem('gameData', JSON.stringify({
					sessionId: data.sessionId,
					mode: data.mode,
					questions: data.questions,
					title: data.title || 'Joined Quiz',
					difficulty: data.difficulty || 'medium',
					players: data.players || []
				}));

				// Navigate to waiting room
				const params = new URLSearchParams({
					sessionId: data.sessionId,
					token: inviteToken.trim(),
					topic: data.title || 'Joined Quiz',
					difficulty: data.difficulty || 'medium',
					questionCount: data.questions?.length?.toString() || '5',
					creatorUserId: data.creatorUserId || '' // Pass creator ID from socket event
				});
				
                try { sessionStorage.setItem('gameSessionStatus', 'active'); } catch {}
                router.replace(`/studybuddy/waiting?${params.toString()}`);
				setIsJoinModalOpen(false);
				setIsJoining(false);

				// Clean up listeners
				socket.off('playerJoined', handleJoinSuccess);
				socket.off('playerRejoined', handleJoinSuccess);
				socket.off('joinError', handleJoinError);
			};

			const handleJoinError = (data: any) => {
				if (isResolved) return;
				isResolved = true;

				console.error('Join error:', data);
				const errorMessage = (data && (data.message || data.error)) ? (data.message || data.error) : "Invalid invite token. Please check and try again.";
				setJoinError(errorMessage);
				setIsJoining(false);

				// Clean up listeners
				socket.off('playerJoined', handleJoinSuccess);
				socket.off('playerRejoined', handleJoinSuccess);
				socket.off('joinError', handleJoinError);
			};

			// Wait for socket to be connected
			const waitForConnection = () => {
				return new Promise<void>((resolve, reject) => {
					if (socket.connected) {
						resolve();
					} else {
						socket.once('connect', () => resolve());
						socket.once('connect_error', (err) => reject(err));
						
						// Timeout after 5 seconds
						setTimeout(() => reject(new Error('Connection timeout')), 5000);
					}
				});
			};

			try {
				await waitForConnection();
			} catch (connError) {
				console.error('Socket connection error:', connError);
				setJoinError("Failed to connect to server. Please try again.");
				setIsJoining(false);
				return;
			}

			// Listen for responses (join or rejoin)
			socket.once('playerJoined', handleJoinSuccess);
			socket.once('playerRejoined', handleJoinSuccess);
			socket.once('joinError', handleJoinError);

			// Emit join by token event
			console.log('Emitting joinRoomByToken:', { inviteToken: inviteToken.trim().toUpperCase(), userId });
			socketEmit.joinRoomByToken({
				inviteToken: inviteToken.trim().toUpperCase(),
				userId: userId
			});

			// Timeout after 10 seconds
			setTimeout(() => {
				if (!isResolved) {
					isResolved = true;
					setJoinError("Request timed out or room not found. The invite token may be invalid or expired.");
					setIsJoining(false);
					socket.off('playerJoined', handleJoinSuccess);
					socket.off('playerRejoined', handleJoinSuccess);
					socket.off('joinError', handleJoinError);
				}
			}, 10000);

		} catch (error: any) {
			console.error("Error joining room:", error);
			setJoinError("Failed to join session. Please try again.");
			setIsJoining(false);
		}
	}, [inviteToken, router]);

const handleOpenInvite = useCallback(() => setIsInviteModalOpen(true), []);
const handleCloseInvite = useCallback(() => setIsInviteModalOpen(false), []);

const [copiedInvite, setCopiedInvite] = useState(false);
	const handleCopyInvite = useCallback(() => {
    try {
        const inviteMessage = "Join me for a fun study session on IntuitionX! Let's learn together!\n\nJoin now: https://dev-app.intuitionx.ai/studybuddy/";
        navigator.clipboard.writeText(inviteMessage);
        setCopiedInvite(true);
        setTimeout(() => setCopiedInvite(false), 1500);
    } catch {}
}, []);

	const handleEmailInvite = useCallback(() => {
		const subject = "Join me for a study session!";
		const body = "Hey! I'd love for you to join me for a fun study session on IntuitionX. Let's learn together!\n\nJoin now: https://dev-app.intuitionx.ai/studybuddy/";
		window.open(`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
	}, []);

	const handleWhatsAppInvite = useCallback(() => {
		const text = "Join me for a fun study session on IntuitionX! Let's learn together!\n\nJoin now: https://dev-app.intuitionx.ai/studybuddy/";
		window.open(`https://wa.me/?text=${encodeURIComponent(text)}`);
	}, []);

	const handleFacebookInvite = useCallback(() => {
		const url = "https://dev-app.intuitionx.ai/studybuddy/";
		const text = "Join me for a fun study session on IntuitionX! Let's learn together!";
		window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(text)}`);
	}, []);

	const handleXInvite = useCallback(() => {
		const text = "Join me for a fun study session on IntuitionX! Let's learn together!\n\nJoin now: https://dev-app.intuitionx.ai/studybuddy/";
		window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`);
	}, []);

	const handleVoiceInput = useCallback(() => {
		if (uploadedFile) return; // Don't allow voice input if file is uploaded
		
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
			setTopics(transcript);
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
	}, [uploadedFile]);

	const handleFileUpload = useCallback(() => {
		const input = document.createElement('input');
		input.type = 'file';
		input.accept = '.pdf,.doc,.docx,.txt';
		input.onchange = (e: Event) => {
			const target = e.target as HTMLInputElement;
			const file = target.files?.[0];
			if (file) {
				setUploadedFile(file);
				setTopics(""); // Clear topics when file is uploaded
			}
		};
		input.click();
	}, []);

	const handleRemoveFile = useCallback(() => {
		setUploadedFile(null);
	}, []);
	const createRoomMutation = useMutation({
		mutationFn: async () => {
			// Pre-connect socket before making API call
			const { getSocket } = await import("@/lib/socket");
			const socket = getSocket();
			
			// Wait for socket to connect
			if (!socket.connected) {
				await new Promise<void>((resolve) => {
					socket.once('connect', () => resolve());
					// Set a timeout in case connection fails
					setTimeout(() => resolve(), 3000);
				});
			}

			const baseApiUrl = process.env.NEXT_PUBLIC_BASE_API;
			const userStr = typeof window !== "undefined" ? localStorage.getItem("user") : null;
			const parsedUser = userStr ? JSON.parse(userStr) : null;
			const userId = parsedUser?.userId || "guest";
			
			// Map game ID to mode and API endpoint
			const getGameConfig = (gameId: string | null) => {
				if (!gameId) return { mode: "quiz-rally", endpoint: "quiz-rally", useGameMode: true };
				
				switch (gameId) {
					case "quiz-duel":
						return { mode: "quiz-duel", endpoint: "quiz-rally", useGameMode: true };
					case "fill-in-the-gaps-online":
						return { mode: "fill-gaps", endpoint: "quiz-rally", useGameMode: true };
					case "quiz-rally-inperson":
						return { mode: "quiz-rally", endpoint: "quiz-rally", useGameMode: true };
					case "explain-wars":
						return { mode: "explain-wars", endpoint: "explain-better", useGameMode: false };
					case "explain-it-better":
						return { mode: "explain-better", endpoint: "explain-better", useGameMode: false };
					default:
						return { mode: "quiz-rally", endpoint: "quiz-rally", useGameMode: true };
				}
			};

			const { mode, endpoint, useGameMode } = getGameConfig(selectedGameId);

			if (uploadedFile) {
				// File upload flow
				const formData = new FormData();
				formData.append('attachment', uploadedFile);
				formData.append('mode', mode);
				formData.append('difficulty', selectedDifficulty || 'easy');
				formData.append('questionCount', (selectedCount || 5).toString());
				formData.append('creatorUserId', userId);
				if (useGameMode) {
					formData.append('gameMode', 'multiplayer');
				}

				const res = await axios.post(
					`${baseApiUrl}/api/ix-ai-service/quiz/${endpoint}/questions`,
					formData,
					{
						headers: {
							'Content-Type': 'multipart/form-data',
						},
					}
				);
				return res.data.data;
			} else {
				// Text input flow
				const payload: any = {
					mode,
					difficulty: selectedDifficulty,
					questionCount: selectedCount,
					title: topics,
					creatorUserId: userId
				};
				
				if (useGameMode) {
					payload.gameMode = "multiplayer";
				}
				
				const res = await axios.post(
					`${baseApiUrl}/api/ix-ai-service/quiz/${endpoint}/questions`,
					payload
				);
				return res.data.data;
			}
		},
		onSuccess: (data) => {
			// Navigate to waiting room page with session data
			const userStr = typeof window !== "undefined" ? localStorage.getItem("user") : null;
			const parsedUser = userStr ? JSON.parse(userStr) : null;
			const userId = parsedUser?.userId || "guest";
			
			// Get mode from selected game
			const gameConfig = {
				'quiz-duel': 'quiz-duel',
				'fill-in-the-gaps-online': 'fill-gaps',
				'fill-in-the-gaps-person': 'fill-gaps',
				'explain-wars': 'explain-wars',
				'explain-it-better': 'explain-better'
			};
			const mode = gameConfig[selectedGameId as keyof typeof gameConfig] || 'quiz-rally';
			
			const params = new URLSearchParams({
				sessionId: data.sessionId,
				token: data.inviteToken || '',
				topic: uploadedFile ? uploadedFile.name : topics,
				difficulty: selectedDifficulty || 'easy',
				questionCount: (selectedCount || 5).toString(),
				creatorUserId: userId, // Pass creator user ID
				mode: mode // Pass game mode
			});
            try { sessionStorage.setItem('gameSessionStatus', 'active'); } catch {}
            router.replace(`/studybuddy/waiting?${params.toString()}`);
		},
		onError: (error) => {
			console.error("Error creating room:", error);
			alert("Failed to create room. Please try again.");
		}
	});

	const handleCreateRoom = useCallback(() => {
		if (isCreateDisabled) return;
		createRoomMutation.mutate();
	}, [isCreateDisabled, createRoomMutation]);

	const Chip: React.FC<{ label: string; active?: boolean; onClick?: () => void; ariaLabel?: string }> = ({ label, active, onClick, ariaLabel }) => (
		<button
			onClick={onClick}
			aria-label={ariaLabel || label}
			className={`px-4 py-2 rounded-xl text-sm transition-colors ${
				active ? "border bg-clip-padding" : "bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A]"
			}`}
			style={
				active
					? {
						background: "linear-gradient(#0b0b0b,#0b0b0b) padding-box, linear-gradient(90deg, rgba(10, 132, 255, 0.8) 0%, rgba(94, 92, 230, 0.8) 25%, rgba(191, 90, 242, 0.8) 50%, rgba(255, 55, 95, 0.8) 75%, rgba(255, 159, 10, 0.8) 94.71%) border-box",
						border: "1px solid transparent",
					}
					: undefined
			}
		>
			{label}
		</button>
	);

	return (
		<main className="min-h-[calc(100vh-80px)] bg-black text-white px-8 pb-12">
			<div className="max-w-7xl mx-auto pt-10 grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-12">
				{/* Left: Title, Mode toggle, Game cards */}
				<section>
					<h1 className="text-4xl font-semibold mb-6">Study Buddy</h1>

					{/* Mode toggle */}
					<div className="flex items-center gap-4 mb-10">
						<div className="rounded-2xl border border-[#FFFFFF14] p-1 inline-flex bg-[#0b0b0b]">
							<button
								onClick={() => handleMode("online")}
								className={`px-6 py-2 rounded-xl transition-colors ${
									activeMode === "online" ? "border bg-clip-padding" : "hover:bg-[#FFFFFF1A]"
								}`}
								style={
									activeMode === "online"
										? {
											background:
												"linear-gradient(#0b0b0b,#0b0b0b) padding-box, linear-gradient(90deg, rgba(10, 132, 255, 0.8) 0%, rgba(94, 92, 230, 0.8) 25%, rgba(191, 90, 242, 0.8) 50%, rgba(255, 55, 95, 0.8) 75%, rgba(255, 159, 10, 0.8) 94.71%) border-box",
											border: "1px solid transparent",
										}
										: undefined
								}
								aria-label="Online"
							>
								Online
							</button>
							<button
								onClick={() => handleMode("inperson")}
								className={`px-6 py-2 rounded-xl transition-colors ${
									activeMode === "inperson" ? "border bg-clip-padding" : "hover:bg-[#FFFFFF1A]"
								}`}
								style={
									activeMode === "inperson"
										? {
											background:
												"linear-gradient(#0b0b0b,#0b0b0b) padding-box, linear-gradient(90deg, rgba(10, 132, 255, 0.8) 0%, rgba(94, 92, 230, 0.8) 25%, rgba(191, 90, 242, 0.8) 50%, rgba(255, 55, 95, 0.8) 75%, rgba(255, 159, 10, 0.8) 94.71%) border-box",
											border: "1px solid transparent",
										}
										: undefined
								}
								aria-label="In-person"
							>
								In-Person
							</button>
						</div>
					</div>

					{/* Step Indicators */}
					<div className="mb-8 p-6 bg-[#0c0c0c] rounded-2xl border border-[#FFFFFF14]">
						<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
							<StepIndicator 
								stepNumber={1} 
								title="Select Game" 
								isActive={!step1Complete} 
								isCompleted={step1Complete} 
							/>
							<StepIndicator 
								stepNumber={2} 
								title="Configure Settings" 
								isActive={step1Complete && !step2Complete} 
								isCompleted={step2Complete} 
							/>
							<StepIndicator 
								stepNumber={3} 
								title="Enter Topic" 
								isActive={step2Complete && !step3Complete} 
								isCompleted={step3Complete} 
							/>
							<StepIndicator 
								stepNumber={4} 
								title="Create Room" 
								isActive={step3Complete && !step4Complete} 
								isCompleted={step4Complete} 
							/>
						</div>
					</div>

					{/* Game cards */}
					<div className="flex items-center gap-3 mb-4">
						<div className="w-7 h-7 rounded-full bg-gradient-to-r from-[#FF375F] to-[#FF9F0A] flex items-center justify-center text-sm font-bold">
							1
						</div>
						<h3 className="text-lg font-semibold text-white">Select Your Game</h3>
					</div>
					<div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
						{games.map((g) => (
							<article
								key={g.id}
								onClick={() => handleSelectGame(g.id)}
								tabIndex={0}
								aria-label={`Select ${g.title}`}
								onKeyDown={(e) => {
									if (e.key === "Enter" || e.key === " ") handleSelectGame(g.id);
								}}
								className={`cursor-pointer rounded-3xl border transition-colors overflow-hidden ${
									selectedGameId === g.id
										? "border bg-clip-padding"
										: "border-[#FFFFFF1A] hover:bg-[#0f0f0f]"
								}`}
								style={
									selectedGameId === g.id
										? {
											background:
												"linear-gradient(#0b0b0b,#0b0b0b) padding-box, linear-gradient(90deg, rgba(10, 132, 255, 0.8) 0%, rgba(94, 92, 230, 0.8) 25%, rgba(191, 90, 242, 0.8) 50%, rgba(255, 55, 95, 0.8) 75%, rgba(255, 159, 10, 0.8) 94.71%) border-box",
											border: "1px solid transparent",
										}
										: undefined
								}
							>
								{/* eslint-disable-next-line @next/next/no-img-element */}
								<img src={g.image} alt="game" className="w-full h-44 object-cover" />
								<div className="p-5 bg-[#0f0f0f]">
									<h3 className="text-white/95 font-medium mb-1">{g.title}</h3>
									<p className="text-white/70 text-sm leading-relaxed">{g.description}</p>
								</div>
							</article>
						))}
					</div>
				</section>

				{/* Right: Config panel */}
				<section>
					<div className="bg-[#0c0c0c] rounded-3xl border border-[#FFFFFF14] p-8 min-h-[520px]">
						<div className="flex items-center gap-3 mb-8">
							<div className="w-7 h-7 rounded-full bg-gradient-to-r from-[#FF375F] to-[#FF9F0A] flex items-center justify-center text-sm font-bold">
								2
							</div>
							<h2 className="text-2xl font-semibold">
								{isConfigVisible ? "Configure Settings" : "Select a game to configure"}
							</h2>
						</div>

						{/* Difficulty */}
						<div className="mb-8">
							<h3 className="text-white/90 mb-3">Difficulty Level</h3>
							<div className="flex gap-3 flex-wrap">
								{difficulties.map((d) => (
									<Chip key={d} label={d.charAt(0).toUpperCase() + d.slice(1)} active={selectedDifficulty === d} onClick={() => handleDifficulty(d)} />
								))}
							</div>
						</div>

						{/* Questions */}
						<div className="mb-8">
							<h3 className="text-white/90 mb-3">No of Questions</h3>
							<div className="flex gap-3 flex-wrap">
								{questionCounts.map((n) => (
									<Chip key={n} label={`${n} Questions`} active={selectedCount === n} onClick={() => handleCount(n)} />
								))}
							</div>
						</div>

						{/* Topics */}
						<div className="mb-8">
							<div className="flex items-center gap-3 mb-3">
								<div className="w-7 h-7 rounded-full bg-gradient-to-r from-[#FF375F] to-[#FF9F0A] flex items-center justify-center text-sm font-bold">
									3
								</div>
								<h3 className="text-white/90">Core Topics Learning Objectives</h3>
							</div>
							<div className="relative">
								<textarea
									value={uploadedFile ? uploadedFile.name : topics}
									onChange={(e) => !uploadedFile && handleTopics(e.target.value)}
									disabled={!!uploadedFile}
									placeholder="Quantum Physics and Nuclear Physics"
									className="w-full min-h-[96px] px-4 py-3 bg-[#1A1A1A] border border-[#FFFFFF1A] rounded-2xl text-white placeholder-white/60 focus:outline-none focus:border-white/40 disabled:opacity-70 disabled:cursor-not-allowed"
									aria-label="Topics"
								/>
								<div className="absolute right-4 bottom-3 flex items-center gap-3">
									{uploadedFile ? (
										<button 
											onClick={handleRemoveFile}
											className="w-7 h-7 rounded-full hover:bg-[#FFFFFF1A] flex items-center justify-center text-red-500 hover:text-red-400"
											aria-label="Remove file"
										>
											<svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
												<path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" fill="currentColor"/>
											</svg>
										</button>
									) : (
										<>
											<button 
												onClick={handleFileUpload}
												className="w-7 h-7 rounded-full hover:bg-[#FFFFFF1A] flex items-center justify-center" 
												aria-label="Upload file"
											>
												<svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
													<path d="M19 13H13V19H11V13H5V11H11V5H13V11H19V13Z" fill="white"/>
												</svg>
											</button>
											<button 
												onClick={handleVoiceInput}
												className={`w-7 h-7 rounded-full hover:bg-[#FFFFFF1A] flex items-center justify-center transition-colors ${isListening ? 'text-red-500 animate-pulse' : ''}`}
												aria-label={isListening ? "Listening..." : "Voice input"}
											>
												<svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
													<path d="M12 14c1.66 0 3-1.34 3-3V7a3 3 0 10-6 0v4c0 1.66 1.34 3 3 3zm-1 1.93V19H8v2h8v-2h-3v-3.07A5.002 5.002 0 0017 11h-2a3 3 0 11-6 0H7a5.002 5.002 0 004 4.93z" fill={isListening ? "currentColor" : "white"}/>
												</svg>
											</button>
										</>
									)}
								</div>
							</div>
						</div>

						{/* Actions */}
						<div className="flex flex-col gap-3">
						

							<div className="flex items-center gap-3">
								<button
									onClick={handleOpenJoin}
									className="flex-1 px-4 py-3 rounded-2xl bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] border border-[#FFFFFF14]"
									aria-label="Join Room"
								>
									Join Room
								</button>
								<button
									onClick={handleCreateRoom}
									disabled={isCreateDisabled || !isConfigVisible || createRoomMutation.isPending}
									className="flex-1 px-4 py-3 rounded-2xl bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] border border-[#FFFFFF14] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
									aria-label="Create Room"
								>
									<div className="w-6 h-6 rounded-full bg-gradient-to-r from-[#FF375F] to-[#FF9F0A] flex items-center justify-center text-xs font-bold">
										4
									</div>
									{createRoomMutation.isPending ? "Creating Room..." : "Create Room"}
								</button>
							</div>
						</div>
					</div>
				</section>
			</div>

			{/* Join Room Modal */}
			{isJoinModalOpen && (
				<div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
					<div className="bg-[#0f0f0f] border border-[#FFFFFF1A] rounded-2xl p-6 w-full max-w-md mx-4">
						<h3 className="text-xl font-semibold mb-4">Join Room</h3>
						<p className="text-white/70 text-sm mb-4">Enter the invite token to join a quiz session.</p>
						<input
						value={inviteToken}
						onChange={(e) => setInviteToken(e.target.value.toUpperCase())}
						onKeyDown={(e) => {
							if (e.key === 'Enter') {
								e.preventDefault();
								if (!isJoining && inviteToken.trim()) handleJoin();
							}
						}}
							placeholder="Paste invite token"
							disabled={isJoining}
							className="w-full px-4 py-3 rounded-xl bg-[#1A1A1A] border border-[#FFFFFF1A] text-white placeholder-white/60 focus:outline-none focus:border-white/40 disabled:opacity-50 disabled:cursor-not-allowed"
							aria-label="Invite token"
						/>
						{joinError && (
							<p className="text-red-400 text-sm mt-2">{joinError}</p>
						)}
						<div className="mt-6 flex items-center justify-end gap-3">
							<button 
								onClick={handleCloseJoin} 
								disabled={isJoining}
								className="px-4 py-2 rounded-xl bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] disabled:opacity-50 disabled:cursor-not-allowed"
							>
								Cancel
							</button>
							<button 
								onClick={handleJoin} 
								disabled={!inviteToken.trim() || isJoining} 
								className="px-4 py-2 rounded-xl bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] disabled:opacity-50 disabled:cursor-not-allowed"
							>
								{isJoining ? "Joining..." : "Join"}
							</button>
						</div>
					</div>
				</div>
			)}

			{/* Invite Friends Modal */}
			{isInviteModalOpen && (
				<div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
					<div className="bg-[#0f0f0f] border border-[#FFFFFF1A] rounded-2xl p-8 w-full max-w-md mx-4">
						<div className="flex items-center justify-between mb-6">
							<h3 className="text-xl font-semibold">Invite friends to Play With!</h3>
							<button 
								onClick={handleCloseInvite}
								className="w-8 h-8 rounded-full hover:bg-[#FFFFFF1A] flex items-center justify-center focus:outline-none"
								aria-label="Close"
							>
								<svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
									<path d="M18 6L6 18M6 6l12 12" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
								</svg>
							</button>
						</div>
						
						<div className="flex justify-center gap-8">
							{/* Copy */}
							<button 
								onClick={handleCopyInvite}
								className="flex flex-col items-center gap-2 hover:opacity-80 transition-opacity focus:outline-none"
								aria-label="Copy invite"
							>
								<div className="w-12 h-12 rounded-full bg-[#FFFFFF0F] flex items-center justify-center">
									<img src="/copy.svg" alt="Copy" className="w-6 h-6" />
								</div>
                                <span className="text-white/80 text-sm">{copiedInvite ? 'Copied' : 'Copy'}</span>
							</button>

							{/* Email */}
							<button 
								onClick={handleEmailInvite}
								className="flex flex-col items-center gap-2 hover:opacity-80 transition-opacity focus:outline-none"
								aria-label="Email invite"
							>
								<div className="w-12 h-12 rounded-full bg-[#FFFFFF0F] flex items-center justify-center">
									<img src="/gmail.svg" alt="Email" className="w-6 h-6" />
								</div>
								<span className="text-white/80 text-sm">Email</span>
							</button>

							{/* WhatsApp */}
							<button 
								onClick={handleWhatsAppInvite}
								className="flex flex-col items-center gap-2 hover:opacity-80 transition-opacity focus:outline-none"
								aria-label="WhatsApp invite"
							>
								<div className="w-12 h-12 rounded-full bg-[#FFFFFF0F] flex items-center justify-center">
									<img src="/whatsapp.svg" alt="WhatsApp" className="w-6 h-6" />
								</div>
								<span className="text-white/80 text-sm">Whats app</span>
							</button>

							{/* Facebook */}
							<button 
								onClick={handleFacebookInvite}
								className="flex flex-col items-center gap-2 hover:opacity-80 transition-opacity focus:outline-none"
								aria-label="Facebook invite"
							>
								<div className="w-12 h-12 rounded-full bg-[#FFFFFF0F] flex items-center justify-center">
									<img src="/facebook.svg" alt="Facebook" className="w-6 h-6" />
								</div>
								<span className="text-white/80 text-sm">Facebook</span>
							</button>

							{/* X (Twitter) */}
							<button 
								onClick={handleXInvite}
								className="flex flex-col items-center gap-2 hover:opacity-80 transition-opacity focus:outline-none"
								aria-label="X invite"
							>
								<div className="w-12 h-12 rounded-full bg-[#FFFFFF0F] flex items-center justify-center">
									<img src="/x.svg" alt="X" className="w-6 h-6" />
								</div>
								<span className="text-white/80 text-sm">X</span>
							</button>
						</div>
					</div>
				</div>
			)}

			{/* Recent Sessions Section */}
			<section className="mt-12">
				<div className="flex items-center justify-between mb-6">
					<h2 className="text-2xl font-semibold text-white">Your Recent Multiplayer Sessions</h2>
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
						No recent multiplayer sessions found.
					</div>
				)}
			</section>
		</main>
	);
}

export default StudyBuddyPage;
