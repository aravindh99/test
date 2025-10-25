"use client";

import { useState, useMemo, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import axios from "axios";
import { useRouter } from "next/navigation";
import AudioReactiveOrb from "@/components/ui/AudioReactiveOrb";
import { setCompanion, getCompanion } from "@/lib/companion";

type Companion = "Omniscience" | "Eddie" | "Luna";

const companions: { 
  id: Companion; 
  name: string; 
  description: string; 
  gender?: string;
  ageRange?: string;
}[] = [
  {
    id: "Omniscience",
    name: "Omniscience",
    description: "The Ultimate Educational Companion to make your education Next level."
  },
  {
    id: "Eddie",
    name: "Eddie",
    description: "Eddie (Male) is for kids 13+ and designed to spark early curiosity in a fun, engaging way.",
    gender: "Male",
    ageRange: "13+"
  },
  {
    id: "Luna",
    name: "Luna", 
    description: "Luna (Female) is for kids 13+ and designed to spark early curiosity in a fun, engaging way.",
    gender: "Female",
    ageRange: "13+"
  }
];

function CompanionPage() {
  const router = useRouter();
  const baseApiUrl = process.env.NEXT_PUBLIC_BASE_API;
  const [selectedCompanion, setSelectedCompanion] = useState<Companion>("Omniscience");

  // Load the currently selected companion on mount
  useEffect(() => {
    const currentCompanion = getCompanion();
    setSelectedCompanion(currentCompanion);
  }, []);

  const { mutate: updateCompanion, isPending: isUpdating } = useMutation({
    mutationFn: async (companion: Companion) => {
      const userData = typeof window !== "undefined" ? localStorage.getItem("user") : null;
      const parsedUser = userData ? JSON.parse(userData) : null;
      const userId = parsedUser?.userId;
      
      if (!userId) {
        throw new Error("User not found. Please login again.");
      }

      const token = typeof window !== "undefined" ? localStorage.getItem("accessToken") : null;
      
      if (!token) {
        throw new Error("Authentication token not found. Please login again.");
      }
      
      // Use the new companion sync utility
      await setCompanion(companion, userId, token);
    },
    onSuccess: () => {
      router.push("/home");
    },
    onError: (error) => {
      console.error("Failed to update companion:", error);
    },
  });

  const handleNext = () => {
    const currentCompanion = getCompanion();
    // Only update if the user selected a different companion
    if (selectedCompanion !== currentCompanion) {
      updateCompanion(selectedCompanion);
    } else {
      // If no change, just navigate back to home
      router.push("/home");
    }
  };

  const selectedCompanionData = useMemo(() => 
    companions.find(c => c.id === selectedCompanion), 
    [selectedCompanion]
  );

  return (
    <main className="flex  bg-black">
        {/* Left Panel - Companion Selection */}
        <div className="flex-1 p-8 flex flex-col justify-between">
          <div>
            <h1 className="text-4xl font-bold text-white mb-4">Choose Companion</h1>
            <p className="text-white/80 text-lg mb-12">Select a Companion to continue you experience on learning</p>

            <div className="space-y-6">
              {companions.map((companion) => (
                <div
                  key={companion.id}
                  onClick={() => setSelectedCompanion(companion.id)}
                  className={`p-6 rounded-xl cursor-pointer transition-all duration-200 ${
                    selectedCompanion === companion.id
                      ? "border-2 border-transparent bg-gradient-to-r from-orange-500 to-blue-500 bg-clip-border"
                      : "border border-white/20 hover:border-white/40 bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A]"
                  }`}
                  style={selectedCompanion === companion.id ? {
                    background: "linear-gradient(#131313, #131313) padding-box, linear-gradient(90deg, #FF6B35 0%, #4A90E2 100%) border-box",
                    border: "2px solid transparent"
                  } : {}}
                >
                  <h3 className="text-xl font-semibold text-white mb-2">{companion.name}</h3>
                  <p className="text-white/70 text-sm leading-relaxed">{companion.description}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-8">
            <button
              onClick={handleNext}
              disabled={isUpdating}
              className="w-full bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] disabled:opacity-50 disabled:cursor-not-allowed text-white py-4 px-6 rounded-lg text-lg font-medium transition-colors"
            >
              {isUpdating ? "Saving..." : "Load model"}
            </button>
          </div>
        </div>

        {/* Right Panel - Companion Visual */}
        <div className="flex-1 p-8 flex flex-col items-center justify-center">
          <h2 className="text-4xl font-bold text-white mb-8">{selectedCompanionData?.name}</h2>
          
          {/* Animated Orb */}
          <AudioReactiveOrb 
            companion={selectedCompanion} 
            audioSource={null} 
            isPlaying={false} 
          />
        </div>
    </main>
  );
}

export default CompanionPage;
