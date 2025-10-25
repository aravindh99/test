"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { getBaseApiUrl } from "@/lib/utils";
import { useToast } from "@/components/ui/Toast";

interface FeedbackData {
    userId: string;
    rating: number;
    preference: string[];
    textFeedback: string;
}

function FeedbackPage() {
    const router = useRouter();
    const { showToast } = useToast();
    const [rating, setRating] = useState(0);
    const [selectedPreferences, setSelectedPreferences] = useState<string[]>([]);
    const [textFeedback, setTextFeedback] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showSuccess, setShowSuccess] = useState(false);
    const [userId, setUserId] = useState("");

    // Get user ID from localStorage
    useEffect(() => {
        const userData = typeof window !== "undefined" ? localStorage.getItem("user") : null;
        if (userData) {
            const parsed = JSON.parse(userData);
            setUserId(parsed.userId || "UvMk7JRuGc6jBJBR");
        } else {
            setUserId("UvMk7JRuGc6jBJBR"); // Default fallback
        }
    }, []);

    const preferences = [
        { id: "clean_explanations", label: "Clean explanations" },
        { id: "TpLbE4pf2FPvxgDH", label: "Relevant Content" },
        { id: "pi66FaGE1ppjSYrF", label: "Helpful" },
        { id: "jNgtBCqx37JwfTRJ", label: "Accurate" },
        { id: "agYr4TfHSkmPMr2D", label: "Friendly Companion" },
        { id: "q5mF1C5paWaxoApj", label: "Engaging" }
    ];

    const handleRatingClick = (selectedRating: number) => {
        setRating(selectedRating);
    };

    const handlePreferenceToggle = (preferenceId: string) => {
        setSelectedPreferences(prev => 
            prev.includes(preferenceId) 
                ? prev.filter(id => id !== preferenceId)
                : [...prev, preferenceId]
        );
    };

    const handleSubmit = async () => {
        if (rating === 0) {
            showToast({
                type: "warning",
                title: "Rating Required",
                message: "Please select a rating before submitting feedback."
            });
            return;
        }

        setIsSubmitting(true);

        try {
            const feedbackData: FeedbackData = {
                userId,
                rating,
                preference: selectedPreferences,
                textFeedback: textFeedback.trim()
            };

            const baseApiUrl = getBaseApiUrl();
            const response = await fetch(`${baseApiUrl}/feedback`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(feedbackData)
            });

            if (response.ok) {
                setShowSuccess(true);
                // Auto redirect after 3 seconds
                setTimeout(() => {
                    router.push("/account");
                }, 3000);
            } else {
                console.error("Error submitting feedback:", response.statusText);
                showToast({
                    type: "error",
                    title: "Submission Failed",
                    message: "Error submitting feedback. Please try again."
                });
            }
        } catch (error) {
            console.error("Error submitting feedback:", error);
            showToast({
                type: "error",
                title: "Submission Failed",
                message: "Error submitting feedback. Please try again."
            });
        } finally {
            setIsSubmitting(false);
        }
    };

    if (showSuccess) {
        return (
            <main className="min-h-[calc(100vh-80px)] bg-black text-white flex items-center justify-center">
                <div className="text-center">
                    <h1 className="text-2xl font-semibold text-white">Thanks for submitting feedback</h1>
                </div>
            </main>
        );
    }

    return (
        <main className="min-h-[calc(100vh-80px)] bg-black text-white">
            <div className="flex items-center justify-center min-h-[calc(100vh-80px)] px-4 sm:px-6 lg:px-8">
                <div className="w-full max-w-2xl">
                    {/* Title Section */}
                    <div className="text-center mb-16">
                        <h1 className="text-4xl sm:text-5xl font-bold mb-4 text-white">Feedback</h1>
                        <p className="text-xl text-white">Mark your feedback to share your experience</p>
                    </div>

                    {/* Feedback Form */}
                    <div className="p-6 sm:p-8">
                        {/* Experience Rating */}
                        <div className="mb-10">
                            <h3 className="text-white text-lg mb-6">How was your Experience ?</h3>
                            <div className="flex gap-3 justify-center">
                                {[1, 2, 3, 4, 5].map((star) => (
                                    <button
                                        key={star}
                                        onClick={() => handleRatingClick(star)}
                                        className="focus:outline-none"
                                    >
                                        <svg
                                            width="40"
                                            height="40"
                                            viewBox="0 0 24 24"
                                            fill={star <= rating ? "#FFD700" : "none"}
                                            stroke={star <= rating ? "#FFD700" : "#FFFFFF"}
                                            strokeWidth="1.5"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            className="hover:scale-110 transition-transform"
                                        >
                                            <polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26" />
                                        </svg>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Preference Tags */}
                        <div className="mb-10">
                            <h3 className="text-white text-lg mb-6">What did you like most?</h3>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                {preferences.map((pref) => (
                                    <button
                                        key={pref.id}
                                        onClick={() => handlePreferenceToggle(pref.id)}
                                        className={`px-4 py-3 rounded-xl text-sm font-medium transition-all ${
                                            selectedPreferences.includes(pref.id)
                                                ? "border bg-clip-padding text-white"
                                                : "bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] border border-[#FFFFFF14] text-white/80"
                                        }`}
                                        style={
                                            selectedPreferences.includes(pref.id)
                                                ? {
                                                    background: "linear-gradient(#0b0b0b,#0b0b0b) padding-box, linear-gradient(90deg, rgba(10, 132, 255, 0.8) 0%, rgba(94, 92, 230, 0.8) 25%, rgba(191, 90, 242, 0.8) 50%, rgba(255, 55, 95, 0.8) 75%, rgba(255, 159, 10, 0.8) 94.71%) border-box",
                                                    border: "1px solid transparent",
                                                }
                                                : undefined
                                        }
                                    >
                                        {pref.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Text Feedback */}
                        <div className="mb-10">
                            <h3 className="text-white text-lg mb-6">Do you have anything to add ?</h3>
                            <textarea
                                value={textFeedback}
                                onChange={(e) => setTextFeedback(e.target.value)}
                                placeholder="Eg: The answers are soo informatic good Ai tutor Companion"
                                className="w-full min-h-[140px] px-4 py-4 bg-[#1A1A1A] border border-[#FFFFFF1A] rounded-2xl text-white placeholder-white/60 focus:outline-none focus:border-white/40 resize-none text-sm"
                            />
                        </div>

                        {/* Submit Button */}
                        <button
                            onClick={handleSubmit}
                            disabled={isSubmitting || rating === 0}
                            className="w-full px-6 py-4 rounded-2xl bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] border border-[#FFFFFF14] text-white font-semibold disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none transition-all"
                        >
                            {isSubmitting ? "Submitting..." : "Submit Feedback"}
                        </button>
                    </div>
                </div>
            </div>
        </main>
    );
}

export default FeedbackPage;
