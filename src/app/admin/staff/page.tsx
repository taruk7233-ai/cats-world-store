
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

const buttonClass =
  "inline-flex items-center justify-center rounded-xl bg-[#6f1d35] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#541329] disabled:cursor-not-allowed disabled:opacity-50";

export default function StaffManagementPage() {
  const [checking, setChecking] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [currentRole, setCurrentRole] = useState("");
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [pendingRoles, setPendingRoles] = useState<Record<string, StaffRole>>({});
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

  async function invokeStaffAction(body: Record<string, unknown>) {
    const { data, error } = await supabase.functions.invoke(
      "invite-staff",
      { body }
    );

    if (error) {
      let details = error.message || "Staff operation failed.";

      try {
        if (error.context && typeof error.context.json === "function") {
          const response = await error.context.json();
          details = response.error || details;
        }
      } catch {
        // Keep original error.
      }

      throw new Error(details);
    }

    if (!data?.success) {
      throw new Error(data?.error || "Staff operation failed.");
    }

    return data;
  }

  const loadStaff = useCallback(async () => {
    setLoadingStaff(true);

    try {
      const data = await invokeStaffAction({ action: "list" });

      if (!Array.isArray(data.staff)) {
        throw new Error("Invalid staff list received.");
      }

      const safeStaff = (data.staff as StaffMember[]).filter(
        (member) =>
          member.user_id !== OWNER_ID &&
          ["full_admin", "manager", "moderator"].includes(member.role)
      );

      setStaff(safeStaff);
      setPendingRoles({});
    } catch (error) {
      showMessage(
        error instanceof Error ? error.message : "Could not load staff.",
        "error"
      );
    } finally {
      setLoadingStaff(false);
    }
  }, []);

  const checkAccess = useCallback(async () => {
    setChecking(true);

    try {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (error || !user) {
        setAuthorized(false);
        setCurrentRole("");
        return;
      }

      if (user.id === OWNER_ID) {
        setCurrentRole("owner");
        setAuthorized(true);
        return;
      }

      const { data, error: roleError } = await supabase
        .from("staff_roles")
        .select("role")
        .eq("user_id", user.id)
        .maybeSingle();

      if (roleError || data?.role !== "full_admin") {
        setAuthorized(false);
        setCurrentRole("");
        return;
      }

      setCurrentRole("full_admin");
      setAuthorized(true);
    } catch {
      setAuthorized(false);
      setCurrentRole("");
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void checkAccess();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      void checkAccess();
    });

    return () => subscription.unsubscribe();
  }, [checkAccess]);

  useEffect(() => {
    if (authorized) {
      void loadStaff();
    } else {
      setStaff([]);
      setPendingRoles({});
    }
  }, [authorized, loadStaff]);

  const handleInvite = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage("");

    const cleanEmail = email.trim().toLowerCase();

    if (!/^[^\s@]+@gmail\.com$/.test(cleanEmail)) {
      showMessage("Please enter a valid Gmail address.", "error");
      return;
    }

    setSending(true);

    try {
      await invokeStaffAction({
        action: "invite",
        email: cleanEmail,
        role,
      });

      showMessage(
        `Invitation sent successfully to ${cleanEmail}.`,
        "success"
      );

      setEmail("");
      setRole("manager");
      await loadStaff();
    } catch (error) {
      showMessage(
        error instanceof Error ? error.message : "Invitation failed.",
        "error"
      );
    } finally {
      setSending(false);
    }
  };

  // Dropdown changes stay pending until Save Changes is pressed.
  const handleRoleChange = (userId: string, newRole: StaffRole) => {
    if (userId === OWNER_ID || updatingId || removingId) return;

    const member = staff.find((item) => item.user_id === userId);
    if (!member) return;

    setPendingRoles((previous) => ({
      ...previous,
      [userId]: newRole,
    }));

    setMessage("");
  };

  const handleSaveRole = async (member: StaffMember) => {
    if (
      member.user_id === OWNER_ID ||
      updatingId ||
      removingId
    ) {
      return;
    }

    const newRole = pendingRoles[member.user_id];

    if (!newRole || newRole === member.role) return;

    const confirmed = window.confirm(
      `Change ${member.email || "this staff member"} from ${roleLabels[member.role]} to ${roleLabels[newRole]}?`
    );

    if (!confirmed) return;

    setUpdatingId(member.user_id);
    setMessage("");

    try {
      await invokeStaffAction({
        action: "update_role",
        user_id: member.user_id,
        role: newRole,
      });

      showMessage("Staff role updated successfully.", "success");
      await loadStaff();
    } catch (error) {
      showMessage(
        error instanceof Error ? error.message : "Could not update role.",
        "error"
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const handleCancelRole = (userId: string) => {
    setPendingRoles((previous) => {
      const updated = { ...previous };
      delete updated[userId];
      return updated;
    });
  };

  const handleRemove = async (member: StaffMember) => {
    if (
      member.user_id === OWNER_ID ||
      removingId ||
      updatingId
    ) {
      return;
    }

    const confirmed = window.confirm(
      `Remove ${member.email || "this staff member"} from Cat's World staff? Their Supabase login account will not be deleted.`
    );

    if (!confirmed) return;

    setRemovingId(member.user_id);
    setMessage("");

    try {
      await invokeStaffAction({
        action: "remove",
        user_id: member.user_id,
      });

      showMessage("Staff member removed successfully.", "success");
      await loadStaff();
    } catch (error) {
      showMessage(
        error instanceof Error ? error.message : "Could not remove staff.",
        "error"
      );
    } finally {
      setRemovingId(null);
    }
  };

  if (checking) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#faf5ef] p-6">
        <p className="font-semibold text-[#6f1d35]">
          Checking access...
        </p>
      </main>
    );
  }

  if (!authorized) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#faf5ef] p-6">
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
              <p className="mb-3 text-sm font-bold text-[#6f1d35]">
                Staff Permissions
              </p>

              <div className="grid gap-4 text-sm text-gray-600 sm:grid-cols-3">
                <div>
                  <strong className="text-[#6f1d35]">Full Admin</strong>
                  <p className="mt-1">
                    Manage staff and all major admin operations, except the protected Owner account.
                  </p>
                </div>
                <div>
                  <strong className="text-[#6f1d35]">Manager</strong>
                  <p className="mt-1">
                    Manage products, categories, orders and assigned store operations.
                  </p>
                </div>
                <div>
                  <strong className="text-[#6f1d35]">Moderator</strong>
                  <p className="mt-1">
                    View orders with limited permissions.
                  </p>
                </div>
              </div>

              <p className="mt-4 text-xs text-gray-500">
                Owner and Full Admin can manage staff and assign Full Admin roles. The Owner account is protected.
              </p>
            </div>

            <button
              type="submit"
              disabled={sending}
              className={`${buttonClass} w-full py-4 sm:w-auto`}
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
              disabled={loadingStaff || updatingId !== null || removingId !== null}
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
              <table className="w-full min-w-[760px] text-left">
                <thead className="bg-[#faf5ef] text-xs uppercase tracking-wider text-gray-500">
                  <tr>
                    <th className="px-5 py-4">Staff Member</th>
                    <th className="px-5 py-4">Current Role</th>
                    <th className="px-5 py-4">Change Role</th>
                    <th className="px-5 py-4">Joined</th>
                    <th className="px-5 py-4 text-right">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#f0e7df]">
                  {staff.map((member) => {
                    const selectedRole =
                      pendingRoles[member.user_id] ?? member.role;

                    const hasChanges = selectedRole !== member.role;

                    return (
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
                          <span className="rounded-full bg-[#f5e8e9] px-3 py-1 text-xs font-bold text-[#6f1d35]">
                            {roleLabels[member.role]}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex flex-col items-start gap-2">
                            <select
                              aria-label={`Change role for ${member.email || "staff member"}`}
                              value={selectedRole}
                              disabled={
                                updatingId !== null ||
                                removingId !== null ||
                                loadingStaff
                              }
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

                            {hasChanges && (
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleSaveRole(member)}
                                  disabled={
                                    updatingId !== null ||
                                    removingId !== null
                                  }
                                  className="rounded-lg bg-[#6f1d35] px-3 py-2 text-xs font-bold text-white hover:bg-[#541329] disabled:opacity-50"
                                >
                                  {updatingId === member.user_id
                                    ? "Saving..."
                                    : "Save Changes"}
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    handleCancelRole(member.user_id)
                                  }
                                  disabled={
                                    updatingId !== null ||
                                    removingId !== null
                                  }
                                  className="rounded-lg border border-gray-300 px-3 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-50"
                                >
                                  Cancel
                                </button>
                              </div>
                            )}
                          </div>
                        </td>

                        <td className="px-5 py-4 text-sm text-gray-500">
                          {member.created_at
                            ? new Date(member.created_at).toLocaleDateString()
                            : "—"}
                        </td>

                        <td className="px-5 py-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleRemove(member)}
                            disabled={
                              removingId !== null ||
                              updatingId !== null ||
                              loadingStaff
                            }
                            className="rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                          >
                            {removingId === member.user_id
                              ? "Removing..."
                              : "Remove"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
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
            The Owner account must never appear in this list or be changed or removed by staff. Both Owner and Full Admin can assign Full Admin roles. Staff operations are sent through the invite-staff Edge Function. Removing a staff member removes their staff role, not their Supabase login account.
          </p>
        </div>
      </div>
    </main>
  );
}
