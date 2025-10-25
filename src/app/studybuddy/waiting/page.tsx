"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { useState, useEffect, useMemo } from "react";
import { getSocket, socketEmit, PlayerJoinedEvent, GameStartedEvent, Player } from "@/lib/socket";
import ConfirmationModal from "@/components/ui/ConfirmationModal";

function WaitingRoomPage() {
	const searchParams = useSearchParams();
	const router = useRouter();
	
	const sessionId = searchParams.get("sessionId") || "";
	const token = searchParams.get("token") || "";
	const topic = searchParams.get("topic") || "Quiz Topic";
	const difficulty = searchParams.get("difficulty") || "easy";
	const questionCount = searchParams.get("questionCount") || "5";
	const creatorUserId = searchParams.get("creatorUserId") || ""; // Get creator from URL
	const mode = searchParams.get("mode") || "quiz-rally"; // Get game mode

	const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
	const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
	const [players, setPlayers] = useState<Player[]>([]);
	const [gameStarted, setGameStarted] = useState(false);
	const [isCreator, setIsCreator] = useState(false);
	const [startError, setStartError] = useState<string>("");

	const currentUserId = useMemo(() => {
		try {
			const u = localStorage.getItem("user");
			return u ? JSON.parse(u).userId as string : "guest";
		} catch {
			return "guest";
		}
	}, []);

	// Guard by per-tab session status
	useEffect(() => {
		try {
			const s = sessionStorage.getItem('gameSessionStatus');
			if (s !== 'active') {
				router.replace('/studybuddy');
			}
		} catch {}
	}, [router]);

	// Check if current user is the creator based on URL param
	useEffect(() => {
		if (creatorUserId && currentUserId) {
			const isUserCreator = creatorUserId === currentUserId;
			console.log('👤 CREATOR CHECK FROM URL:', { 
				creatorUserId, 
				currentUserId, 
				isUserCreator,
				match: creatorUserId === currentUserId 
			});
			setIsCreator(isUserCreator);
		}
	}, [creatorUserId, currentUserId]);

	// Log isCreator changes
	useEffect(() => {
		console.log('🎯 IS CREATOR STATE CHANGED:', {
			isCreator,
			currentUserId,
			creatorUserId,
			shouldShowPlayButton: isCreator
		});
	}, [isCreator, currentUserId, creatorUserId]);

	// Player avatars - cycle through s (1), s (9), s (10), s (11)
	const playerAvatars = ["/s (1).svg", "/s (9).svg", "/s (10).svg", "/s (11).svg"];
	const borderGradients = [
		"linear-gradient(135deg, rgba(10, 132, 255, 0.8) 0%, rgba(0, 0, 0, 0) 100%)",
		"linear-gradient(135deg, rgba(34, 197, 94, 0.8) 0%, rgba(0, 0, 0, 0) 100%)",
		"linear-gradient(135deg, rgba(255, 159, 10, 0.8) 0%, rgba(0, 0, 0, 0) 100%)",
		"linear-gradient(135deg, rgba(239, 68, 68, 0.8) 0%, rgba(0, 0, 0, 0) 100%)",
	];

	// Game mode display names
	const gameModeNames: Record<string, string> = {
		'quiz-rally': 'Quiz Rally',
		'quiz-duel': 'Quiz Duel',
		'fill-gaps': 'Fill in the Gaps',
		'explain-better': 'Explain It Better',
		'explain-wars': 'Explain Wars'
	};
	
	const gameModeName = gameModeNames[mode] || 'Quiz';

	useEffect(() => {
		if (!sessionId || !currentUserId) return;

		const socket = getSocket();
		let hasJoined = false;

		// Handler functions
		const handlePlayerJoined = (data: PlayerJoinedEvent) => {
			console.log('🟢 PLAYER JOINED:', {
				event: 'playerJoined',
				newPlayers: data.players,
				totalPlayers: data.players?.length || 0,
				allPlayers: data.players,
				sessionId: data.sessionId
			});
			setPlayers(data.players);
			// Clear duel error when exactly 2 players present
			if (mode === 'quiz-duel' && data.players?.length === 2) {
				setStartError("");
			}
			
			// Only set creator and store data on initial join
			if (!hasJoined) {
				const isUserCreator = data.creatorUserId === currentUserId;
				console.log('✅ Setting isCreator to:', isUserCreator, {
					fromEvent: data.creatorUserId,
					currentUser: currentUserId,
					fromURL: creatorUserId
				});
				setIsCreator(isUserCreator);
				hasJoined = true;
				
				// Store session data
				sessionStorage.setItem('gameData', JSON.stringify({
					sessionId: data.sessionId,
					mode: data.mode,
					questions: data.questions,
					title: data.title,
					difficulty: data.difficulty
				}));
			}
		};

		const handlePlayerRejoined = (data: PlayerJoinedEvent) => {
			console.log('🔄 PLAYER REJOINED:', {
				event: 'playerRejoined',
				players: data.players,
				totalPlayers: data.players?.length || 0,
				allPlayers: data.players,
				message: data.message
			});
			setPlayers(data.players);
			if (mode === 'quiz-duel' && data.players?.length === 2) {
				setStartError("");
			}
			
			// Update creator status if not set yet
			if (data.creatorUserId && !hasJoined) {
				const isUserCreator = data.creatorUserId === currentUserId;
				console.log('✅ Setting isCreator from rejoin:', isUserCreator);
				setIsCreator(isUserCreator);
				hasJoined = true;
			}
		};

		const handlePlayerDisconnected = (data: any) => {
			console.log('⚠️ PLAYER DISCONNECTED:', {
				event: 'playerDisconnected',
				disconnectedPlayer: data.userId || data.player,
				totalPlayers: data.players?.length || 0,
				remainingPlayers: data.players
			});
			if (data.players) {
				setPlayers(data.players);
				if (mode === 'quiz-duel' && data.players.length !== 2) {
					setStartError('Quiz Duel requires exactly 2 players');
				}
			}
		};

		const handlePlayerLeft = (data: any) => {
			console.log('🔴 PLAYER LEFT:', {
				event: 'playerLeft',
				leftPlayer: data.userId || data.player,
				userName: data.userName,
				reason: data.reason,
				canRejoin: data.canRejoin,
				totalPlayers: data.players?.length || 0,
				remainingPlayers: data.players,
				message: data.message
			});
			if (data.players) {
				setPlayers(data.players);
				if (mode === 'quiz-duel' && data.players.length !== 2) {
					setStartError('Quiz Duel requires exactly 2 players');
				}
			}
		};

		const handlePlayerKicked = (data: any) => {
			console.log('⛔ PLAYER KICKED:', {
				event: 'playerKicked',
				kickedPlayer: data.userId,
				userName: data.userName,
				reason: data.reason,
				totalPlayers: data.players?.length || 0,
				remainingPlayers: data.players,
				message: data.message
			});
			if (data.players) {
				setPlayers(data.players);
			}
		};

		const handleGameStarted = (data: GameStartedEvent) => {
			console.log('🎮 GAME STARTED:', {
				event: 'gameStarted',
				sessionId: data.sessionId,
				mode: data.mode,
				difficulty: data.difficulty,
				questionCount: data.questionCount,
				totalPlayers: data.players?.length || 0,
				players: data.players,
				creatorUserId: data.creatorUserId,
				alreadyStarted: data.alreadyStarted,
				message: data.message
			});
			setGameStarted(true);
			
			// Store game data and navigate to play page
			sessionStorage.setItem('gameData', JSON.stringify({
				sessionId: data.sessionId,
				mode: data.mode,
				questions: data.questions,
				title: data.title,
				difficulty: data.difficulty,
				players: data.players,
				creatorUserId: data.creatorUserId
			}));
			
			router.replace(`/studybuddy/play?sessionId=${sessionId}`);
		};

		const handleJoinError = (data: any) => {
			console.warn('❌ JOIN ERROR:', {
				event: 'joinError',
				error: data?.message || data?.error,
				data
			});
			const msg = (typeof data === 'string' ? data : (data?.message || data?.error)) || 'Failed to join room.';
			setStartError(msg);
			try { sessionStorage.setItem('gameSessionStatus', 'left'); } catch {}
			setTimeout(() => router.replace('/studybuddy'), 800);
		};

		const handleGameError = (data: any) => {
			console.warn('❌ GAME ERROR (non-blocking):', {
				event: 'gameError',
				error: data?.message || data?.error,
				data: data
			});
			// Show inline red text instead of alert
			const msg = (typeof data === 'string' ? data : (data?.message || data?.error)) || 'Unable to start game. Need at least 2 players.';
			setStartError(msg);
		};

		// Connection status logs only (no UI)
		const handleConnect = () => console.log('🔌 SOCKET CONNECTED');
		const handleDisconnect = () => console.log('🔌 SOCKET DISCONNECTED');
		socket.on('connect', handleConnect);
		socket.on('disconnect', handleDisconnect);

		// Wait for socket connection before joining
		const joinRoom = () => {
			if (socket.connected) {
				console.log('📥 JOINING ROOM:', { 
					sessionId, 
					token, 
					userId: currentUserId,
					isCreator: creatorUserId === currentUserId
				});
				socketEmit.joinRoom({
					sessionId,
					token,
					userId: currentUserId
				});
			} else {
				console.log('⏳ Waiting for socket connection before joining room...');
				socket.once('connect', () => {
					console.log('📥 JOINING ROOM (after connect):', { 
						sessionId, 
						token, 
						userId: currentUserId,
						isCreator: creatorUserId === currentUserId
					});
					socketEmit.joinRoom({
						sessionId,
						token,
						userId: currentUserId
					});
				});
			}
		};

		// Attach event listeners
		socket.on('playerJoined', handlePlayerJoined);
		socket.on('playerRejoined', handlePlayerRejoined);
		socket.on('playerDisconnected', handlePlayerDisconnected);
		socket.on('playerLeft', handlePlayerLeft);
		socket.on('playerKicked', handlePlayerKicked);
		socket.on('gameStarted', handleGameStarted);
		socket.on('joinError', handleJoinError);
		socket.on('gameError', handleGameError);

		// Join the room
		joinRoom();

		return () => {
			console.log('🧹 Cleaning up socket listeners for waiting room');
			socket.off('connect', handleConnect);
			socket.off('disconnect', handleDisconnect);
			socket.off('playerJoined', handlePlayerJoined);
			socket.off('playerRejoined', handlePlayerRejoined);
			socket.off('playerDisconnected', handlePlayerDisconnected);
			socket.off('playerLeft', handlePlayerLeft);
			socket.off('playerKicked', handlePlayerKicked);
			socket.off('gameStarted', handleGameStarted);
			socket.off('joinError', handleJoinError);
			socket.off('gameError', handleGameError);
		};
	}, [sessionId, currentUserId, token, router, creatorUserId]);

	const handleStartGame = () => {
		if (!isCreator) {
			console.warn('⚠️ Cannot start game - not the creator');
			return;
		}
		
		// Quiz Duel requires exactly 2 players
		if (mode === 'quiz-duel' && players.length !== 2) {
			setStartError('Quiz Duel requires exactly 2 players');
			return;
		}
		
		// Other games require at least 1 player
		if (players.length < 1) {
			setStartError('Need at least 1 player to start');
			return;
		}

		setStartError("");
		
		console.log('🚀 STARTING GAME:', {
			sessionId,
			userId: currentUserId,
			mode,
			totalPlayers: players.length
		});
		
		socketEmit.startGame({
			sessionId,
			userId: currentUserId
		});
	};

    const [copied, setCopied] = useState(false);
    const handleCopyInvite = () => {
        navigator.clipboard.writeText(token);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
    };

	const handleEmailInvite = () => {
		const subject = "Join me for a study session on IntuitionX!";
		const body = `Hey! I'd love for you to join me for a quiz on ${topic}.\n\nInvite Token: ${token}\n\nJoin now: https://dev-app.intuitionx.ai/studybuddy/`;
		window.open(`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
	};

	const handleWhatsAppInvite = () => {
		const text = `Join me for a quiz on ${topic}!\n\nInvite Token: ${token}\n\nJoin now: https://dev-app.intuitionx.ai/studybuddy/`;
		window.open(`https://wa.me/?text=${encodeURIComponent(text)}`);
	};

	const handleFacebookInvite = () => {
		const url = "https://dev-app.intuitionx.ai/studybuddy/";
		const text = `Join me for a quiz on ${topic}!\n\nInvite Token: ${token}`;
		window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(text)}`);
	};

	const handleXInvite = () => {
		const text = `Join me for a quiz on ${topic}!\n\nInvite Token: ${token}\n\nJoin now: https://dev-app.intuitionx.ai/studybuddy/`;
		window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`);
	};

	const handleLeaveGame = () => {
		setShowLeaveConfirm(true);
	};

	const confirmLeaveGame = () => {
		try {
			const u = typeof window !== 'undefined' ? localStorage.getItem('user') : null;
			const userId = u ? JSON.parse(u).userId as string : 'guest';
			if (sessionId && userId) {
				socketEmit.leaveRoom({ sessionId, userId });
			}
		} catch {}
		try { sessionStorage.setItem('gameSessionStatus', 'left'); } catch {}
		router.replace('/studybuddy');
	};

	return (
		<main className="min-h-screen bg-black text-white flex items-center justify-center px-4">
			<div className="w-full max-w-3xl relative">
				{/* X button to leave game (top-right corner) */}
				<button
					onClick={handleLeaveGame}
					className="absolute top-4 right-4 w-9 h-9 rounded-full hover:bg-[#FFFFFF1A] flex items-center justify-center focus:outline-none z-10"
					aria-label="Leave game"
				>
					<svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
						<path d="M18 6L6 18M6 6l12 12" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
					</svg>
				</button>

				<h1 className="text-5xl font-semibold text-center mb-6">
					Quiz your Brains ? Teach To Win!
				</h1>
				
				<div className="text-center mb-16">
					<p className="text-white/60 text-sm mb-2">Topic</p>
					<h2 className="text-3xl font-medium">{topic}</h2>
				</div>

				{/* Players Grid */}
				<div className="flex justify-center items-center gap-8 mb-16">
					{/* Invite Button */}
					<button
						onClick={() => setIsInviteModalOpen(true)}
						className="flex flex-col items-center gap-3 group"
					>
						<div className="w-24 h-24 rounded-2xl border-2 border-dashed border-blue-500/60 hover:border-blue-500 flex items-center justify-center transition-colors">
							<svg width="32" height="32" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
								<path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" fill="white"/>
							</svg>
						</div>
						<span className="text-white/80 text-sm font-medium">Invite</span>
					</button>

					{/* Player Avatars */}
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
							</div>
							<span className="text-white/80 text-sm font-medium">{player.userName}</span>
						</div>
					))}
				</div>

				{/* Play Now Button - Only for Creator */}
		{isCreator ? (
					<div className="flex flex-col items-center">
						<div className="flex justify-center">
							<button
								onClick={handleStartGame}
								disabled={players.length < 1 || gameStarted}
								className="px-16 py-4 rounded-2xl bg-[#0f0f0f] hover:bg-[#1a1a1a] border border-[#FFFFFF1A] text-white text-lg font-medium transition-colors flex items-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed"
							>
								<img src="/playnow.svg" alt="Play" className="w-6 h-6" />
								{gameStarted ? "Starting..." : "Play Now"}
							</button>
						</div>
						{startError && (
							<p className="mt-3 text-center text-red-400 text-sm">{startError}</p>
						)}
					</div>
				) : !gameStarted ? (
					/* Waiting message for non-creators */
					<div className="flex justify-center">
						<p className="text-white/60 text-lg">Waiting for host to start the game...</p>
					</div>
				) : null}
			</div>

			{/* Invite Modal */}
			{isInviteModalOpen && (
				<div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
					<div className="bg-[#0f0f0f] border border-[#FFFFFF1A] rounded-2xl p-8 w-full max-w-md mx-4">
						<div className="flex items-center justify-between mb-6">
							<h3 className="text-xl font-semibold">Invite friends to Play With!</h3>
							<button 
								onClick={() => setIsInviteModalOpen(false)}
								className="w-8 h-8 rounded-full hover:bg-[#FFFFFF1A] flex items-center justify-center focus:outline-none"
								aria-label="Close"
							>
								<svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
									<path d="M18 6L6 18M6 6l12 12" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
								</svg>
							</button>
						</div>

						{/* Invite Token Display */}
						<div className="mb-6 p-4 bg-[#1A1A1A] border border-[#FFFFFF1A] rounded-xl text-center">
							<p className="text-white/60 text-xs mb-2">Invite Token</p>
							<code className="text-2xl font-bold text-white tracking-wider">{token}</code>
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
                                <span className="text-white/80 text-sm">{copied ? 'Copied' : 'Copy'}</span>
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

			{/* Leave confirmation modal */}
			<ConfirmationModal
				isOpen={showLeaveConfirm}
				onClose={() => setShowLeaveConfirm(false)}
				onConfirm={confirmLeaveGame}
				title="Leave game?"
				message="You will exit the waiting room. Are you sure you want to leave?"
				confirmText="Leave"
				cancelText="Cancel"
			/>
		</main>
	);
}

export default WaitingRoomPage;

