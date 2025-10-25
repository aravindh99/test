import { io, Socket } from 'socket.io-client';

const SOCKET_URL = 'https://dev-api.intuitionx.ai/ix-socket';

let socket: Socket | null = null;

export const getSocket = (): Socket => {
  if (!socket) {
    socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    // Debug logging
    socket.on('connect', () => {
      console.log('Socket connected:', socket.id);
    });

    socket.on('disconnect', (reason) => {
      console.log('Socket disconnected:', reason);
    });

    socket.on('connect_error', (error) => {
      console.error('Socket connection error:', error);
    });

    // Log all incoming events for debugging
    socket.onAny((eventName, ...args) => {
      console.log('Socket event received:', eventName, args);
    });
  }
  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};

// Player → Server Events
export const socketEmit = {
  joinRoomByToken: (data: { inviteToken: string; userId: string }) => {
    getSocket().emit('joinRoomByToken', data);
  },
  
  joinRoom: (data: { sessionId: string; token: string; userId: string }) => {
    getSocket().emit('joinRoom', data);
  },
  
  startGame: (data: { sessionId: string; userId: string }) => {
    getSocket().emit('startGame', data);
  },
  
  submitAnswer: (data: { 
    sessionId: string; 
    userId: string; 
    questionId: string; 
    answer?: string;
    selectedIndex?: number;
    textAnswer?: string;
  }) => {
    getSocket().emit('submitAnswer', data);
  },
  
  requestEvaluation: (data: { sessionId: string }) => {
    getSocket().emit('requestEvaluation', data);
  },
  
  leaveRoom: (data: { sessionId: string; userId: string }) => {
    getSocket().emit('leaveRoom', data);
  },
};

// Server → Player: event subscription helpers
type GenericHandler<T = any> = (data: T) => void;

export const socketOn = {
  gameStarted: (handler: GenericHandler<GameStartedEvent>) => getSocket().on('gameStarted', handler),
  playerJoined: (handler: GenericHandler<PlayerJoinedEvent>) => getSocket().on('playerJoined', handler),
  playerRejoined: (handler: GenericHandler<PlayerJoinedEvent>) => getSocket().on('playerRejoined', handler),
  playerDisconnected: (handler: GenericHandler<any>) => getSocket().on('playerDisconnected', handler),
  playerLeft: (handler: GenericHandler<any>) => getSocket().on('playerLeft', handler),
  playerKicked: (handler: GenericHandler<any>) => getSocket().on('playerKicked', handler),
  answerSubmitted: (handler: GenericHandler<any>) => getSocket().on('answerSubmitted', handler),
  playerAnswered: (handler: GenericHandler<any>) => getSocket().on('playerAnswered', handler),
  evaluationReadinessUpdate: (handler: GenericHandler<any>) => getSocket().on('evaluationReadinessUpdate', handler),
  evaluationStarted: (handler: GenericHandler<any>) => getSocket().on('evaluationStarted', handler),
  evaluationComplete: (handler: GenericHandler<EvaluationCompleteEvent>) => getSocket().on('evaluationComplete', handler),
  evaluationError: (handler: GenericHandler<any>) => getSocket().on('evaluationError', handler),
  joinError: (handler: GenericHandler<any>) => getSocket().on('joinError', handler),
  gameError: (handler: GenericHandler<any>) => getSocket().on('gameError', handler),
};

export const socketOff = {
  gameStarted: (handler: GenericHandler<GameStartedEvent>) => getSocket().off('gameStarted', handler),
  playerJoined: (handler: GenericHandler<PlayerJoinedEvent>) => getSocket().off('playerJoined', handler),
  playerRejoined: (handler: GenericHandler<PlayerJoinedEvent>) => getSocket().off('playerRejoined', handler),
  playerDisconnected: (handler: GenericHandler<any>) => getSocket().off('playerDisconnected', handler),
  playerLeft: (handler: GenericHandler<any>) => getSocket().off('playerLeft', handler),
  playerKicked: (handler: GenericHandler<any>) => getSocket().off('playerKicked', handler),
  answerSubmitted: (handler: GenericHandler<any>) => getSocket().off('answerSubmitted', handler),
  playerAnswered: (handler: GenericHandler<any>) => getSocket().off('playerAnswered', handler),
  evaluationReadinessUpdate: (handler: GenericHandler<any>) => getSocket().off('evaluationReadinessUpdate', handler),
  evaluationStarted: (handler: GenericHandler<any>) => getSocket().off('evaluationStarted', handler),
  evaluationComplete: (handler: GenericHandler<EvaluationCompleteEvent>) => getSocket().off('evaluationComplete', handler),
  evaluationError: (handler: GenericHandler<any>) => getSocket().off('evaluationError', handler),
  joinError: (handler: GenericHandler<any>) => getSocket().off('joinError', handler),
  gameError: (handler: GenericHandler<any>) => getSocket().off('gameError', handler),
};

// Utility: ensure connection before emitting (optional helper)
export const waitForConnection = (timeoutMs = 10000): Promise<void> => {
  const s = getSocket();
  if (s.connected) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Socket connection timeout')), timeoutMs);
    const onConnect = () => {
      clearTimeout(timeout);
      s.off('connect', onConnect);
      resolve();
    };
    s.on('connect', onConnect);
  });
};

// Server → Player Events (types)
export interface Player {
  userId: string;
  userName: string;
  isActive: boolean;
  hasAnswered?: boolean;
  score?: number;
}

export interface SessionStatus {
  isStarted: boolean;
  isCompleted: boolean;
  playersReady: number;
  totalPlayers: number;
}

export interface Question {
  index: number;
  text: string;
  options?: Array<{ text: string }>;
  correctIndex?: number;
  hint?: string;
}

export interface PlayerJoinedEvent {
  sessionId: string;
  userId: string;
  userName: string;
  players: Player[];
  sessionStatus: SessionStatus;
  creatorUserId: string;
  mode: string;
  difficulty: string;
  questionCount: number;
  title: string;
  questions: Question[];
  isReadyToEvaluate: boolean;
  questionsAnswered: Record<string, any>;
  result: any;
  gameMode: string;
  isRejoin: boolean;
  message: string;
}

export interface GameStartedEvent {
  sessionId: string;
  message: string;
  players: Player[];
  sessionStatus: SessionStatus;
  creatorUserId: string;
  mode: string;
  difficulty: string;
  questionCount: number;
  title: string;
  questions: Question[];
  isReadyToEvaluate: boolean;
  questionsAnswered: Record<string, any>;
  result: any;
  gameMode: string;
  alreadyStarted: boolean;
}

export interface EvaluationCompleteEvent {
  sessionId: string;
  results: {
    leaderboard: Array<{
      userId: string;
      userName: string;
      score: number;
      rank: number;
    }>;
    playerResults: Record<string, {
      score: number;
      correctAnswers: number;
      totalQuestions: number;
      rank: number;
    }>;
  };
  message: string;
  players: Player[];
}

