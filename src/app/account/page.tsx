"use client";

import Link from "next/link";
import React, { useState, useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import { clearAllAuthData } from "@/lib/auth";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getBaseApiUrl, getCurrentUser } from "@/lib/utils";

interface UserData {
    _id: string;
    email: string;
    name: string;
    phoneNumber: string;
    dateOfBirth: string;
    gender: string;
    companion: string;
    userId: string;
    userType?: string;
}

function AccountPage() {
    const [copied, setCopied] = useState(false);
    const [showEditForm, setShowEditForm] = useState(false);
    const [userData, setUserData] = useState<UserData | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [selectedAvatar, setSelectedAvatar] = useState("s (1).svg");
    const [showAvatarSelector, setShowAvatarSelector] = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [showSupport, setShowSupport] = useState(false);
    const [showStudyTips, setShowStudyTips] = useState(false);
    const [showReferralModal, setShowReferralModal] = useState(false);
    const [showReferralShare, setShowReferralShare] = useState(false);
    
    // Form state
    const [formData, setFormData] = useState({
        name: "",
        phoneNumber: "",
        age: "",
        gender: "male"
    });

    const { userId, isGuest } = useMemo(() => {
        const u = getCurrentUser();
        return { userId: u?.userId || "", isGuest: u?.userType === 'guest' };
    }, []);
    const [referralCode, setReferralCode] = useState<string>("");
    const inviteValue = referralCode || "";
    const router = useRouter();
    const queryClient = useQueryClient();

    // Profile icons array
    const profileIcons = [
        "s (1).svg", "s (2).svg", "s (3).svg", "s (4).svg", "s (5).svg",
        "s (6).svg", "s (7).svg", "s (8).svg", "s (9).svg", "s (10).svg", "s (11).svg"
    ];

    const gradientBorder = {
        background:
            "linear-gradient(#0b0b0b,#0b0b0b) padding-box, linear-gradient(90deg, rgba(10, 132, 255, 0.8) 0%, rgba(94, 92, 230, 0.8) 25%, rgba(191, 90, 242, 0.8) 50%, rgba(255, 55, 95, 0.8) 75%, rgba(255, 159, 10, 0.8) 94.71%) border-box",
        border: "1px solid transparent",
    } as const;

    // User query
    const { data: userQuery, isLoading: isUserLoading } = useQuery({
        queryKey: ["user", userId],
        enabled: Boolean(userId),
        queryFn: async () => {
            const baseApiUrl = getBaseApiUrl();
            const response = await fetch(`${baseApiUrl}/api/ix-user-service/users/${encodeURIComponent(userId)}`);
            const result = await response.json();
            return result?.data as UserData;
        },
        staleTime: 5 * 60 * 1000,
        select: (u) => u,
    });

    // Referral query (chained)
    const { data: referralQuery } = useQuery({
        queryKey: ["referral", userId],
        enabled: Boolean(userId && !isGuest),
        queryFn: async () => {
            const baseApiUrl = getBaseApiUrl();
            // Try fetch code
            const res = await fetch(`${baseApiUrl}/api/ix-user-service/referrals/my-code/${encodeURIComponent(userId)}`);
            const data = await res.json();
            const code = data?.data?.referralCode as string | undefined;
            if (code) return code;
            // Generate if not present
            await fetch(`${baseApiUrl}/api/ix-user-service/referrals/generate-code`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId })
            });
            const res2 = await fetch(`${baseApiUrl}/api/ix-user-service/referrals/my-code/${encodeURIComponent(userId)}`);
            const data2 = await res2.json();
            return (data2?.data?.referralCode as string) || "";
        },
        staleTime: 24 * 60 * 60 * 1000,
    });

    // Study Tips query
    const { data: studyTipsData, isLoading: isLoadingTips } = useQuery({
        queryKey: ["study-tips"],
        queryFn: async () => {
            const baseApiUrl = getBaseApiUrl();
            const response = await fetch(`${baseApiUrl}/api/ix-user-service/record/studytip`);
            const result = await response.json();
            return result?.data?.items || [];
        },
        enabled: showStudyTips, // Only fetch when modal opens
        staleTime: 30 * 60 * 1000, // Cache for 30 minutes
    });

    // Initialize component state from queries
    useEffect(() => {
        if (userQuery) {
            setUserData(userQuery);
            const birthDate = userQuery.dateOfBirth ? new Date(userQuery.dateOfBirth) : null;
            const today = new Date();
            const age = birthDate ? Math.floor((today.getTime() - birthDate.getTime()) / (365.25 * 24 * 60 * 60 * 1000)) : "";
            setFormData({
                name: userQuery.name || "",
                phoneNumber: userQuery.phoneNumber || "",
                age: age ? String(age) : "",
                gender: userQuery.gender || "male"
            });
        }
        if (typeof referralQuery === 'string') {
            setReferralCode(referralQuery);
        }
        setLoading(false);
    }, [userQuery, referralQuery]);

    const handleCopy = () => {
        navigator.clipboard.writeText(inviteValue);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
    };

    const handleEmailShare = () => {
        const subject = "Join IntuitionX with my referral code!";
        const body = `Hey! Join IntuitionX and we both get £10!\n\nUse my referral code: ${inviteValue}\n\nSign up at: https://app.intuitionx.ai/signup/referral?code=${inviteValue}`;
        window.open(`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
    };

    const handleWhatsAppShare = () => {
        const text = `Join IntuitionX and we both get £10! Use my referral code: ${inviteValue}\n\nSign up: https://app.intuitionx.ai/signup/referral?code=${inviteValue}`;
        window.open(`https://wa.me/?text=${encodeURIComponent(text)}`);
    };

    const handleInstagramShare = () => {
        // Copy to clipboard for Instagram (no direct share API)
        navigator.clipboard.writeText(`Join IntuitionX with code: ${inviteValue}`);
        alert('Referral code copied! Share it in your Instagram story or DM.');
    };

    const handleSignOut = () => {
        clearAllAuthData();
        router.replace("/");
    };

    const handleDeleteAccount = async () => {
        setDeleting(true);
        try {
            if (!userId) { setDeleting(false); return; }
            const baseApiUrl = getBaseApiUrl();
            const response = await fetch(`${baseApiUrl}/api/ix-user-service/users/${encodeURIComponent(userId)}`, {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json',
                }
            });

            const result = await response.json();
            console.log('Delete API Response:', result);
            
            if (response.ok) {
                // Clear all auth data and redirect to home
                clearAllAuthData();
                router.replace("/");
            } else {
                console.error('Error deleting user:', result);
            }
        } catch (error) {
            console.error('Error deleting user:', error);
        } finally {
            setDeleting(false);
            setShowDeleteConfirm(false);
        }
    };


    const handleEditClick = () => {
        setShowEditForm(true);
    };

    const handleDiscard = () => {
        setShowEditForm(false);
        // Reset form data to original user data
        if (userData) {
            const birthDate = new Date(userData.dateOfBirth);
            const today = new Date();
            const age = Math.floor((today.getTime() - birthDate.getTime()) / (365.25 * 24 * 60 * 60 * 1000));
            
            setFormData({
                name: userData.name || "",
                phoneNumber: userData.phoneNumber || "",
                age: age.toString(),
                gender: userData.gender || "male"
            });
        }
    };

    const handleInputChange = (field: string, value: string) => {
        setFormData(prev => ({
            ...prev,
            [field]: value
        }));
    };

    const handleGenderSelect = (gender: string) => {
        setFormData(prev => ({
            ...prev,
            gender
        }));
    };

    const handleAvatarSelect = (avatar: string) => {
        setSelectedAvatar(avatar);
        setShowAvatarSelector(false);
    };

    const updateUserMutation = useMutation({
        mutationFn: async (updateData: Partial<UserData> & { dateOfBirth?: string }) => {
            const baseApiUrl = getBaseApiUrl();
            const response = await fetch(`${baseApiUrl}/api/ix-user-service/users/${encodeURIComponent(userId)}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updateData)
            });
            const result = await response.json();
            if (!response.ok) throw new Error('Failed to update');
            return result?.data?.user as UserData;
        },
        onSuccess: (updated) => {
            queryClient.setQueryData(["user", userId], (prev: unknown) => ({ ...(prev as object), ...updated }));
            setUserData(prev => prev ? { ...prev, ...updated } : updated);
            setShowEditForm(false);
        }
    });

    const handleSave = async () => {
        setSaving(true);
        try {
            const today = new Date();
            const birthYear = today.getFullYear() - parseInt(formData.age || '0');
            const dateOfBirth = new Date(birthYear, today.getMonth(), today.getDate()).toISOString();
            await updateUserMutation.mutateAsync({
                name: formData.name,
                phoneNumber: formData.phoneNumber,
                dateOfBirth,
                gender: formData.gender,
            });
        } catch (error) {
            console.error('Error updating user:', error);
        } finally {
            setSaving(false);
        }
    };

    if (loading || isUserLoading) {
        return (
            <main className="min-h-[calc(100vh-80px)] bg-black text-white px-8 pb-12">
                <div className="max-w-7xl mx-auto pt-10 flex items-center justify-center">
                    <div className="text-white/70">Loading...</div>
                </div>
            </main>
        );
    }

    return (
        <main className="min-h-[calc(100vh-80px)] bg-black text-white px-4 sm:px-6 md:px-8 pb-12">
            <div className="max-w-7xl mx-auto pt-10 grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-10">
                {/* Left: Account summary */}
                <section>
                    <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold mb-6">Account Settings</h1>
                    <p className="text-white/70 mb-10">View all your personal details and account features here</p>

                    <div className="space-y-6">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-full bg-[#FFFFFF14] flex items-center justify-center">
                                    <img src={`/${selectedAvatar}`} alt="User" className="w-5 h-5" />
                                </div>
                                <div className="text-white/90">{(userData?.userType === 'guest' || isGuest) ? 'Guest User' : (userData?.name || '-')}</div>
                            </div>
                            <button 
                                onClick={handleEditClick}
                                className="text-blue-400 hover:text-blue-300"
                            >
                                Edit
                            </button>
                        </div>

                        {!(userData?.userType === 'guest' || isGuest) && (
                          <>
                            <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-full bg-[#FFFFFF14] flex items-center justify-center">
                                    <img src="/mail.svg" alt="Email" className="w-5 h-5" />
                                </div>
                                <div className="text-white/80">{userData?.email || '-'}</div>
                            </div>

                            <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-full bg-[#FFFFFF14] flex items-center justify-center">
                                    <img src="/phone.svg" alt="Phone" className="w-5 h-5" />
                                </div>
                                <div className="text-white/80">{userData?.phoneNumber || '-'}</div>
                            </div>
                          </>
                        )}

                        <div className="pt-6">
                            <h3 className="text-white/90 mb-4">Study Buddies</h3>
                            <div className="space-y-3">
                                <button 
                                    onClick={() => router.push('/studybuddy')}
                                    className="flex items-center gap-3 text-white/80 hover:text-white transition-colors"
                                >
                                    <img src="/playonline.svg" alt="Play Online" className="w-5 h-5" />
                                    Play Online
                                </button>
                                <button 
                                    onClick={() => router.push('/studybuddy')}
                                    className="flex items-center gap-3 text-white/80 hover:text-white transition-colors"
                                >
                                    <img src="/playinperson.svg" alt="Play In-Person" className="w-5 h-5" />
                                    Play In-Person
                                </button>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Right: Cards and menus or Edit Profile Form */}
                <section>
                    {showEditForm ? (
                        /* Edit Profile Form */
                        <div className="rounded-3xl border border-[#FFFFFF14] bg-[#0c0c0c]/80 p-10">
                            <div className="mb-8">
                                <h2 className="text-3xl font-extrabold mb-2">Edit Profile</h2>
                                <p className="text-white/70">Edit your profile details below</p>
                            </div>

                            {/* Avatar Section */}
                            <div className="flex flex-col items-center mb-10">
                                <div className="relative">
                                    <div className="w-32 h-32 rounded-full border border-[#FFFFFF1A] flex items-center justify-center bg-[#1A1A1A] mb-4">
                                        <img src={`/${selectedAvatar}`} alt="Avatar" className="w-20 h-20" />
                                    </div>
                                    <button 
                                        onClick={() => setShowAvatarSelector(!showAvatarSelector)}
                                        className="absolute -bottom-2 -right-2 w-8 h-8 rounded-full bg-white flex items-center justify-center border-2 border-black"
                                    >
                                        <img src="/solar_keyboard-bold.svg" alt="Camera" className="w-4 h-4" />
                                    </button>
                                </div>
                                
                                {/* Avatar Selector */}
                                {showAvatarSelector && (
                                    <div className="absolute z-10 bg-[#1A1A1A] border border-[#FFFFFF1A] rounded-xl p-4 mt-2">
                                        <div className="grid grid-cols-6 gap-2">
                                            {profileIcons.map((icon, index) => (
                                                <button
                                                    key={index}
                                                    onClick={() => handleAvatarSelect(icon)}
                                                    className={`w-12 h-12 rounded-full border-2 flex items-center justify-center ${
                                                        selectedAvatar === icon 
                                                            ? 'border-orange-500' 
                                                            : 'border-[#FFFFFF1A] hover:border-[#FFFFFF40]'
                                                    }`}
                                                >
                                                    <img src={`/${icon}`} alt={`Avatar ${index + 1}`} className="w-8 h-8" />
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                                
                                <button 
                                    onClick={() => setShowAvatarSelector(!showAvatarSelector)}
                                    className="px-4 py-2 rounded-xl bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] border border-[#FFFFFF14]"
                                >
                                    Change avatar
                                </button>
                            </div>

                            {/* Personal Information */}
                            <div className="mb-8">
                                <h3 className="text-xl font-semibold mb-6">Personal Information</h3>
                                
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div>
                                        <label className="block text-sm text-white/70 mb-2">Name</label>
                                        <input 
                                            value={formData.name}
                                            onChange={(e) => handleInputChange('name', e.target.value)}
                                            className="w-full px-4 py-3 rounded-xl bg-[#1A1A1A] border border-[#FFFFFF1A] text-white placeholder-white/60" 
                                            placeholder="Enter your name" 
                                        />
                                    </div>
                                    
                                    {!(userData?.userType === 'guest' || isGuest) && (
                                    <div>
                                        <label className="block text-sm text-white/70 mb-2">Enter your Phone no:</label>
                                        <div className="flex gap-2">
                                            <select 
                                                value={formData.phoneNumber.match(/^\+\d{1,3}/)?.[0] || '+91'}
                                                onChange={(e) => {
                                                    const currentNumber = formData.phoneNumber.replace(/^\+\d{1,3}/, '');
                                                    handleInputChange('phoneNumber', e.target.value + currentNumber);
                                                }}
                                                className="px-3 py-3 rounded-xl bg-[#1A1A1A] border border-[#FFFFFF1A] text-white"
                                            >
                                                <option value="+91">+91</option>
                                                <option value="+1">+1</option>
                                                <option value="+44">+44</option>
                                            </select>
                                            <input 
                                                value={formData.phoneNumber.replace(/^\+\d{1,3}/, '')}
                                                onChange={(e) => {
                                                    const countryCode = formData.phoneNumber.match(/^\+\d{1,3}/)?.[0] || '+91';
                                                    handleInputChange('phoneNumber', countryCode + e.target.value);
                                                }}
                                                className="flex-1 px-4 py-3 rounded-xl bg-[#1A1A1A] border border-[#FFFFFF1A] text-white placeholder-white/60" 
                                                placeholder="123564785" 
                                            />
                                        </div>
                                    </div>
                                    )}
                                    
                                    <div>
                                        <label className="block text-sm text-white/70 mb-2">Age</label>
                                        <input 
                                            value={formData.age}
                                            onChange={(e) => handleInputChange('age', e.target.value)}
                                            type="number"
                                            className="w-full px-4 py-3 rounded-xl bg-[#1A1A1A] border border-[#FFFFFF1A] text-white placeholder-white/60" 
                                            placeholder="25" 
                                        />
                                    </div>
                                    
                                    <div>
                                        <label className="block text-sm text-white/70 mb-2">Gender</label>
                                        <div className="flex gap-3 flex-wrap">
                                            {[
                                                { label: 'Male', value: 'male' },
                                                { label: 'Female', value: 'female' },
                                                { label: 'Prefer not to say', value: 'prefer-not-to-say' },
                                                { label: 'Other', value: 'other' }
                                            ].map((gender) => (
                                                <button
                                                    key={gender.value}
                                                    onClick={() => handleGenderSelect(gender.value)}
                                                    className={`px-4 py-2 rounded-xl border ${
                                                        formData.gender === gender.value
                                                            ? 'bg-[#FFFFFF1A] border-[#FFFFFF40]'
                                                            : 'bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] border-[#FFFFFF14]'
                                                    }`}
                                                >
                                                    {gender.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Action Buttons */}
                            <div className="flex items-center gap-4">
                                <button 
                                    onClick={handleDiscard}
                                    className="px-6 py-2 rounded-xl bg-[#6b2424]/50 hover:bg-[#6b2424]/70 border border-[#FFFFFF14] text-red-400"
                                >
                                    Discard
                                </button>
                                <button 
                                    onClick={handleSave}
                                    disabled={saving}
                                    className="px-6 py-2 rounded-xl bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] border border-[#FFFFFF14] text-white disabled:opacity-50"
                                >
                                    {saving ? 'Saving...' : 'Save'}
                                </button>
                            </div>
                        </div>
                    ) : (
                        /* Original Cards and menus */
                        <>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10">
                                {/* Referral code */}
                                {!(userData?.userType === 'guest' || isGuest) && (
                                <button 
                                    onClick={() => setShowReferralModal(true)}
                                    className="w-full rounded-2xl p-4 border text-left hover:opacity-90 transition-opacity" 
                                    style={gradientBorder}
                                >
                                    <div className="text-sm mb-3 flex items-center gap-2" style={{background: 'linear-gradient(90deg, #0A84FF 0%, #5E5CE6 25%, #BF5AF2 50%, #FF375F 75%, #FF9F0A 94.71%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text'}}>
                                        <img src="/hand.svg" alt="Referral" className="w-4 h-4" />
                                        Your Referral Code
                                    </div>
                                    <div className="text-white text-lg font-semibold">
                                        {inviteValue || 'Generating...'}
                                    </div>
                                </button>
                                )}

                                {/* Change Companion */}
                                <div className="rounded-2xl p-4 border" style={gradientBorder}>
                                    <div className="text-sm mb-2 flex items-center gap-2" style={{background: 'linear-gradient(90deg, #0A84FF 0%, #5E5CE6 25%, #BF5AF2 50%, #FF375F 75%, #FF9F0A 94.71%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text'}}>
                                        <img src="/robo.svg" alt="Companion" className="w-4 h-4" />
                                        Change Companion
                                    </div>
                                    <p className="text-white/70 text-sm mb-3">Select your AI Companion to make your learning 10x more friendly and more intelligent</p>
                                    <Link href="/companion" className="inline-block px-4 py-2 rounded-xl bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] border border-[#FFFFFF14]">Choose</Link>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
                                {/* Learnings */}
                                <div>
                                    <h3 className="text-white/90 mb-4">Learnings</h3>
                                    <div className="space-y-4 text-white/80">
                                    <button 
                                        onClick={() => router.push('/home')}
                                        className="flex items-center gap-3 text-left hover:text-white transition-colors"
                                    >
                                        <img src="/newchat.svg" alt="New Chat" className="w-5 h-5" />
                                        New Chat
                                    </button>
                                    <button 
                                        onClick={() => router.push('/sessions')}
                                        className="flex items-center gap-3 text-left hover:text-white transition-colors"
                                    >
                                        <img src="/history.svg" alt="Conversation History" className="w-5 h-5" />
                                        Conversation History
                                    </button>
                                        <button 
                                            onClick={() => setShowStudyTips(true)}
                                            className="flex items-center gap-3 text-left hover:text-white transition-colors"
                                        >
                                            <img src="/tips.svg" alt="Study Tips" className="w-5 h-5" />
                                            Study Tips
                                        </button>
                                    <button 
                                        onClick={() => router.push('/progress')}
                                        className="flex items-center gap-3 text-left hover:text-white transition-colors"
                                    >
                                        <img src="/learn.svg" alt="Learning Progress" className="w-5 h-5" />
                                        Learning Progress
                                    </button>
                                    </div>
                                </div>

                                {/* Help Centre */}
                                <div>
                                    <h3 className="text-white/90 mb-4">Help Centre</h3>
                                    <div className="space-y-4 text-white/80">
                                    <a 
                                        href="https://intuitionx.ai/about/" 
                                        target="_blank" 
                                        rel="noopener noreferrer"
                                        className="flex items-center gap-3 hover:text-white transition-colors"
                                    >
                                        <img src="/about.svg" alt="About us" className="w-5 h-5" />
                                        About us
                                    </a>
                                    <button 
                                        onClick={() => setShowSupport(true)}
                                        className="flex items-center gap-3 text-left hover:text-white transition-colors"
                                    >
                                        <img src="/customersupport.svg" alt="Customer support" className="w-5 h-5" />
                                        Customer support
                                    </button>
                                    <a
                                        href="https://intuitionx.ai/terms/"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex items-center gap-3 hover:text-white transition-colors"
                                    >
                                        <img src="/faq.svg" alt="FAQ's" className="w-5 h-5" />
                                        FAQ's
                                    </a>
                                    <a
                                        href="https://intuitionx.ai/privacy/"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex items-center gap-3 hover:text-white transition-colors"
                                    >
                                        <img src="/privacy.svg" alt="Privacy Policies" className="w-5 h-5" />
                                        Privacy Policies
                                    </a>
                                        <button 
                                            onClick={() => router.push('/feedback')}
                                            className="flex items-center gap-3 text-left text-white/80 hover:text-white transition-colors cursor-pointer"
                                        >
                                            <img src="/feedback.svg" alt="Submit Feedback" className="w-5 h-5" />
                                            Submit Feedback
                                        </button>
                                        <button onClick={handleSignOut} className="flex items-center gap-3 text-left text-red-400 hover:text-red-300 transition-colors cursor-pointer">
                                            <img src="/signout.svg" alt="Sign out" className="w-5 h-5" />
                                            Sign out
                                        </button>
                                        <button 
                                            onClick={() => setShowDeleteConfirm(true)}
                                            className="flex items-center gap-3 text-red-500 hover:text-red-400 transition-colors cursor-pointer"
                                        >
                                            <img src="/deleteaccount.svg" alt="Delete Account" className="w-5 h-5" />
                                            Delete Account
                                        </button>
                                    </div>
                                </div>

                                {/* Impacts */}
                                <div>
                                    <h3 className="text-white/90 mb-4">Impacts</h3>
                                    <div className="space-y-4 text-white/80">
                                        <button 
                                            onClick={() => router.push('/impact')}
                                            className="flex items-center gap-3 text-left text-white/80 hover:text-white transition-colors cursor-pointer"
                                        >
                                            <img src="/impact.svg" alt="Impact Hub" className="w-5 h-5" />
                                            Impact Hub
                                        </button>
                                        <button 
                                            onClick={() => router.push('/ambassador')}
                                            className="flex items-center gap-3 text-left text-white/80 hover:text-white transition-colors cursor-pointer"
                                        >
                                            <img src="/ambass.svg" alt="Ambassador Hub" className="w-5 h-5" />
                                            Ambassador Hub
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </>
                    )}
                </section>
            </div>

            {/* Delete Confirmation Modal */}
            {showDeleteConfirm && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                    <div className="bg-[#1A1A1A] border border-[#FFFFFF1A] rounded-2xl p-8 max-w-md mx-4">
                        <h3 className="text-xl font-semibold text-white mb-4">Delete Account</h3>
                        <p className="text-white/70 mb-6">
                            Are you sure you want to delete your account? This action cannot be undone and all your data will be permanently removed.
                        </p>
                        <div className="flex gap-3">
                            <button
                                onClick={() => setShowDeleteConfirm(false)}
                                className="flex-1 px-4 py-2 rounded-xl bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] border border-[#FFFFFF14] text-white"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleDeleteAccount}
                                disabled={deleting}
                                className="flex-1 px-4 py-2 rounded-xl bg-red-600/50 hover:bg-red-600/70 border border-red-500 text-red-400 disabled:opacity-50"
                            >
                                {deleting ? 'Deleting...' : 'Delete Account'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Customer Support Modal */}
            {showSupport && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md">
                    <div
                        className="w-full max-w-md rounded-2xl p-6 text-white"
                        style={{
                            background: "linear-gradient(#0b0b0b,#0b0b0b) padding-box, linear-gradient(90deg, #0A84FF 0%, #5E5CE6 25%, #BF5AF2 50%, #FF375F 75%, #FF9F0A 95%) border-box",
                            border: "2px solid transparent",
                        }}
                    >
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-xl font-semibold">Customer Support</h3>
                            <button onClick={() => setShowSupport(false)} className="text-white/70 hover:text-white">✕</button>
                        </div>
                        <p className="text-white/70 mb-6">Choose how you'd like to reach us.</p>

                        <div className="grid grid-cols-2 gap-4">
                            <a
                                href="mailto:support@intuitionx.in"
                                className="flex flex-col items-center justify-center gap-2 rounded-xl px-4 py-6 bg-[#0b0b0b] hover:bg-white/5 transition-colors"
                            >
                                <img src="/mail.svg" alt="Email" className="w-6 h-6" />
                                <span className="text-sm">Email</span>
                            </a>
                            <a
                                href="tel:+447808533801"
                                className="flex flex-col items-center justify-center gap-2 rounded-xl px-4 py-6 bg-[#0b0b0b] hover:bg-white/5 transition-colors"
                            >
                                <img src="/phone.svg" alt="Phone" className="w-6 h-6" />
                                <span className="text-sm">Phone</span>
                            </a>
                        </div>

                        <div className="mt-6 text-right">
                            <button onClick={() => setShowSupport(false)} className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10">Close</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Study Tips Modal */}
            {showStudyTips && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md">
                    <div 
                        className="w-full max-w-2xl max-h-[80vh] rounded-2xl p-6 text-white overflow-hidden flex flex-col mx-4"
                        style={gradientBorder}
                    >
                        {/* Header */}
                        <div className="flex items-center justify-between mb-6">
                            <h3 className="text-2xl font-semibold">Study Tips</h3>
                            <button 
                                onClick={() => setShowStudyTips(false)} 
                                className="w-8 h-8 rounded-full hover:bg-[#FFFFFF1A] flex items-center justify-center text-white/70 hover:text-white transition-colors"
                            >
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                    <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                </svg>
                            </button>
                        </div>
                        
                        {/* Content - scrollable */}
                        <div className="flex-1 overflow-y-auto space-y-3 thin-dark-scrollbar">
                            {isLoadingTips ? (
                                <div className="flex items-center justify-center py-8">
                                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white"></div>
                                    <span className="ml-3 text-white/70">Loading tips...</span>
                                </div>
                            ) : studyTipsData && studyTipsData.length > 0 ? (
                                studyTipsData.map((tip: any, index: number) => (
                                    <div 
                                        key={tip.studytipId} 
                                        className="flex items-start gap-3 p-4 rounded-xl bg-[#1A1A1A] border border-[#FFFFFF1A] hover:bg-[#1A1A1A]/80 transition-colors"
                                    >
                                        <span className="flex-shrink-0 w-8 h-8 rounded-full bg-gradient-to-r from-blue-500 to-purple-500 flex items-center justify-center text-sm font-semibold">
                                            {index + 1}
                                        </span>
                                        <p className="text-white/90 leading-relaxed">{tip.studytip}</p>
                                    </div>
                                ))
                            ) : (
                                <div className="text-center py-8 text-white/70">
                                    No study tips available at the moment.
                                </div>
                            )}
                        </div>
                        
                        {/* Footer */}
                        <div className="mt-6 text-right">
                            <button 
                                onClick={() => setShowStudyTips(false)} 
                                className="px-6 py-2 rounded-xl bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] border border-[#FFFFFF14] text-white transition-colors"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Referral Modal */}
            {showReferralModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md">
                    <div
                        className="w-full max-w-md rounded-2xl p-6 text-white"
                        style={{
                            background: "linear-gradient(#0b0b0b,#0b0b0b) padding-box, linear-gradient(90deg, #0A84FF 0%, #5E5CE6 25%, #BF5AF2 50%, #FF375F 75%, #FF9F0A 95%) border-box",
                            border: "2px solid transparent",
                        }}
                    >
                        <h3 className="text-xl font-semibold mb-4">Refer a Friend</h3>
                        
                        {/* Message */}
                        <p className="text-white/80 text-sm mb-6">
                            Get £10 every person you get to sign up. Want to earn more? Contact gus@intuitionx.ai about our ambassador programme
                        </p>

                        {/* Buttons */}
                        <div className="flex gap-3 mb-6">
                            <button
                                onClick={() => {
                                    setShowReferralModal(false);
                                    setShowReferralShare(true);
                                }}
                                className="flex-1 px-4 py-3 rounded-xl bg-gradient-to-r from-[#0A84FF] via-[#5E5CE6] to-[#BF5AF2] hover:opacity-90 transition-opacity text-white font-medium"
                            >
                                Refer a Friend
                            </button>
                            <button
                                onClick={() => setShowReferralModal(false)}
                                className="flex-1 px-4 py-3 rounded-xl bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] transition-colors text-white font-medium"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Referral Share Modal */}
            {showReferralShare && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md">
                    <div
                        className="w-full max-w-md rounded-2xl p-6 text-white"
                        style={{
                            background: "linear-gradient(#0b0b0b,#0b0b0b) padding-box, linear-gradient(90deg, #0A84FF 0%, #5E5CE6 25%, #BF5AF2 50%, #FF375F 75%, #FF9F0A 95%) border-box",
                            border: "2px solid transparent",
                        }}
                    >
                        <h3 className="text-xl font-semibold mb-4">Share Your Referral Code</h3>
                        
                        {/* Share Options */}
                        <div className="grid grid-cols-4 gap-4 mb-6">
                            {/* Copy */}
                            <button 
                                onClick={handleCopy}
                                className="flex flex-col items-center gap-2 hover:opacity-80 transition-opacity"
                            >
                                <div className="w-12 h-12 rounded-full bg-[#FFFFFF0F] flex items-center justify-center">
                                    <img src="/copy.svg" alt="Copy" className="w-6 h-6" />
                                </div>
                                <span className="text-white/80 text-xs">{copied ? 'Copied' : 'Copy'}</span>
                            </button>

                            {/* Email */}
                            <button 
                                onClick={handleEmailShare}
                                className="flex flex-col items-center gap-2 hover:opacity-80 transition-opacity"
                            >
                                <div className="w-12 h-12 rounded-full bg-[#FFFFFF0F] flex items-center justify-center">
                                    <img src="/gmail.svg" alt="Email" className="w-6 h-6" />
                                </div>
                                <span className="text-white/80 text-xs">Email</span>
                            </button>

                            {/* WhatsApp */}
                            <button 
                                onClick={handleWhatsAppShare}
                                className="flex flex-col items-center gap-2 hover:opacity-80 transition-opacity"
                            >
                                <div className="w-12 h-12 rounded-full bg-[#FFFFFF0F] flex items-center justify-center">
                                    <img src="/whatsapp.svg" alt="WhatsApp" className="w-6 h-6" />
                                </div>
                                <span className="text-white/80 text-xs">WhatsApp</span>
                            </button>

                            {/* Instagram */}
                            <button 
                                onClick={handleInstagramShare}
                                className="flex flex-col items-center gap-2 hover:opacity-80 transition-opacity"
                            >
                                <div className="w-12 h-12 rounded-full bg-[#FFFFFF0F] flex items-center justify-center">
                                    <img src="/fb.svg" alt="Instagram" className="w-6 h-6" />
                                </div>
                                <span className="text-white/80 text-xs">Instagram</span>
                            </button>
                        </div>

                        {/* Close Button */}
                        <button
                            onClick={() => setShowReferralShare(false)}
                            className="w-full px-4 py-3 rounded-xl bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] transition-colors text-white font-medium"
                        >
                            Close
                        </button>
                    </div>
                </div>
            )}

        </main>
    );
}

export default AccountPage;