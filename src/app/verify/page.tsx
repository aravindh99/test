"use client";

import { ArrowLeft, Loader2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import axios from "axios";
import { setAuthData } from "@/lib/auth";
import { withPublicRoute } from "@/lib/withAuth";

const CODE_LENGTH = 6;

const VerifyPage = () => {
  const router = useRouter();
  const baseApiUrl = process.env.NEXT_PUBLIC_BASE_API;
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [resendCountdown, setResendCountdown] = useState(0);
  const [codeDigits, setCodeDigits] = useState<string[]>(Array(CODE_LENGTH).fill(""));
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);

  const email = useMemo(() => {
    try { return sessionStorage.getItem("signupEmail") || ""; } catch { return ""; }
  }, []);
  const password = useMemo(() => {
    try { return sessionStorage.getItem("signupPassword") || ""; } catch { return ""; }
  }, []);
  const userId = useMemo(() => {
    try { return sessionStorage.getItem("signupUserId") || ""; } catch { return ""; }
  }, []);

  useEffect(() => {
    inputsRef.current[0]?.focus();
  }, []);

  // Countdown timer for resend button
  useEffect(() => {
    if (resendCountdown > 0) {
      const timer = setTimeout(() => {
        setResendCountdown(resendCountdown - 1);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCountdown]);

  const { mutate, isPending } = useMutation({
    mutationFn: async (payload: { email: string; password: string; code: string }) => {
      if (!baseApiUrl) throw new Error("API URL not configured");
      return await axios.post(`${baseApiUrl}/api/ix-user-service/users/verify-email`, payload, {
        headers: { "Content-Type": "application/json" },
      });
    },
    onSuccess: async () => {
      try {
        setErrorMsg("");
        setSuccessMsg("");
        // After successful verification, automatically log the user in
        const baseApiUrl = process.env.NEXT_PUBLIC_BASE_API;
        if (baseApiUrl) {
          const loginResponse = await axios.post(`${baseApiUrl}/api/ix-user-service/users/login`, {
            email: email,
            password: password,
          }, {
            headers: { "Content-Type": "application/json" },
          });

          if (loginResponse.data.statusCode === 201) {
            // Create user object with the stored userId from signup
            const userData = {
              ...loginResponse.data.data.user,
              userId: userId || loginResponse.data.data.user.userId
            };
            // Store tokens and user data using utility function
            setAuthData(loginResponse.data.data.tokens, userData);
          }
        }
        
        sessionStorage.removeItem("signupEmail");
        sessionStorage.removeItem("signupPassword");
        sessionStorage.removeItem("signupUserId");
      } catch (error) {
        // Auto-login failed, continue to update page
      }
      router.push("/update");
    },
    onError: (err: any) => {
      setSuccessMsg("");
      setErrorMsg("Wrong OTP");
    },
  });

  const { mutate: resend, isPending: resendPending } = useMutation({
    mutationFn: async (payload: { email: string }) => {
      if (!baseApiUrl) throw new Error("API URL not configured");
      return await axios.post(`${baseApiUrl}/api/ix-user-service/users/resend-verification-code`, payload, {
        headers: { "Content-Type": "application/json" },
      });
    },
    onSuccess: () => {
      setErrorMsg("");
      setSuccessMsg("Code resent");
      setResendCountdown(30);
    },
    onError: (err: any) => {
      setSuccessMsg("");
      setErrorMsg(err?.response?.data?.message || "Failed to resend code");
    },
  });

  const handleChange = (index: number, value: string) => {
    if (!/^[0-9]?$/.test(value)) return;
    const next = [...codeDigits];
    next[index] = value;
    setCodeDigits(next);
    if (value && index < CODE_LENGTH - 1) inputsRef.current[index + 1]?.focus();
    const full = next.join("");
    if (full.length === CODE_LENGTH && email && password && !isPending) {
      setErrorMsg("");
      setSuccessMsg("");
      mutate({ email, password, code: full });
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !codeDigits[index] && index > 0) {
      inputsRef.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData("text").trim();
    if (/^\d{6}$/.test(text)) {
      const arr = text.split("");
      setCodeDigits(arr);
      arr.forEach((ch, i) => { if (inputsRef.current[i]) inputsRef.current[i]!.value = ch; });
      if (email && password && !isPending) {
        setErrorMsg("");
        setSuccessMsg("");
        mutate({ email, password, code: text });
      }
      e.preventDefault();
    }
  };

  return (
    <main className="flex flex-col items-center justify-center min-h-[calc(100vh-80px)] px-6 py-12">
      <div className="w-full max-w-xl">
        <button
          type="button"
          onClick={() => router.back()}
          className="flex items-center gap-2 text-white/80 hover:text-white mb-6"
          aria-label="Go back"
        >
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#131313]">
            <ArrowLeft className="w-4 h-4" />
          </span>
          <span>Security Code</span>
        </button>

        <h2 className="text-2xl font-semi-bold mb-3">Verification Code</h2>
        <p className="text-white/80 mb-8">
          We sent you a code to verify your Email address. Please check your email and enter the code below
        </p>

        {errorMsg && (
          <div className="mb-6 p-4 bg-red-900/20 border border-red-500 rounded-lg">
            <p className="text-red-400 text-sm">{errorMsg}</p>
          </div>
        )}

        {successMsg && (
          <div className="mb-6 p-4 bg-green-900/20 border border-green-500 rounded-lg">
            <p className="text-green-400 text-sm">{successMsg}</p>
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

        <div className="flex items-center justify-between text-sm text-white/80">
          <span>
            Don't get a code ?
            <button
              type="button"
              onClick={() => resend({ email })}
              disabled={!email || resendPending || resendCountdown > 0}
              className="ml-1 text-white font-semibold hover:opacity-80 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {resendPending ? "Resending..." : resendCountdown > 0 ? `Send again in ${resendCountdown}s` : "Resend"}
            </button>
          </span>
        </div>

        {/* Verify button removed; auto-submit triggers on last digit or paste */}
      </div>
    </main>
  );
};

export default withPublicRoute(VerifyPage);


