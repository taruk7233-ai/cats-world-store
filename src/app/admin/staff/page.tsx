
"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { createClient } from "@supabase/supabase-js";

const OWNER_ID = "d6d7f71f-92e7-4caa-a3cb-b09c9590b70a";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type StaffRole = "full_admin" | "manager" | "moderator";

type StaffMember = {
  user_id: string;
  email: string | null;
  role: StaffRole;
  created_at: string;
};

const roleLabels: Record<StaffRole, string> = {
  full_admin: "Full Admin",
  manager: "Manager",
  moderator: "Moderator",
};

export default function StaffManagementPage() {
  const [checking, setChecking] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [currentRole, setCurrentRole] = useState("");
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loadingStaff, setLoadingStaff] = useState(false);

  const [email, setEmail] = useState("");
  const [role, setRole] = useState<StaffRole>("manager");
  const [sending, setSending] = useState(false);

  const [message, setMessage] = useState("");
  const [messageType, setMessageType] =
    useState<"success" | "error">("success");

  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const showMessage = (
    text: string,
    type: "success" | "error"
  ) => {
    setMessage(text);
    setMessageType(type);
  };

  // Load staff and retrieve their email addresses securely
  // through the invite-staff Edge Function.
  const loadStaff = useCallback(async () => {
    setLoadingStaff(true);

    try {
      const { data, error } = await supabase.functions.invoke(
        "invite-staff",
        {
          body: { action: "list" },
        }
      );

      if (error) {
        throw new Error(error.message || "Could not load staff.");
      }

      if (!data?.success || !Array.isArray(data.staff)) {
        throw new Error(data?.error || "Could not load staff list.");
      }

      const safeStaff = (data.staff as StaffMember[]).filter(
        (member) => member.user_id !== OWNER_ID
      );

      setStaff(safeStaff);
    } catch (error) {
      showMessage(
        error instanceof Error ? error.message : "Could not load staff.",
        "error"
      );
    } finally {
      setLoadingStaff(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const checkAccess = async () => {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (!active) return;

      if (error || !user) {
        setAuthorized(false);
        setChecking(false);
        return;
      }

      if (user.id === OWNER_ID) {
        setCurrentRole("owner");
        setAuthorized(true);
        setChecking(false);
        return;
      }

      const { data, error: roleError } = await supabase
        .from("staff_roles")
        .select("role")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!active) return;

      if (roleError || !data || data.role !== "full_admin") {
        setAuthorized(false);
        setChecking(false);
        return;
      }

      setCurrentRole("full_admin");
      setAuthorized(true);
      setChecking(false);
    };

    checkAccess();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      checkAccess();
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (authorized) {
      loadStaff();
    }
  }, [authorized, loadStaff]);

  const handleInvite = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    setMessage("");

    const cleanEmail = email.trim().toLowerCase();

    if (!/^[^\s@]+@gmail\.com$/.test(cleanEmail)) {
      showMessage("Please enter a valid Gmail address.", "error");
      return;
    }

    setSending(true);

    try {
      const { data, error } = await supabase.functions.invoke(
        "invite-staff",
        {
          body: {
            action: "invite",
            email: cleanEmail,
            role,
          },
        }
      );

      if (error) {
        let details = error.message;

        try {
          if (
            error.context &&
            typeof error.context.json === "function"
          ) {
            const body = await error.context.json();
            details = body.error || details;
          }
        } catch {
          // Keep original error.
        }

        throw new Error(details);
      }

      if (!data?.success) {
        throw new Error(data?.error || "Invitation could not be sent.");
      }

      showMessage(
        `Invitation sent successfully to ${cleanEmail}.`,
        "success"
      );

      setEmail("");
      setRole("manager");
      await loadStaff();
    } catch (error) {
      showMessage(
        error instanceof Error ? error.message : "Something went wrong.",
        "error"
      );
    } finally {
      setSending(false);
    }
  };

  const handleRoleChange = async (
    userId: string,
    newRole: StaffRole
  ) => {
    if (userId === OWNER_ID) return;

    setUpdatingId(userId);
    setMessage("");

    const { error } = await supabase
      .from("staff_roles")
      .update({ role: newRole })
      .eq("user_id", userId)
      .neq("user_id", OWNER_ID);

    if (error) {
      showMessage(error.message, "error");
    } else {
      showMessage("Staff role updated successfully.", "success");
      await loadStaff();
    }

    setUpdatingId(null);
  };

  const handleRemove = async (member: StaffMember) => {
    if (member.user_id === OWNER_ID) return;

    const confirmed = window.confirm(
      `Remove ${member.email || "this staff member"} from Cat's World staff?`
    );

    if (!confirmed) return;

    setRemovingId(member.user_id);
    setMessage("");

    const { error } = await supabase
      .from("staff_roles")
      .delete()
      .eq("user_id", member.user_id)
      .neq("user_id", OWNER_ID);

    if (error) {
      showMessage(error.message, "error");
    } else {
      showMessage("Staff member removed successfully.", "success");
      await loadStaff();
    }

    setRemovingId(null);
  };

  if (checking) {
    return (
      <main className="min-h-screen bg-[#faf5ef] flex items-center justify-center p-6">
        <p className="font-semibold text-[#6f1d35]">
          Checking access...
        </p>
      </main>
    );
  }

  if (!authorized) {
    return (
      <main className="min-h-screen bg-[#faf5ef] flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-lg">
          <div className="mb-4 text-4xl">🔒</div>
          <h1 className="text-2xl font-bold text-[#6f1d35]">
            Access Denied
          </h1>
          <p className="mt-3 text-sm text-gray-600">
            Only Owner and Full Admin can access Staff Management.
          </p>
          <a
            href="/admin"
            className="mt-6 inline-block rounded-xl bg-[#6f1d35] px-6 py-3 font-semibold text-white"
          >
            Go to Admin Login
          </a>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#faf5ef] p-4 sm:p-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#a77b54]">
              Cat's World Admin
            </p>
            <h1 className="mt-2 text-3xl font-bold text-[#6f1d35] sm:text-4xl">
              Staff Management
            </h1>
            <p className="mt-2 text-gray-600">
              Manage your team, invitations and staff permissions.
            </p>
          </div>

          <div className="rounded-xl border border-[#eaded2] bg-white px-4 py-3">
            <p className="text-xs text-gray-500">Your Role</p>
            <p className="font-bold text-[#6f1d35]">
              {currentRole === "owner" ? "👑 Owner" : "Full Admin"}
            </p>
          </div>
        </div>

        {message && (
          <div
            role="alert"
            className={`mb-6 rounded-xl border p-4 text-sm font-medium ${
              messageType === "success"
                ? "border-green-200 bg-green-50 text-green-800"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {message}
          </div>
        )}

        <section className="mb-8 rounded-2xl border border-[#eaded2] bg-white p-5 shadow-sm sm:p-8">
          <div className="mb-7 flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f5e8e9] text-2xl">
              👑
            </div>
            <div>
              <h2 className="text-xl font-bold text-[#6f1d35]">
                Invite New Staff
              </h2>
              <p className="text-sm text-gray-500">
                Add a new team member to Cat's World.
              </p>
            </div>
          </div>

          <form onSubmit={handleInvite} className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="staff-email"
                  className="mb-2 block text-sm font-semibold text-gray-700"
                >
                  Staff Gmail Address
                </label>
                <input
                  id="staff-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="example@gmail.com"
                  required
                  disabled={sending}
                  className="w-full rounded-xl border border-[#e5d7cb] bg-[#fffdfb] px-4 py-3 text-gray-800 outline-none focus:border-[#6f1d35] focus:ring-2 focus:ring-[#6f1d35]/10"
                />
              </div>

              <div>
                <label
                  htmlFor="staff-role"
                  className="mb-2 block text-sm font-semibold text-gray-700"
                >
                  Select Staff Role
                </label>
                <select
                  id="staff-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as StaffRole)}
                  disabled={sending}
                  className="w-full rounded-xl border border-[#e5d7cb] bg-[#fffdfb] px-4 py-3 text-gray-800 outline-none focus:border-[#6f1d35] focus:ring-2 focus:ring-[#6f1d35]/10"
                >
                  <option value="full_admin">Full Admin</option>
                  <option value="manager">Manager</option>
                  <option value="moderator">Moderator</option>
                </select>
              </div>
            </div>

            <div className="rounded-xl bg-[#faf5ef] p-4">
              <p className="mb-2 text-sm font-bold text-[#6f1d35]">
                Staff Permissions
              </p>
              <div className="grid gap-3 text-sm text-gray-600 sm:grid-cols-3">
                <div>
                  <strong className="text-[#6f1d35]">Full Admin</strong>
                  <p>Manage staff and all major admin operations.</p>
                </div>
                <div>
                  <strong className="text-[#6f1d35]">Manager</strong>
                  <p>Manage assigned store operations and orders.</p>
                </div>
                <div>
                  <strong className="text-[#6f1d35]">Moderator</strong>
                  <p>Handle limited moderation tasks.</p>
                </div>
              </div>
              <p className="mt-3 text-xs text-gray-500">
                Owner and Full Admin can invite staff and assign roles.
                Owner's account is protected.
              </p>
            </div>

            <button
              type="submit"
              disabled={sending}
              className="w-full rounded-xl bg-[#6f1d35] px-6 py-4 font-bold text-white shadow-md transition hover:bg-[#541329] disabled:opacity-60 sm:w-auto"
            >
              {sending ? "Sending Invitation..." : "Send Staff Invitation"}
            </button>
          </form>
        </section>

        <section className="overflow-hidden rounded-2xl border border-[#eaded2] bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eaded2] p-5 sm:p-6">
            <div>
              <h2 className="text-xl font-bold text-[#6f1d35]">
                Staff Members
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                {staff.length} staff member{staff.length === 1 ? "" : "s"} registered
              </p>
            </div>

            <button
              type="button"
              onClick={loadStaff}
              disabled={loadingStaff}
              className="rounded-xl border border-[#6f1d35] px-4 py-2 text-sm font-semibold text-[#6f1d35] hover:bg-[#faf5ef] disabled:opacity-50"
            >
              {loadingStaff ? "Refreshing..." : "Refresh List"}
            </button>
          </div>

          {loadingStaff ? (
            <div className="p-10 text-center text-sm text-gray-500">
              Loading staff members...
            </div>
          ) : staff.length === 0 ? (
            <div className="p-10 text-center">
              <div className="mb-3 text-4xl">👥</div>
              <h3 className="font-bold text-[#6f1d35]">
                No Staff Members Yet
              </h3>
              <p className="mt-2 text-sm text-gray-500">
                Send an invitation to add your first team member.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left">
                <thead className="bg-[#faf5ef] text-xs uppercase tracking-wider text-gray-500">
                  <tr>
                    <th className="px-5 py-4">Staff Member</th>
                    <th className="px-5 py-4">Role</th>
                    <th className="px-5 py-4">Joined</th>
                    <th className="px-5 py-4 text-right">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#f0e7df]">
                  {staff.map((member) => (
                    <tr key={member.user_id} className="hover:bg-[#fffdfb]">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-gray-800">
                          {member.email || "Email unavailable"}
                        </p>
                        <p className="mt-1 text-xs text-gray-400">
                          Staff Account
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex flex-col items-start gap-2">
                          <span className="rounded-full bg-[#f5e8e9] px-3 py-1 text-xs font-bold text-[#6f1d35]">
                            {roleLabels[member.role]}
                          </span>

                          <select
                            aria-label={`Change role for ${member.email || "staff member"}`}
                            value={member.role}
                            disabled={updatingId === member.user_id}
                            onChange={(e) =>
                              handleRoleChange(
                                member.user_id,
                                e.target.value as StaffRole
                              )
                            }
                            className="rounded-lg border border-[#e5d7cb] bg-white px-3 py-2 text-sm text-gray-700 outline-none focus:border-[#6f1d35] disabled:opacity-50"
                          >
                            <option value="full_admin">Full Admin</option>
                            <option value="manager">Manager</option>
                            <option value="moderator">Moderator</option>
                          </select>

                          {updatingId === member.user_id && (
                            <p className="text-xs text-gray-400">
                              Updating...
                            </p>
                          )}
                        </div>
                      </td>

                      <td className="px-5 py-4 text-sm text-gray-500">
                        {new Date(member.created_at).toLocaleDateString()}
                      </td>

                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleRemove(member)}
                          disabled={removingId === member.user_id}
                          className="rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                        >
                          {removingId === member.user_id
                            ? "Removing..."
                            : "Remove"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="mt-6 rounded-xl border border-[#eaded2] bg-white p-5">
          <h3 className="font-bold text-[#6f1d35]">
            Security & Account Protection
          </h3>
          <p className="mt-2 text-sm leading-6 text-gray-600">
            The Owner account is excluded from the staff list and
            protected by database permissions. Only authorized
            administrators can manage staff. Removing a staff member
            removes their staff role; it does not delete their Supabase
            login account.
          </p>
        </div>
      </div>
    </main>
  );
}
