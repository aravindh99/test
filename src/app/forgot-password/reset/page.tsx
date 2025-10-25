"use client";

import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import axios from "axios";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useState } from "react";
import { withPublicRoute } from "@/lib/withAuth";

const schema = z
  .object({
    newPassword: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

type FormData = z.infer<typeof schema>;

const ResetPasswordPage = () => {
  const router = useRouter();
  const baseApiUrl = process.env.NEXT_PUBLIC_BASE_API;
  const [show1, setShow1] = useState(false);
  const [show2, setShow2] = useState(false);

  const email = (() => {
    try { return sessionStorage.getItem("fpEmail") || ""; } catch { return ""; }
  })();

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({ resolver: zodResolver(schema) });

  const { mutate, isPending, error } = useMutation({
    mutationFn: async (payload: { email: string; newPassword: string }) => {
      if (!baseApiUrl) throw new Error("API URL not configured");
      return await axios.post(`${baseApiUrl}/api/ix-user-service/users/update-password`, payload, {
        headers: { "Content-Type": "application/json" },
      });
    },
    onSuccess: () => {
      try { sessionStorage.removeItem("fpEmail"); } catch {}
      router.push("/");
    },
  });

  return (
    <main className="flex flex-col items-center justify-center min-h-[calc(100vh-80px)] px-6 py-12">
      <div className="w-full max-w-md">
        <h2 className="text-2xl font-semi-bold mb-8 text-center">Reset Password</h2>

        {error && (
          <div className="mb-6 p-4 bg-red-900/20 border border-red-500 rounded-lg">
            <p className="text-red-400 text-sm">Update failed</p>
          </div>
        )}

        <form
          onSubmit={handleSubmit((data) => mutate({ email, newPassword: data.newPassword }))}
          className="space-y-5"
          noValidate
        >
          <div>
            <label className="block text-white text-sm font-medium mb-2">New Password</label>
            <div className="relative">
              <input
                {...register("newPassword")}
                type={show1 ? "text" : "password"}
                placeholder="********"
                className="w-full px-4 py-3 bg-[#131313] border border-gray-700 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:border-[#D5D5D575] transition-colors"
              />
              <button type="button" onClick={() => setShow1(!show1)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white">
                {show1 ? <Eye className="w-5 h-5" /> : <EyeOff className="w-5 h-5" />}
              </button>
            </div>
            {errors.newPassword && <p className="mt-1 text-red-400 text-sm">{errors.newPassword.message}</p>}
          </div>

          <div>
            <label className="block text-white text-sm font-medium mb-2">Confirm Password</label>
            <div className="relative">
              <input
                {...register("confirmPassword")}
                type={show2 ? "text" : "password"}
                placeholder="********"
                className="w-full px-4 py-3 bg-[#131313] border border-gray-700 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:border-[#D5D5D575] transition-colors"
              />
              <button type="button" onClick={() => setShow2(!show2)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white">
                {show2 ? <Eye className="w-5 h-5" /> : <EyeOff className="w-5 h-5" />}
              </button>
            </div>
            {errors.confirmPassword && <p className="mt-1 text-red-400 text-sm">{errors.confirmPassword.message}</p>}
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="w-full bg-[#131313] hover:bg-[#FFFFFF2A] text-white font-medium py-3 rounded-lg transition-colors flex items-center justify-center"
          >
            {isPending ? (<><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Updating...</>) : "Update Password"}
          </button>
        </form>
      </div>
    </main>
  );
};

export default withPublicRoute(ResetPasswordPage);


