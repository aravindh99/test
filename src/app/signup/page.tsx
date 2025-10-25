"use client";

import { useState, useCallback } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import axios from "axios";
import { useRouter } from "next/navigation";
import { withPublicRoute } from "@/lib/withAuth";

const signupSchema = z
  .object({
    email: z.string().email("Please enter a valid email address"),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type SignupFormData = z.infer<typeof signupSchema>;

interface SignupResponse {
  statusCode: number;
  message: string;
  data: {
    message: string;
    userId: string;
  };
}

const SignupPage = () => {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignupFormData>({
    resolver: zodResolver(signupSchema),
  });

  const baseApiUrl = process.env.NEXT_PUBLIC_BASE_API;

  const { mutate, isPending, error } = useMutation<{ data: SignupResponse }, any, { email: string; password: string }>(
    {
      mutationFn: async (payload) => {
        if (!baseApiUrl) throw new Error("API URL not configured");
        return await axios.post(`${baseApiUrl}/api/ix-user-service/users/signup`, payload, {
          headers: { "Content-Type": "application/json" },
        });
      },
      onSuccess: (response) => {
        // After signup, go to verify page with email/password and userId stored temporarily
        // Store only for verification flow; remove after verification
        try {
          sessionStorage.setItem("signupEmail", (document.querySelector('input[name="email"]') as HTMLInputElement)?.value || "");
          sessionStorage.setItem("signupPassword", (document.querySelector('input[name="password"]') as HTMLInputElement)?.value || "");
          // Store userId from signup response
          if (response.data?.data?.userId) {
            sessionStorage.setItem("signupUserId", response.data.data.userId);
          }
        } catch {}
        router.push("/verify");
      },
    }
  );

  const handleSignup = useCallback(
    (data: SignupFormData) => {
      mutate({ email: data.email, password: data.password });
    },
    [mutate]
  );

  return (
    <main className="flex flex-col items-center justify-center min-h-[calc(100vh-80px)] px-6 py-12">
      {/* Logo + tagline */}
      <div className="text-center mb-8">
        <h1 className="text-4xl font-bold mb-2 relative inline-block text-2xl font-bold after:absolute after:left-0 after:bottom-[-10px] after:h-[2px] after:w-full after:bg-gradient-to-r after:from-[rgba(42,42,42,0.1)] after:via-white after:to-[rgba(1,1,1,0.1)]">
          Intuition<span className="bg-gradient-to-r from-[#FF375F] via-[#FF375F] to-[#FF9F0A] bg-clip-text text-transparent">X</span>
        </h1>
        <p className="text-xl text-white">Become Brilliant.</p>
      </div>

      <div className="w-full max-w-md">
        <h2 className="text-2xl font-semi-bold mb-8">Create Your Account</h2>

        {error && (
          <div className="mb-6 p-4 bg-red-900/20 border border-red-500 rounded-lg">
            <p className="text-red-400 text-sm">{(error as any)?.response?.data?.message || (error as Error).message}</p>
          </div>
        )}

        <form onSubmit={handleSubmit(handleSignup)} className="space-y-5" noValidate>
          <div>
            <label className="block text-white text-sm font-medium mb-2">Enter Email ID</label>
            <input
              {...register("email")}
              type="email"
              placeholder="Eg: Micheal@gmail.com"
              aria-label="Email"
              className="w-full px-4 py-3 bg-[#131313] border border-[#FFFFFF0D] rounded-lg text-white placeholder-gray-400 focus:outline-none focus:bg-[#111111] focus:border-[#D5D5D575] transition-colors [&:-webkit-autofill]:shadow-[inset_0_0_0_1000px_#131313]"
            />
            {errors.email && <p className="mt-1 text-red-400 text-sm">{errors.email.message}</p>}
          </div>

          <div>
            <label className="block text-white text-sm font-medium mb-2">Create Password</label>
            <div className="relative">
              <input
                {...register("password")}
                type={showPassword ? "text" : "password"}
                placeholder="********"
                aria-label="Password"
                className="w-full px-4 py-3 bg-[#131313] border border-[#FFFFFF0D] rounded-lg text-white placeholder-gray-400 focus:outline-none focus:border-[#D5D5D575] transition-colors"
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
              >
                {showPassword ? <Eye className="w-5 h-5" /> : <EyeOff className="w-5 h-5" />}
              </button>
            </div>
            {errors.password && <p className="mt-1 text-red-400 text-sm">{errors.password.message}</p>}
          </div>

          <div>
            <label className="block text-white text-sm font-medium mb-2">Confirm Password</label>
            <div className="relative">
              <input
                {...register("confirmPassword")}
                type={showConfirmPassword ? "text" : "password"}
                placeholder="********"
                aria-label="Confirm password"
                className="w-full px-4 py-3 bg-[#131313] border border-[#FFFFFF0D] rounded-lg text-white placeholder-gray-400 focus:outline-none focus:border-[#D5D5D575] transition-colors"
              />
              <button
                type="button"
                aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                onClick={() => setShowConfirmPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
              >
                {showConfirmPassword ? <Eye className="w-5 h-5" /> : <EyeOff className="w-5 h-5" />}
              </button>
            </div>
            {errors.confirmPassword && (
              <p className="mt-1 text-red-400 text-sm">{errors.confirmPassword.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="w-full bg-[#131313] hover:bg-[#FFFFFF2A] cursor-pointer  text-white font-medium py-3 rounded-lg transition-colors flex items-center justify-center border border-[#FFFFFF0F]"
          >
            {isPending ? (
              <>
                <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                Signing up...
              </>
            ) : (
              "Sign up"
            )}
          </button>
        </form>
      </div>
    </main>
  );
};

export default withPublicRoute(SignupPage);


