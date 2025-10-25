"use client";

import { useState, useRef, useEffect } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import AudioReactiveOrb from "@/components/ui/AudioReactiveOrb";
import { getCompanion, syncCompanion } from "@/lib/companion";


// Extend Window interface for speech recognition
declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  onresult: ((event: any) => void) | null;
  onerror: ((event: any) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}

interface ChatMessage {
  question: string;
  answer?: string;
  audio?: string;
  timestamp: number;
}

function HomePage() {
  const router = useRouter();
  const [inputValue, setInputValue] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [isSupported, setIsSupported] = useState(false);
  const [audioStream, setAudioStream] = useState<MediaStream | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [playingAudioIndex, setPlayingAudioIndex] = useState<number | null>(null);
  const [voiceResponse, setVoiceResponse] = useState<string | null>(null);
  const [isVoiceMode, setIsVoiceMode] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [speechTimeout, setSpeechTimeout] = useState<NodeJS.Timeout | null>(null);
  const [companion, setCompanion] = useState<"Omniscience" | "Eddie" | "Luna">("Omniscience");
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const transcriptRef = useRef<string>("");
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);
  // WebSocket and streaming refs
  const wsRef = useRef<WebSocket | null>(null);
  const isWsOpenRef = useRef<boolean>(false);
  const sessionIdRef = useRef<string | null>(null);
  const audioChunksRef = useRef<Uint8Array[]>([]);
  const totalBytesRef = useRef<number>(0);
  const totalChunksRef = useRef<number>(0);
  const objectUrlRef = useRef<string | null>(null);

  // Fetch companion on mount
  useEffect(() => {
    const fetchCompanion = async () => {
      try {
        // Get cached companion first
        const cachedCompanion = getCompanion();
        setCompanion(cachedCompanion);
        
        // Try to sync with backend
        const userStr = localStorage.getItem("user");
        const parsed = userStr ? JSON.parse(userStr) : null;
        const userId = parsed?.userId;
        const token = localStorage.getItem("accessToken");
        
        if (userId && token) {
          const syncedCompanion = await syncCompanion(userId, token);
          setCompanion(syncedCompanion);
        }
      } catch (error) {
        console.error("Failed to fetch companion:", error);
        // Fallback to cached companion
        setCompanion(getCompanion());
      }
    };
    
    fetchCompanion();
  }, []);

  useEffect(() => {
    // Check if speech recognition is supported
    if (typeof window !== 'undefined' && ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
      setIsSupported(true);
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      
      if (recognitionRef.current) {
        recognitionRef.current.continuous = false;
        recognitionRef.current.interimResults = true;
        recognitionRef.current.lang = 'en-US';

        recognitionRef.current.onresult = (event: any) => {
          let finalTranscript = '';
          let interimTranscript = '';

          for (let i = event.resultIndex; i < event.results.length; i++) {
            const transcript = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              finalTranscript += transcript;
            } else {
              interimTranscript += transcript;
            }
          }

          if (finalTranscript) {
            // Store final transcript without duplicating
            transcriptRef.current = finalTranscript;
            setInputValue(finalTranscript);
          } else if (interimTranscript) {
            // Show interim results in real-time
            setInputValue(interimTranscript);
          }
        };

        recognitionRef.current.onerror = (event: any) => {
          setIsListening(false);
          
          // Handle different error types
          switch (event.error) {
            case 'no-speech':
              // This is expected when user doesn't speak - don't show error
              console.log('No speech detected - this is normal if user doesn\'t speak');
              break;
            case 'audio-capture':
              console.error('No microphone found');
              alert('No microphone found. Please check your microphone.');
              break;
            case 'not-allowed':
              console.error('Microphone access denied');
              alert('Microphone access denied. Please allow microphone access.');
              break;
            case 'network':
              console.error('Network error during speech recognition');
              alert('Network error. Please check your connection and try again.');
              break;
            case 'aborted':
              console.log('Speech recognition aborted - this is normal');
              break;
            default:
              console.error('Speech recognition error:', event.error);
              // Only show alert for unexpected errors
              if (event.error !== 'no-speech' && event.error !== 'aborted') {
                alert('Speech recognition error. Please try again.');
              }
          }
        };

        recognitionRef.current.onend = async () => {
          setIsListening(false);
          
          // Clear timeout
          if (speechTimeout) {
            clearTimeout(speechTimeout);
            setSpeechTimeout(null);
          }
          
          // Auto-send voice transcript when recording ends
          if (transcriptRef.current.trim()) {
            await handleChatSubmit(transcriptRef.current, true);
            transcriptRef.current = "";
          }
        };

        recognitionRef.current.onstart = () => {
          console.log('Speech recognition started');
        };
      }
    } else {
      console.log('Speech recognition not supported');
    }
  }, []);

  // Cleanup audio stream and timeouts on unmount
  useEffect(() => {
    return () => {
      if (audioStream) {
        audioStream.getTracks().forEach(track => track.stop());
      }
      // Stop any playing audio
      if (currentAudioRef.current) {
        currentAudioRef.current.pause();
        currentAudioRef.current = null;
      }
      // Clear speech timeout
      if (speechTimeout) {
        clearTimeout(speechTimeout);
      }
    };
  }, [audioStream, speechTimeout]);

  // Auto-scroll to bottom when new messages arrive and keep input visible
  useEffect(() => {
    if (bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
    if (inputRef.current) {
      // Ensure input bar is visible (especially on mobile keyboards)
      inputRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [chatHistory]);

  // Function to play audio from base64 string
  const playBase64Audio = (base64Audio: string, messageIndex?: number) => {
    try {
      // Stop any currently playing audio
      if (currentAudioRef.current) {
        currentAudioRef.current.pause();
        currentAudioRef.current = null;
      }

      if (messageIndex !== undefined) {
        setPlayingAudioIndex(messageIndex);
      }
      
      // Convert base64 to blob
      const binaryString = atob(base64Audio);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: 'audio/wav' });
      const audioUrl = URL.createObjectURL(blob);
      
      // Create and play audio
      const audio = new Audio(audioUrl);
      currentAudioRef.current = audio;
      setIsAudioPlaying(true);
      
      audio.onended = () => {
        setPlayingAudioIndex(null);
        URL.revokeObjectURL(audioUrl);
        currentAudioRef.current = null;
        setIsAudioPlaying(false);
        // Clear voice response after audio finishes
        setTimeout(() => setVoiceResponse(null), 2000);
      };
      
      audio.onerror = (error) => {
        console.error("Error playing audio:", error);
        setPlayingAudioIndex(null);
        URL.revokeObjectURL(audioUrl);
        currentAudioRef.current = null;
        setIsAudioPlaying(false);
      };
      
      audio.play().catch(err => {
        console.error("Error playing audio:", err);
        setPlayingAudioIndex(null);
        URL.revokeObjectURL(audioUrl);
        currentAudioRef.current = null;
        setIsAudioPlaying(false);
      });
    } catch (error) {
      console.error("Error processing base64 audio:", error);
      setPlayingAudioIndex(null);
      setIsAudioPlaying(false);
    }
  };

  // Function to play audio from raw bytes (Uint8Array)
  const playAudioBytes = (bytes: Uint8Array) => {
    try {
      if (currentAudioRef.current) {
        currentAudioRef.current.pause();
        currentAudioRef.current = null;
      }
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
      // Create a concrete ArrayBuffer and copy bytes to avoid SharedArrayBuffer typing issues
      const ab = new ArrayBuffer(bytes.byteLength);
      const view = new Uint8Array(ab);
      view.set(bytes);
      const blob = new Blob([ab], { type: 'audio/wav' });
      const audioUrl = URL.createObjectURL(blob);
      objectUrlRef.current = audioUrl;
      const audio = new Audio(audioUrl);
      currentAudioRef.current = audio;
      setIsAudioPlaying(true);
      audio.onended = () => {
        URL.revokeObjectURL(audioUrl);
        objectUrlRef.current = null;
        currentAudioRef.current = null;
        setIsAudioPlaying(false);
        setTimeout(() => setVoiceResponse(null), 2000);
      };
      audio.onerror = () => {
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        objectUrlRef.current = null;
        currentAudioRef.current = null;
        setIsAudioPlaying(false);
      };
      void audio.play().catch(() => {
        // Autoplay might be blocked; user can trigger later
      });
    } catch (e) {
      console.error('Error playing audio bytes:', e);
    }
  };

  // Helpers for WS message handling
  const base64ToUint8Array = (b64: string): Uint8Array => {
    const bin = atob(b64);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  };

  const concatUint8Arrays = (chunks: Uint8Array[], totalLen: number): Uint8Array => {
    const out = new Uint8Array(totalLen);
    let offset = 0;
    for (const ch of chunks) {
      out.set(ch, offset);
      offset += ch.length;
    }
    return out;
  };

  const closeWs = () => {
    try {
      if (wsRef.current && isWsOpenRef.current) {
        wsRef.current.close(1000, 'client closing');
      }
    } catch {}
    isWsOpenRef.current = false;
    wsRef.current = null;
  };

  const openWs = async (): Promise<void> => {
    return new Promise((resolve, reject) => {
      if (wsRef.current && isWsOpenRef.current) {
        resolve();
        return;
      }
      const ws = new WebSocket('wss://dev-api.intuitionx.ai/ws/chat');
      wsRef.current = ws;

      ws.onopen = () => {
        isWsOpenRef.current = true;
        resolve();
      };

      ws.onerror = (e) => {
        console.error('WebSocket error', e);
        reject(new Error('WebSocket error'));
      };

      ws.onclose = () => {
        isWsOpenRef.current = false;
      };

      ws.onmessage = (evt) => {
        try {
          const data = JSON.parse(evt.data || '{}');
          const type = data.type;
          const payload = data.data || {};

          switch (type) {
            case 'status': {
              // Optionally log or surface status
              break;
            }
            case 'metadata': {
              if (payload.sessionId) sessionIdRef.current = payload.sessionId;
              break;
            }
            case 'text': {
              // On first text for voice mode, clear thinking and show
              if (isVoiceMode) {
                setIsThinking(false);
                setVoiceResponse(prev => {
                  const nextText = payload.text || '';
                  if (!prev) return nextText;
                  // Replace or append; choose append for streaming feel
                  return `${prev} ${nextText}`.trim();
                });
              } else {
                // Update last message's answer progressively
                setChatHistory(prev => {
                  const updated = [...prev];
                  const lastIndex = updated.length - 1;
                  if (lastIndex >= 0) {
                    const prior = updated[lastIndex].answer || '';
                    const nextText = payload.text || '';
                    updated[lastIndex] = {
                      ...updated[lastIndex],
                      answer: prior ? `${prior} ${nextText}`.trim() : nextText
                    };
                  }
                  return updated;
                });
              }
              break;
            }
            case 'audio_chunk': {
              // Start timings/clear thinking once audio starts
              setIsThinking(false);
              const chunkNum = payload.chunkNum ?? 0;
              if (!totalChunksRef.current) totalChunksRef.current = payload.totalChunks || 0;
              const bytes = base64ToUint8Array(payload.chunk || '');
              audioChunksRef.current.push(bytes);
              totalBytesRef.current += bytes.length;
              // Play when last arrives
              if (payload.isLast) {
                const all = concatUint8Arrays(audioChunksRef.current, totalBytesRef.current);
                // reset accumulators
                audioChunksRef.current = [];
                totalBytesRef.current = 0;
                totalChunksRef.current = 0;
                playAudioBytes(all);
              }
              break;
            }
            case 'audio': {
              setIsThinking(false);
              const bytes = base64ToUint8Array(payload.audio || '');
              playAudioBytes(bytes);
              break;
            }
            case 'timing': {
              // optional diagnostics
              break;
            }
            case 'complete': {
              // Mark completion; in voice mode, audio/text should already be handled
              setIsThinking(false);
              break;
            }
            case 'error': {
              console.error('WS error payload:', payload);
              setIsThinking(false);
              alert(`Error: ${payload.message || 'unknown error'}`);
              break;
            }
            default:
              break;
          }
        } catch (e) {
          console.error('Invalid WS message', e);
        }
      };
    });
  };

  const handleMicClick = async () => {
    if (!isSupported) {
      alert('Speech recognition is not supported in this browser.');
      return;
    }

    try {
      if (isListening) {
        // Stop recording
        recognitionRef.current?.stop();
        setIsListening(false);
        
        // Clear timeout
        if (speechTimeout) {
          clearTimeout(speechTimeout);
          setSpeechTimeout(null);
        }
        
        // Stop audio stream
        if (audioStream) {
          audioStream.getTracks().forEach(track => track.stop());
          setAudioStream(null);
        }
      } else {
        // Start recording
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        setAudioStream(stream);
        recognitionRef.current?.start();
        setIsListening(true);
        
        // Set a timeout to automatically stop listening after 10 seconds if no speech
        const timeout = setTimeout(() => {
          if (isListening) {
            recognitionRef.current?.stop();
            setIsListening(false);
            if (audioStream) {
              audioStream.getTracks().forEach(track => track.stop());
              setAudioStream(null);
            }
          }
        }, 10000);
        setSpeechTimeout(timeout);
      }
    } catch (error) {
      console.error('Error accessing microphone:', error);
      alert('Please allow microphone access to use voice input.');
      setIsListening(false);
      setAudioStream(null);
      
      // Clear timeout on error
      if (speechTimeout) {
        clearTimeout(speechTimeout);
        setSpeechTimeout(null);
      }
    }
  };

  const handleChatSubmit = async (transcript: string, isVoice: boolean = false) => {
    if (!transcript.trim() || isSending) return;

    const questionText = transcript.trim();
    
    // Clear input immediately after sending
    setInputValue("");

    if (!isVoice) {
      // Text mode: add user message to chat history immediately
      const userMessage: ChatMessage = {
        question: questionText,
        answer: "", // Will be filled when response arrives
        timestamp: Date.now()
      };
      setChatHistory(prev => [...prev, userMessage]);
      setIsVoiceMode(false);
    }

    setIsSending(true);
    if (isVoice) {
      // show thinking state while waiting for response
      setIsThinking(true);
    }
    
    try {
      // Get userId from localStorage
      const userStr = typeof window !== "undefined" ? localStorage.getItem("user") : null;
      const parsed = userStr ? JSON.parse(userStr) : null;
      const userId = parsed?.userId || "guest";

      // Ensure WebSocket is open
      await openWs();

      // Voice mode: prime response area
      if (isVoice) {
        setIsVoiceMode(true);
        setVoiceResponse("");
      }

      const payload = {
        userId,
        transcript: questionText,
        sessionId: sessionIdRef.current,
        conversationHistory: [] as any[]
      };

      wsRef.current?.send(JSON.stringify(payload));
    } catch (error) {
      console.error("Chat error:", error);
      alert("Failed to send message. Please try again.");
      if (!isVoice) {
        setChatHistory(prev => prev.slice(0, -1));
      }
    } finally {
      setIsSending(false);
      // keep thinking in voice mode until first text/audio comes via WS
      // return focus to the input for quick follow-ups
      if (inputRef.current) {
        // use microtask to ensure DOM is updated before focusing
        setTimeout(() => inputRef.current?.focus(), 0);
      }
    }
  };

  const handleInputSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputValue.trim() && !isSending) {
      handleChatSubmit(inputValue, false);
    }
  };

  const handleSendClick = () => {
    if (inputValue.trim() && !isSending) {
      handleChatSubmit(inputValue, false);
    }
  };

  const handleBackClick = () => {
    // Reset to orb page
    setChatHistory([]);
    setVoiceResponse(null);
    setIsVoiceMode(false);
    setInputValue("");
    setPlayingAudioIndex(null);
    if (currentAudioRef.current) {
      currentAudioRef.current.pause();
      currentAudioRef.current = null;
    }
    // Revoke any audio URL and close WS
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    closeWs();
  };

  // Cleanup on unmount: close WS and revoke URLs
  useEffect(() => {
    return () => {
      try {
        if (objectUrlRef.current) {
          URL.revokeObjectURL(objectUrlRef.current);
          objectUrlRef.current = null;
        }
      } catch {}
      closeWs();
    };
  }, []);

  return (
    <main className="h-[calc(100vh-80px)] overflow-hidden bg-black flex flex-col relative px-4 sm:px-6">

      {chatHistory.length === 0 && (
        <div className="absolute w-full h-[60vh] md:h-[78vh] -top-[5vh] md:-top-[4vh] left-0 z-[1] pointer-events-none">
          <AudioReactiveOrb 
            companion={companion}
            audioSource={isListening ? audioStream : currentAudioRef.current}
            isPlaying={isListening || isAudioPlaying}
          />
        </div>
      )}


     
      {chatHistory.length > 0 && (
        <div className="pt-6 px-6">
          <button
            onClick={handleBackClick}
            className="flex items-center space-x-2 text-white hover:text-gray-400 transition-colors"
            aria-label="Back to home"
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
            <span className="text-lg font-medium">Back</span>
          </button>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col px-6 overflow-hidden relative z-[2] min-h-0">
        {chatHistory.length === 0 ? (
          // Empty state - show greeting and orb (with voice response if in voice mode)
          <div className="flex-1 flex flex-col items-center justify-center">
            

            {/* Thinking/Response overlay (above orb) */}
            <div className="relative mb-16 w-full flex items-center justify-center">
              {isThinking && (
                <div className="absolute right-4 top-12 w-80 max-w-sm z-[2]">
                  <div className="flex space-x-2">
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                  </div>
                  <p className="text-[#d4d0cf] text-sm ">Thinking...</p>
                </div>
              )}
              {voiceResponse && (
                <div className="absolute right-4 top-12 w-80 max-w-sm animate-fadeIn z-[2]">
                  <p className="text-white text-base leading-relaxed">{voiceResponse}</p>
                </div>
              )}
            </div>
          </div>
        ) : (
          // Chat history view
          <div className="flex-1 overflow-hidden flex flex-col pt-6 min-h-0">
            <div 
              ref={chatContainerRef}
              className="flex-1 overflow-y-auto no-scrollbar space-y-6 pb-28 max-w-4xl mx-auto w-full"
            >
              {chatHistory.map((message, index) => (
                <div key={index} className="space-y-4">
                  {/* User question */}
                  <div className="flex justify-end">
                    <div className="rounded-2xl px-4 py-2 max-w-[80%] bg-[#141515] border border-white/10">
                      <p className="text-white">{message.question}</p>
                    </div>
                  </div>
                  
                  {/* AI answer or loading */}
                  {message.answer ? (
                    <div className="flex justify-start items-start space-x-3">
                      <div 
                        className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 mt-5"
                        style={{
                          background: 'linear-gradient(#131313,#131313) padding-box, linear-gradient(90deg, rgba(10, 132, 255, 0.8) 0%, rgba(94, 92, 230, 0.8) 25%, rgba(191, 90, 242, 0.8) 50%, rgba(255, 55, 95, 0.8) 75%, rgba(255, 159, 10, 0.8) 94.71%) border-box',
                          border: '2px solid transparent'
                        }}
                      >
                        <span className="w-3 h-3 rounded-full bg-[#141414]" />
                      </div>
                      <div className="bg-[#141515] border border-white/10 rounded-2xl px-6 py-3 max-w-[80%] flex-1">
                        <p className="text-white">{message.answer}</p>
                        {message.audio && (
                          <button
                            onClick={() => playBase64Audio(message.audio!, index)}
                            disabled={playingAudioIndex !== null}
                            className="mt-3 flex items-center space-x-2 text-gray-400 hover:text-gray-300 transition-colors disabled:opacity-50"
                            aria-label="Play audio response"
                          >
                            <svg
                              width="20"
                              height="20"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              {playingAudioIndex === index ? (
                                <>
                                  <rect x="6" y="4" width="4" height="16" />
                                  <rect x="14" y="4" width="4" height="16" />
                                </>
                              ) : (
                                <polygon points="5 3 19 12 5 21 5 3" />
                              )}
                            </svg>
                            <span className="text-sm">
                              {playingAudioIndex === index ? "Playing..." : "Play audio"}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="flex justify-start items-start space-x-3">
                      <div 
                        className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
                        style={{
                          background: 'linear-gradient(#131313,#131313) padding-box, linear-gradient(90deg, rgba(10, 132, 255, 0.8) 0%, rgba(94, 92, 230, 0.8) 25%, rgba(191, 90, 242, 0.8) 50%, rgba(255, 55, 95, 0.8) 75%, rgba(255, 159, 10, 0.8) 94.71%) border-box',
                          border: '2px solid transparent'
                        }}
                      >
                        <span className="w-3 h-3 rounded-full bg-[#141414]" />
                      </div>
                      <div className="bg-[#141515] border border-white/10 rounded-2xl px-6 py-3">
                        <div className="flex space-x-2">
                          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ))}
              <div ref={bottomRef} />
            </div>
          </div>
        )}
      </div>

      {/* Input Bar */}
      <div className="w-full px-4 sm:px-6 pb-6 relative z-[2] mt-auto">
        <form onSubmit={handleInputSubmit} className="max-w-4xl mx-auto">
          <div className={`relative flex items-center rounded-2xl px-4 sm:px-6 py-3 sm:py-4 transition-all duration-200 ${
            isListening 
              ? 'bg-red-900/20 border-2 border-red-500' 
              : 'bg-[#1F212166] border-2 border-[#66666680]'
          }`}>
           
            
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={isListening ? "Listening..." : "Ask Anything..."}
              className="flex-1 bg-transparent text-white placeholder-gray-400 outline-none text-base sm:text-lg"
              disabled={isListening || isSending}
              ref={inputRef}
            />
            
            {/* Send Button */}
            {!isListening && inputValue.trim() && (
              <button
                type="button"
                onClick={handleSendClick}
                disabled={isSending}
                className="ml-4 p-3 rounded-full transition-all duration-200 bg-transparent hover:bg-gray-900 disabled:opacity-50"
                aria-label="Send message"
              >
                <Image
                  src="/send.svg"
                  alt="Send"
                  width={20}
                  height={20}
                  className="text-white"
                />
              </button>
            )}
            
            {/* Microphone/Stop Button */}
            {(!inputValue.trim() || isListening) && (
              <button
                type="button"
                onClick={handleMicClick}
                disabled={isSending}
                className={`ml-4 p-3 rounded-full transition-all duration-200 ${
                  isListening 
                    ? 'bg-red-500 hover:bg-red-600 animate-pulse' 
                    : 'bg-transparent hover:bg-gray-900'
                } disabled:opacity-50`}
                aria-label={isListening ? "Stop recording" : "Start voice input"}
              >
                {isListening ? (
                  // Stop icon
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    className="text-white"
                  >
                    <rect
                      x="6"
                      y="6"
                      width="12"
                      height="12"
                      rx="2"
                      fill="currentColor"
                    />
                  </svg>
                ) : (
                  // Microphone icon
                  <Image
                    src="/mic.svg"
                    alt="Microphone"
                    width={20}
                    height={20}
                    className="text-white"
                  />
                )}
              </button>
            )}
          </div>
          </form>
      </div>
    </main>
  );
}

export default HomePage;