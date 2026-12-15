
"use client";

import { useEffect, useState, type FormEvent } from "react";
import { createClient } from "@supabase/supabase-js";

const OWNER_ID = "d6d7f71f-92e7-4caa-a3cb-b09c9590b70a";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type StaffRole = "owner" | "full_admin" | "manager" | "moderator";

export default function AdminLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [role, setRole] = useState<StaffRole | null>(null);
  const [message, setMessage] = useState("");

  async function checkAccess(userId: string) {
    if (userId === OWNER_ID) {
      setRole("owner");
      setIsAdmin(true);
      return true;
    }

    const { data, error } = await supabase
      .from("staff_roles")
      .select("role")
      .eq("user_id", userId)
      .maybeSingle();

    const allowedRoles: StaffRole[] = [
      "owner",
      "full_admin",
      "manager",
      "moderator",
    ];

    if (error || !data || !allowedRoles.includes(data.role as StaffRole)) {
      setRole(null);
      setIsAdmin(false);
      return false;
    }

    setRole(data.role as StaffRole);
    setIsAdmin(true);
    return true;
  }

  useEffect(() => {
    let active = true;

    async function checkLogin() {
      const { data } = await supabase.auth.getUser();

      if (!active) return;

      if (data.user) {
        await checkAccess(data.user.id);
      }

      if (active) setLoading(false);
    }

    checkLogin();

    return () => {
      active = false;
    };
  }, []);

  async function handleLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setMessage("");

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error || !data.user) {
      setMessage("Login failed. Check your email and password.");
      setSubmitting(false);
      return;
    }

    const authorized = await checkAccess(data.user.id);

    if (!authorized) {
      await supabase.auth.signOut();
      setMessage("Access denied. You are not an authorized staff member.");
      setSubmitting(false);
      return;
    }

    setSubmitting(false);
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    setIsAdmin(false);
    setRole(null);
    setEmail("");
    setPassword("");
    setMessage("");
  }

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#fffaf5]">
        <p className="text-[#7b263c]">Loading Admin Panel...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#fffaf5] flex items-center justify-center p-5">
      <div className="w-full max-w-md rounded-2xl bg-white p-7 shadow-xl border border-[#eadbd5]">
        <div className="text-center mb-7">
          <h1 className="text-3xl font-bold text-[#7b263c]">
            Cat&apos;s World
          </h1>
          <p className="text-gray-500 mt-2">Admin Control Panel</p>
        </div>

        {isAdmin ? (
          <div className="text-center space-y-5">
            <h2 className="text-2xl font-bold text-[#7b263c]">
              Welcome, {role === "owner" ? "Owner" : "Staff"}!
            </h2>

            <p className="text-gray-600">
              You are successfully logged in.
            </p>

            <div className="rounded-xl bg-[#fff4ef] p-5 text-left">
              <p className="font-semibold text-[#7b263c]">
                Admin Dashboard
              </p>
              <p className="text-sm text-gray-600 mt-2">
                Your assigned role: {role}
              </p>
            </div>

            <button
              onClick={handleLogout}
              className="w-full rounded-xl bg-[#7b263c] py-3 text-white font-semibold"
            >
              Logout
            </button>
          </div>
        ) : (
          <form onSubmit={handleLogin} className="space-y-5">
            <h2 className="text-xl font-bold text-center text-gray-800">
              Admin Login
            </h2>

            <div>
              <label className="block text-sm font-medium mb-2 text-gray-700">
                Gmail
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your staff Gmail"
                className="w-full rounded-xl border border-gray-300 p-3 outline-none focus:border-[#7b263c] text-black"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2 text-gray-700">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-xl border border-gray-300 p-3 outline-none focus:border-[#7b263c] text-black"
              />
            </div>

            {message && (
              <p className="text-sm text-red-600 text-center">
                {message}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#7b263c] py-3 text-white font-semibold disabled:opacity-50"
            >
              {submitting ? "Logging in..." : "Login to Admin"}
            </button>
          </form>
        )}

        <p className="text-center text-xs text-gray-400 mt-7">
          © 2026 Cat&apos;s World. Admin Access Only.
        </p>
      </div>
    </main>
  );
}
