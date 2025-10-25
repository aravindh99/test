"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import axios from "axios";
import { withPublicRoute } from "@/lib/withAuth";

function ReferralPage() {
  const router = useRouter();
  const baseApiUrl = process.env.NEXT_PUBLIC_BASE_API;
  const [code, setCode] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [note] = useState("Friend used my referral code");

  const referredUserId = useMemo(() => {
    try {
      const userData = localStorage.getItem("user") ;
      const parsed = userData ? JSON.parse(userData) : null;
      return parsed?.userId || "";
    } catch {
      return "";
    }
  }, []);

  const { mutate, isPending } = useMutation({
    mutationFn: async () => {
      if (!baseApiUrl) throw new Error("API URL not configured");
      if (!referredUserId) throw new Error("User not found");
      return await axios.post(`${baseApiUrl}/api/ix-user-service/referrals/use-code`, {
        referredUserId,
        referralCode: code.trim().toUpperCase(),
        notes: note,
      }, { headers: { "Content-Type": "application/json" } });
    },
    onSuccess: () => {
      router.push("/interests");
    },
    onError: (err: any) => {
      setErrorMsg(err?.response?.data?.message || "Invalid referral code");
      // proceed to interests even if invalid? Keep user in control.
    }
  });

  return (
    <main className="flex flex-col items-center justify-center min-h-[calc(100vh-80px)] px-6 py-12">
      <div className="w-full max-w-md">
        <h2 className="text-2xl font-semi-bold mb-2">Enter Your Referral Code</h2>
        <p className="text-white/80 mb-6">Unlock rewards by using a friend's code. You can skip this step.</p>

        {errorMsg && (
          <div className="mb-6 p-4 bg-red-900/20 border border-red-500 rounded-lg">
            <p className="text-red-400 text-sm">{errorMsg}</p>
          </div>
        )}

        <div className="space-y-4">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="w-full px-4 py-3 bg-[#131313] border border-[#FFFFFF1A] rounded-lg text-white focus:outline-none focus:border-[#D5D5D575] transition-colors"
          />
          <div className="flex gap-3">
            <button
              onClick={() => router.push("/interests")}
              className="flex-1 px-4 py-3 rounded-lg bg-[#131313] text-white border border-[#FFFFFF1A] hover:bg-[#FFFFFF2A]"
            >
              Skip
            </button>
            <button
              onClick={() => { setErrorMsg(""); mutate(); }}
              disabled={isPending || !code.trim()}
              className="flex-1 px-4 py-3 rounded-lg bg-[#131313] text-white border border-[#FFFFFF1A] hover:bg-[#FFFFFF2A] disabled:opacity-50"
            >
              {isPending ? "Applying..." : "Apply Code"}
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}

export default withPublicRoute(ReferralPage);


