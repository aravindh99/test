"use client";

import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import axios from "axios";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { withPublicRoute } from "@/lib/withAuth";

const schema = z.object({ email: z.string().email("Please enter a valid email address") });
type FormData = z.infer<typeof schema>;

const ForgotPasswordPage = () => {
  const router = useRouter();
  const baseApiUrl = process.env.NEXT_PUBLIC_BASE_API;
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const { mutate, isPending, error } = useMutation({
    mutationFn: async (payload: FormData) => {
      if (!baseApiUrl) throw new Error("API URL not configured");
      return await axios.post(`${baseApiUrl}/api/ix-user-service/users/forgot-password`, payload, {
        headers: { "Content-Type": "application/json" },
      });
    },
    onSuccess: (_, vars) => {
      try { sessionStorage.setItem("fpEmail", vars.email); } catch {}
      router.push("/forgot-password/verify");
    },
  });

  return (
    <main className="flex flex-col items-center justify-center min-h-[calc(100vh-80px)] px-6 py-12">
      <div className="text-center mb-8">
        <h1 className="text-4xl font-bold mb-2 relative inline-block text-2xl font-bold after:absolute after:left-0 after:bottom-[-10px] after:h-[2px] after:w-full after:bg-gradient-to-r after:from-[rgba(42,42,42,0.1)] after:via-white after:to-[rgba(1,1,1,0.1)]">
          Intuition<span className="bg-gradient-to-r from-[#FF375F] via-[#FF375F] to-[#FF9F0A] bg-clip-text text-transparent">X</span>
        </h1>
        <p className="text-xl text-white">Become Brilliant.</p>
      </div>

      <div className="w-full max-w-md">
        <h2 className="text-2xl font-semi-bold mb-8 text-center">Forgot Password</h2>

        {error && (
          <div className="mb-6 p-4 bg-red-900/20 border border-red-500 rounded-lg">
            <p className="text-red-400 text-sm">Request failed</p>
          </div>
        )}

        <form onSubmit={handleSubmit((data) => mutate(data))} className="space-y-5" noValidate>
          <div>
            <label className="block text-white text-sm font-medium mb-2">Enter Email ID</label>
            <input
              {...register("email")}
              type="email"
              placeholder="Eg: Micheal@gmail.com"
              className="w-full px-4 py-3 bg-[#131313] border border-gray-700 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:bg-[#111111] focus:border-[#D5D5D575] transition-colors"
            />
            {errors.email && <p className="mt-1 text-red-400 text-sm">{errors.email.message}</p>}
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="w-full bg-[#131313] hover:bg-[#FFFFFF2A] text-white font-medium py-3 rounded-lg transition-colors flex items-center justify-center"
          >
            {isPending ? (<><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Sending...</>) : "Send Code"}
          </button>
        </form>
      </div>
    </main>
  );
};

export default withPublicRoute(ForgotPasswordPage);


