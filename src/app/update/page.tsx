"use client";

import React, { useCallback, useEffect, useMemo, useState, memo } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import axios from "axios";
import { withPublicRoute } from "@/lib/withAuth";

type Step = "name" | "phone" | "gender" | "dob";

const nameSchema = z.object({ name: z.string().min(2, "Please enter your name") });
const phoneSchema = z.object({
  code: z.string().min(1, "Code required"),
  number: z.string().min(5, "Enter valid number"),
});
const genderSchema = z.object({ gender: z.enum(["male", "female", "other", "prefer-not-to-say"]).optional() });
const dobSchema = z.object({ dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD") });

const DobPicker = memo(function DobPicker({ initialDob, onChange }: { initialDob?: string; onChange: (dob: string) => void }) {
  const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const today = new Date();
  const startYear = 1900;
  const endYear = today.getFullYear();
  const years = Array.from({ length: endYear - startYear + 1 }, (_, i) => startYear + i);

  const [yy, mm, dd] = initialDob?.split("-") || ["2000","1","1"];
  const [day, setDay] = useState<number>(Number(dd));
  const [month, setMonth] = useState<number>(Number(mm));
  const [year, setYear] = useState<number>(Number(yy));

  const daysInMonth = (y: number, m: number) => new Date(y, m, 0).getDate();
  const days = Array.from({ length: daysInMonth(year || 2000, month || 1) }, (_, i) => i + 1);

  const itemH = 44;
  const boxH = itemH * 5;
  const commonCol = "relative w-24 h-[220px] overflow-y-auto no-scrollbar overscroll-contain bg-transparent";
  const getItemCls = (selected: boolean) => `flex items-center justify-center ${selected ? "text-[28px] font-semibold text-white drop-shadow-[0_0_0.75px_#FF3B30]" : "text-base text-white/60"}`;

  useEffect(() => {
    if (year && month && day) {
      const mmStr = String(month).padStart(2, "0");
      const ddStr = String(day).padStart(2, "0");
      onChange(`${year}-${mmStr}-${ddStr}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, month, day]);

  return (
    <div className="w-full">
      <div className="relative flex items-start justify-start gap-8">
        <div
          className="pointer-events-none absolute left-0 right-0"
          style={{ top: `calc(50% - ${itemH / 2}px)`, height: 1, borderWidth: "0.29px 0 0.29px 0", borderStyle: "solid", borderImageSlice: 1, borderImageSource: "linear-gradient(90deg, rgba(0, 0, 0, 0) 8.53%, rgba(52, 112, 243, 0.5) 25.45%, rgba(94, 92, 230, 0.5) 35.98%, rgba(191, 90, 242, 0.5) 50%, rgba(255, 55, 95, 0.5) 66.63%, rgba(255, 159, 10, 0.5) 74.29%, rgba(0, 0, 0, 0) 92.48%)" }}
        />
        <div
          className="pointer-events-none absolute left-0 right-0"
          style={{ top: `calc(50% + ${itemH / 2}px)`, height: 1, borderWidth: "0.29px 0 0.29px 0", borderStyle: "solid", borderImageSlice: 1, borderImageSource: "linear-gradient(90deg, rgba(0, 0, 0, 0) 8.53%, rgba(52, 112, 243, 0.5) 25.45%, rgba(94, 92, 230, 0.5) 35.98%, rgba(191, 90, 242, 0.5) 50%, rgba(255, 55, 95, 0.5) 66.63%, rgba(255, 159, 10, 0.5) 74.29%, rgba(0, 0, 0, 0) 92.48%)" }}
        />

        <div className="relative">
          <div className={commonCol} style={{ height: boxH }}
            onScroll={(e) => {
              e.stopPropagation();
              const el = e.currentTarget;
              const idx = Math.round(el.scrollTop / itemH);
              const val = days[Math.min(Math.max(idx, 0), days.length - 1)];
              if (val && val !== day) setDay(val);
            }}
          >
            <div style={{ height: itemH * 2 }} />
            {days.map((d) => (
              <div key={d} className={getItemCls(d === day)} style={{ height: itemH }}>{d}</div>
            ))}
            <div style={{ height: itemH * 2 }} />
          </div>
        </div>

        <div className="relative">
          <div className={commonCol} style={{ height: boxH }}
            onScroll={(e) => {
              e.stopPropagation();
              const el = e.currentTarget;
              const idx = Math.round(el.scrollTop / itemH);
              const val = idx + 1;
              if (val >= 1 && val <= 12 && val !== month) setMonth(val);
            }}
          >
            <div style={{ height: itemH * 2 }} />
            {months.map((m, i) => (
              <div key={m} className={getItemCls(i + 1 === month)} style={{ height: itemH }}>{m}</div>
            ))}
            <div style={{ height: itemH * 2 }} />
          </div>
        </div>

        <div className="relative">
          <div className={commonCol} style={{ height: boxH }}
            onScroll={(e) => {
              e.stopPropagation();
              const el = e.currentTarget;
              const idx = Math.round(el.scrollTop / itemH);
              const val = years[Math.min(Math.max(idx, 0), years.length - 1)];
              if (val && val !== year) setYear(val);
            }}
          >
            <div style={{ height: itemH * 2 }} />
            {years.map((y) => (
              <div key={y} className={getItemCls(y === year)} style={{ height: itemH }}>{y}</div>
            ))}
            <div style={{ height: itemH * 2 }} />
          </div>
        </div>
      </div>
    </div>
  );
});

const UpdateWizardPage = () => {
  const router = useRouter();
  const baseApiUrl = process.env.NEXT_PUBLIC_BASE_API;

  const [step, setStep] = useState<Step>("name");
  const [errorMsg, setErrorMsg] = useState("");

  const nameDefault = useMemo(() => {
    try { return sessionStorage.getItem("obName") || ""; } catch { return ""; }
  }, []);
  const nameForm = useForm<{ name: string}>({ resolver: zodResolver(nameSchema), defaultValues: { name: nameDefault } });

  const codeDefault = useMemo(() => { try { return sessionStorage.getItem("obPhoneCode") || "+1"; } catch { return "+1"; } }, []);
  const numberDefault = useMemo(() => { try { return sessionStorage.getItem("obPhoneNumber") || ""; } catch { return ""; } }, []);
  const phoneForm = useForm<{ code: string; number: string }>({ resolver: zodResolver(phoneSchema), defaultValues: { code: codeDefault, number: numberDefault } });

  const genderDefault = useMemo(() => { try { return sessionStorage.getItem("obGender") || ""; } catch { return ""; } }, []);
  const genderForm = useForm<{ gender?: "male"|"female"|"other"|"prefer-not-to-say" }>({ resolver: zodResolver(genderSchema), defaultValues: { gender: genderDefault as any } });

  const dobDefault = useMemo(() => { try { return sessionStorage.getItem("obDob") || ""; } catch { return ""; } }, []);
  const dobForm = useForm<{ dob: string }>({ resolver: zodResolver(dobSchema), defaultValues: { dob: dobDefault } });
  const handleDobChange = useCallback((val: string) => {
    dobForm.setValue("dob", val, { shouldValidate: true });
  }, [dobForm]);

  const { mutate, isPending } = useMutation({
    mutationFn: async (payload: { userId: string; name: string; phoneNumber: string; gender?: string; dateOfBirth: string }) => {
      if (!baseApiUrl) throw new Error("API URL not configured");
      const token = typeof window !== "undefined" ? localStorage.getItem("accessToken") : null;
      
      const { userId, ...updateData } = payload;
      return await axios.patch(`${baseApiUrl}/api/ix-user-service/users/${userId}`, updateData, {
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      });
    },
    onSuccess: () => {
      try {
        sessionStorage.removeItem("obName");
        sessionStorage.removeItem("obPhoneCode");
        sessionStorage.removeItem("obPhoneNumber");
        sessionStorage.removeItem("obGender");
        sessionStorage.removeItem("obDob");
      } catch {}
      router.push("/signup/referral");
    },
    onError: (err: any) => setErrorMsg(err?.response?.data?.message || "Update failed"),
  });

  const breadcrumb = (current: string) => (
    <div className="flex items-center gap-2 text-white/80 mb-6">
      <button type="button" onClick={() => router.back()} aria-label="Go back" className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#131313]">
        <ArrowLeft className="w-4 h-4" />
      </button>
      <span className="font-medium">Personal Details</span>
      <span className="text-white/40">›</span>
      <span className="text-white/60">{current}</span>
    </div>
  );

  const GradientActionButton: React.FC<{ children: React.ReactNode; type?: "button" | "submit"; onClick?: () => void; disabled?: boolean; className?: string; }>
  = ({ children, type = "button", onClick, disabled, className }) => {
    const [hovered, setHovered] = useState(false);
    const style = hovered
      ? { border: "1px solid transparent", backgroundImage: "linear-gradient(#131313,#131313), linear-gradient(90deg, #0A84FF 0%, #5E5CE6 25%, #BF5AF2 50%, #FF375F 75%, #FF9F0A 94.71%)", backgroundOrigin: "border-box" as const, backgroundClip: "padding-box, border-box" as const }
      : { border: "1px solid #FFFFFF1A", backgroundColor: "#131313" };
    return (
      <button type={type} onClick={onClick} disabled={disabled} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)} className={`rounded-lg text-white ${className || ""}`} style={style}>
        {children}
      </button>
    );
  };

  return (
    <main className="flex flex-col items-center justify-center min-h-[calc(100vh-80px)] px-6 py-12">
      <div className="w-full max-w-xl">
        {errorMsg && (<div className="mb-6 p-4 bg-red-900/20 border border-red-500 rounded-lg"><p className="text-red-400 text-sm">{errorMsg}</p></div>)}

        {step === "name" && (
          <div>
            {breadcrumb("Name")}
            <h2 className="text-2xl font-semi-bold mb-6">Enter Your Name</h2>
            <form onSubmit={nameForm.handleSubmit(({ name }) => { try { sessionStorage.setItem("obName", name); } catch {} setStep("phone"); })} className="space-y-5">
              <input {...nameForm.register("name")} type="text" placeholder="Your name" className="w-100 px-4 py-3 bg-[#131313] border border-[#FFFFFF1A] rounded-lg text-white placeholder-gray-400 focus:outline-none focus:border-[#D5D5D575] transition-colors" />
              {nameForm.formState.errors.name && <p className="text-red-400 text-sm">{nameForm.formState.errors.name.message}</p>}
              <GradientActionButton type="submit" className="w-100 text-white font-medium py-3 transition-colors">Continue</GradientActionButton>
            </form>
          </div>
        )}

        {step === "phone" && (
          <div>
            {breadcrumb("Ph No")}
            <h2 className="text-2xl font-semi-bold mb-6">Enter Your Phone Number</h2>
            <form onSubmit={phoneForm.handleSubmit(({ code, number }) => { try { sessionStorage.setItem("obPhoneCode", code); sessionStorage.setItem("obPhoneNumber", number); } catch {} setStep("gender"); })} className="space-y-5">
              <div className="flex gap-3 items-center">
                <div className="relative">
                  <label htmlFor="phone-country" className="sr-only">Country code</label>
                  <select
                    id="phone-country"
                    aria-label="Country code"
                    value={phoneForm.watch("code")}
                    onChange={(e) => phoneForm.setValue("code", e.target.value, { shouldValidate: true })}
                    className="w-28 px-3 py-3 bg-[#131313] border border-[#FFFFFF1A] rounded-lg text-white focus:outline-none focus:border-[#D5D5D575] transition-colors"
                  >
                    {[
                      { c: "+1", l: "United States (+1)" },
                      { c: "+44", l: "United Kingdom (+44)" },
                      { c: "+61", l: "Australia (+61)" },
                      { c: "+81", l: "Japan (+81)" },
                      { c: "+82", l: "South Korea (+82)" },
                      { c: "+86", l: "China (+86)" },
                      { c: "+91", l: "India (+91)" },
                      { c: "+971", l: "UAE (+971)" },
                      { c: "+234", l: "Nigeria (+234)" },
                      { c: "+27", l: "South Africa (+27)" },
                      { c: "+33", l: "France (+33)" },
                      { c: "+49", l: "Germany (+49)" },
                    ].map((o) => (
                      <option key={o.c} value={o.c}>{o.l}</option>
                    ))}
                  </select>
                </div>
                <input
                  {...phoneForm.register("number")}
                  type="tel"
                  placeholder="1234567890"
                  aria-label="Phone number"
                  className="w-81 px-4 py-3 bg-[#131313] border border-[#FFFFFF1A] rounded-lg text-white placeholder-gray-400 focus:outline-none focus:border-[#D5D5D575] transition-colors"
                />
              </div>
              {(phoneForm.formState.errors.code || phoneForm.formState.errors.number) && (<p className="text-red-400 text-sm">Enter a valid phone</p>)}
              <GradientActionButton type="submit" className="w-100 text-white font-medium py-3 transition-colors">Continue</GradientActionButton>
            </form>
          </div>
        )}

        {step === "gender" && (
          <div>
            {breadcrumb("Gender")}
            <h2 className="text-2xl font-semi-bold mb-6">Select Your Gender</h2>
            <p className="text-white/80 mb-6">Just to make sure we personalize things right.</p>
            <form onSubmit={genderForm.handleSubmit(({ gender }) => { try { sessionStorage.setItem("obGender", gender || ""); } catch {} setStep("dob"); })} className="space-y-5">
              <div className="flex flex-col gap-3">
                <div className="flex gap-3 flex-wrap">
                  {[{ label: "Male", value: "male" }, { label: "Female", value: "female" }, { label: "Other", value: "other" }].map((g) => {
                    const selected = genderForm.watch("gender") === (g.value as any);
                    return (
                      <button type="button" key={g.value} onClick={() => genderForm.setValue("gender", g.value as any, { shouldValidate: true })} className={`px-5 py-2 rounded-xl text-white ${selected ? "shadow-[0_0_0_1px_rgba(255,255,255,0.6)]" : ""}`} style={selected ? { border: "1.5px solid transparent", backgroundImage: "linear-gradient(#131313,#131313), linear-gradient(90deg, #8EC5FC 0%, #E0C3FC 50%, #484DA7 100%)", backgroundOrigin: "border-box", backgroundClip: "padding-box, border-box" } : { border: "1.5px solid #FFFFFF1A", backgroundColor: "#131313" }}>{g.label}</button>
                    );
                  })}
                </div>
                <div className="flex">
                  {(() => { const g = { label: "Prefer not to say", value: "prefer-not-to-say" } as const; const selected = genderForm.watch("gender") === (g.value as any); return (
                    <button type="button" onClick={() => genderForm.setValue("gender", g.value as any, { shouldValidate: true })} className={`px-5 py-2 rounded-xl text-white ${selected ? "shadow-[0_0_0_1px_rgba(255,255,255,0.6)]" : ""}`} style={selected ? { border: "1.5px solid transparent", backgroundImage: "linear-gradient(#131313,#131313), linear-gradient(90deg, #8EC5FC 0%, #E0C3FC 50%, #484DA7 100%)", backgroundOrigin: "border-box", backgroundClip: "padding-box, border-box" } : { border: "1.5px solid #FFFFFF1A", backgroundColor: "#131313" }}>{g.label}</button>
                  ); })()}
                </div>
              </div>
              <div className="flex gap-3 items-center mt-2">
                <GradientActionButton type="button" onClick={() => setStep("phone")} className="px-6 py-3">Back</GradientActionButton>
                <GradientActionButton type="submit" className="px-6 py-3">Continue</GradientActionButton>
              </div>
            </form>
          </div>
        )}

        {step === "dob" && (
          <div className="-mt-6 -ml-4">
            {breadcrumb("D.O.B")}
            <h2 className="text-2xl font-semi-bold mb-2">Select Your Date Of Birth</h2>
            <p className="text-white/80 mb-8">We use this to personalize your experience</p>
            <form onSubmit={dobForm.handleSubmit(({ dob }) => { try { sessionStorage.setItem("obDob", dob); } catch {} const name = nameForm.getValues("name"); const code = phoneForm.getValues("code"); const number = phoneForm.getValues("number"); const gender = genderForm.getValues("gender"); setErrorMsg(""); const userData = typeof window !== "undefined" ? localStorage.getItem("user") : null; const parsedUser = userData ? JSON.parse(userData) : null; const userId = parsedUser?.userId; if (!userId) { setErrorMsg("User not found. Please refresh the page or login again."); return; } mutate({ userId, name, phoneNumber: `${code}${number}`, gender: gender || undefined, dateOfBirth: dob }); })} className="space-y-5">
              <DobPicker initialDob={dobForm.getValues("dob")} onChange={handleDobChange} />
              {dobForm.formState.errors.dob && <p className="text-red-400 text-sm">{dobForm.formState.errors.dob.message}</p>}
              {errorMsg && <p className="text-red-400 text-sm">{errorMsg}</p>}
              <div className="flex gap-3 items-center">
                <GradientActionButton type="button" onClick={() => setStep("gender")} className="px-6 py-3">Back</GradientActionButton>
                <GradientActionButton type="submit" disabled={isPending} className="px-6 py-3 flex items-center">{isPending ? (<><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Saving...</>) : "Continue"}</GradientActionButton>
              </div>
            </form>
          </div>
        )}
      </div>
    </main>
  );
};

export default withPublicRoute(UpdateWizardPage);