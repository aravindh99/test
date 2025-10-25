"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import axios from "axios";
import { Loader2 } from "lucide-react";
import { withPublicRoute } from "@/lib/withAuth";

const CODE_LENGTH = 6;

const ForgotVerifyPage = () => {
  const router = useRouter();
  const baseApiUrl = process.env.NEXT_PUBLIC_BASE_API;
  const email = useMemo(() => {
    try { return sessionStorage.getItem("fpEmail") || ""; } catch { return ""; }
  }, []);
  const [errorMsg, setErrorMsg] = useState("");
  const [codeDigits, setCodeDigits] = useState<string[]>(Array(CODE_LENGTH).fill(""));
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => { inputsRef.current[0]?.focus(); }, []);

  const { mutate, isPending } = useMutation({
    mutationFn: async (payload: { email: string; confirmationCode: string }) => {
      if (!baseApiUrl) throw new Error("API URL not configured");
      return await axios.post(`${baseApiUrl}/api/ix-user-service/users/verify-confirmation-code`, payload, {
        headers: { "Content-Type": "application/json" },
      });
    },
    onSuccess: () => router.push("/forgot-password/reset"),
    onError: (err: any) => setErrorMsg(err?.response?.data?.message || "Verification failed"),
  });

  const handleChange = (index: number, value: string) => {
    if (!/^[0-9]?$/.test(value)) return;
    const next = [...codeDigits];
    next[index] = value;
    setCodeDigits(next);
    if (value && index < CODE_LENGTH - 1) inputsRef.current[index + 1]?.focus();
    const full = next.join("");
    if (full.length === CODE_LENGTH && email && !isPending) {
      mutate({ email, confirmationCode: full });
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !codeDigits[index] && index > 0) inputsRef.current[index - 1]?.focus();
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData("text").trim();
    if (/^\d{6}$/.test(text)) {
      const arr = text.split("");
      setCodeDigits(arr);
      arr.forEach((ch, i) => { if (inputsRef.current[i]) inputsRef.current[i]!.value = ch; });
      if (email && !isPending) mutate({ email, confirmationCode: text });
      e.preventDefault();
    }
  };

  return (
    <main className="flex flex-col items-center justify-center min-h-[calc(100vh-80px)] px-6 py-12">
      <div className="w-full max-w-xl">
        <h2 className="text-2xl font-semi-bold mb-3">Verification Code</h2>
        <p className="text-white/80 mb-8">Enter the code we sent to your email</p>

        {errorMsg && (
          <div className="mb-6 p-4 bg-red-900/20 border border-red-500 rounded-lg">
            <p className="text-red-400 text-sm">{errorMsg}</p>
          </div>
        )}

        <div className="flex gap-4 mb-8">
          {codeDigits.map((digit, i) => (
            <input
              key={i}
              ref={(el) => { inputsRef.current[i] = el; }}
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={1}
              value={digit}
              onChange={(e) => handleChange(i, e.target.value)}
              onKeyDown={(e) => handleKeyDown(i, e)}
              onPaste={handlePaste}
              disabled={isPending}
              className="w-14 h-14 text-center text-lg bg-[#131313] border border-[#FFFFFF1A] rounded-xl text-white focus:outline-none focus:border-orange-500"
              aria-label={`Digit ${i + 1}`}
            />
          ))}
        </div>

        {/* Verify button removed; auto-submit triggers on last digit or paste */}
      </div>
    </main>
  );
};

export default withPublicRoute(ForgotVerifyPage);


