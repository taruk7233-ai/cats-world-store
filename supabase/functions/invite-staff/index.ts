
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://cats-world-store.vercel.app",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const OWNER_ID = "d6d7f71f-92e7-4caa-a3cb-b09c9590b70a";

const INVITE_REDIRECT =
  "https://cats-world-store.vercel.app/admin/accept-invite";

type StaffRole = "full_admin" | "manager" | "moderator";

const VALID_ROLES: StaffRole[] = [
  "full_admin",
  "manager",
  "moderator",
];

function respond(
  body: Record<string, unknown>,
  status = 200
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

function getDefaultKey(raw: string | undefined): string | null {
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw);

    if (typeof parsed === "string") return parsed;

    if (
      parsed &&
      typeof parsed === "object" &&
      typeof parsed.default === "string"
    ) {
      return parsed.default;
    }

    return null;
  } catch {
    return raw;
  }
}

function isValidUserId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value
    )
  );
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return respond({ error: "Method not allowed." }, 405);
  }

  try {
    const authHeader = req.headers.get("Authorization");

    if (!authHeader?.startsWith("Bearer ")) {
      return respond({ error: "Unauthorized." }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");

    const anonKey =
      getDefaultKey(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")) ??
      Deno.env.get("SUPABASE_ANON_KEY");

    const serviceRoleKey =
      getDefaultKey(Deno.env.get("SUPABASE_SECRET_KEYS")) ??
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      return respond(
        { error: "Required Supabase keys are missing." },
        500
      );
    }

    const authClient = createClient(supabaseUrl, anonKey, {
      global: {
        headers: { Authorization: authHeader },
      },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const {
      data: { user: actor },
      error: authError,
    } = await authClient.auth.getUser();

    if (authError || !actor) {
      return respond({ error: "Unauthorized." }, 401);
    }

    const adminClient = createClient(
      supabaseUrl,
      serviceRoleKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );

    const isOwner = actor.id === OWNER_ID;

    let isFullAdmin = false;

    if (!isOwner) {
      const { data: actorRole, error: roleError } =
        await adminClient
          .from("staff_roles")
          .select("role")
          .eq("user_id", actor.id)
          .maybeSingle();

      if (roleError) throw roleError;

      isFullAdmin = actorRole?.role === "full_admin";
    }

    if (!isOwner && !isFullAdmin) {
      return respond(
        { error: "Only Owner or Full Admin can manage staff." },
        403
      );
    }

    let body: {
      action?: unknown;
      email?: unknown;
      role?: unknown;
      user_id?: unknown;
    };

    try {
      body = await req.json();
    } catch {
      return respond({ error: "Invalid request body." }, 400);
    }

    const action =
      typeof body.action === "string" ? body.action : "invite";

    // LIST STAFF
    if (action === "list") {
      const { data: staffRows, error: staffError } =
        await adminClient
          .from("staff_roles")
          .select("user_id, email, role, created_at")
          .neq("user_id", OWNER_ID)
          .order("created_at", { ascending: false });

      if (staffError) throw staffError;

      const usersById = new Map<
        string,
        { email: string | null }
      >();

      let page = 1;
      const perPage = 1000;

      while (true) {
        const { data, error } =
          await adminClient.auth.admin.listUsers({
            page,
            perPage,
          });

        if (error) throw error;

        for (const user of data.users) {
          if (user.id !== OWNER_ID) {
            usersById.set(user.id, {
              email: user.email ?? null,
            });
          }
        }

        if (data.users.length < perPage) break;
        page++;
      }

      const staff = [];

      for (const member of staffRows ?? []) {
        if (member.user_id === OWNER_ID) continue;

        const authEmail =
          usersById.get(member.user_id)?.email ?? null;

        const email = member.email || authEmail;

        if (email && email !== member.email) {
          const { error: updateError } = await adminClient
            .from("staff_roles")
            .update({ email })
            .eq("user_id", member.user_id)
            .neq("user_id", OWNER_ID);

          if (updateError) throw updateError;
        }

        staff.push({
          ...member,
          email,
        });
      }

      return respond({
        success: true,
        staff,
      });
    }

    // INVITE STAFF
    if (action === "invite") {
      const email =
        typeof body.email === "string"
          ? body.email.trim().toLowerCase()
          : "";

      const role = body.role;

      if (!email || !/^[^\s@]+@gmail\.com$/.test(email)) {
        return respond(
          { error: "Please enter a valid Gmail address." },
          400
        );
      }

      if (
        typeof role !== "string" ||
        !VALID_ROLES.includes(role as StaffRole)
      ) {
        return respond({ error: "Invalid staff role." }, 400);
      }

      // Only Owner can invite a Full Admin.
      if (role === "full_admin" && !isOwner) {
        return respond(
          { error: "Only the Owner can invite a Full Admin." },
          403
        );
      }

      let existingUser = null;
      let page = 1;
      const perPage = 1000;

      while (!existingUser) {
        const { data, error } =
          await adminClient.auth.admin.listUsers({
            page,
            perPage,
          });

        if (error) throw error;

        existingUser =
          data.users.find(
            (user) => user.email?.toLowerCase() === email
          ) ?? null;

        if (data.users.length < perPage) break;
        page++;
      }

      if (existingUser) {
        const { data: existingRole, error: existingRoleError } =
          await adminClient
            .from("staff_roles")
            .select("user_id, role")
            .eq("user_id", existingUser.id)
            .maybeSingle();

        if (existingRoleError) throw existingRoleError;

        if (existingRole) {
          return respond(
            {
              error: "This account already has a staff role.",
              role: existingRole.role,
            },
            409
          );
        }

        return respond(
          {
            error:
              "An existing account was found without a staff role. Please review it before inviting.",
          },
          409
        );
      }

      const { data: inviteData, error: inviteError } =
        await adminClient.auth.admin.inviteUserByEmail(email, {
          redirectTo: INVITE_REDIRECT,
        });

      if (inviteError || !inviteData.user) {
        return respond(
          { error: inviteError?.message || "Invitation failed." },
          400
        );
      }

      const staffUser = inviteData.user;

      if (staffUser.id === OWNER_ID) {
        return respond(
          { error: "Owner account is protected." },
          403
        );
      }

      const { error: insertError } = await adminClient
        .from("staff_roles")
        .insert({
          user_id: staffUser.id,
          email,
          role: role as StaffRole,
          created_by: actor.id,
        });

      if (insertError) {
        console.error("Staff role insert failed:", insertError);

        await adminClient.auth.admin.deleteUser(staffUser.id);

        return respond({ error: insertError.message }, 400);
      }

      return respond({
        success: true,
        message: "Staff invitation sent successfully.",
        email,
        role,
      });
    }

    // UPDATE STAFF ROLE
    if (action === "update_role") {
      const userId = body.user_id;
      const newRole = body.role;

      if (!isValidUserId(userId)) {
        return respond({ error: "Invalid staff user ID." }, 400);
      }

      if (userId === OWNER_ID) {
        return respond(
          { error: "Owner account is protected." },
          403
        );
      }

      if (
        typeof newRole !== "string" ||
        !VALID_ROLES.includes(newRole as StaffRole)
      ) {
        return respond({ error: "Invalid staff role." }, 400);
      }

      // Only Owner can grant Full Admin.
      if (newRole === "full_admin" && !isOwner) {
        return respond(
          { error: "Only the Owner can assign Full Admin role." },
          403
        );
      }

      const { data: target, error: targetError } =
        await adminClient
          .from("staff_roles")
          .select("user_id, role")
          .eq("user_id", userId)
          .maybeSingle();

      if (targetError) throw targetError;

      if (!target) {
        return respond({ error: "Staff member not found." }, 404);
      }

      // Full Admin cannot change another Full Admin's role.
      if (!isOwner && target.role === "full_admin") {
        return respond(
          { error: "Only the Owner can manage a Full Admin." },
          403
        );
      }

      const { data: updated, error: updateError } =
        await adminClient
          .from("staff_roles")
          .update({ role: newRole })
          .eq("user_id", userId)
          .neq("user_id", OWNER_ID)
          .select("user_id, email, role, created_at")
          .maybeSingle();

      if (updateError) throw updateError;

      if (!updated) {
        return respond(
          { error: "Could not update staff role." },
          400
        );
      }

      return respond({
        success: true,
        message: "Staff role updated successfully.",
        staff: updated,
      });
    }

    // REMOVE STAFF ROLE
    if (action === "remove") {
      const userId = body.user_id;

      if (!isValidUserId(userId)) {
        return respond({ error: "Invalid staff user ID." }, 400);
      }

      if (userId === OWNER_ID) {
        return respond(
          { error: "Owner account is protected." },
          403
        );
      }

      const { data: target, error: targetError } =
        await adminClient
          .from("staff_roles")
          .select("user_id, role")
          .eq("user_id", userId)
          .maybeSingle();

      if (targetError) throw targetError;

      if (!target) {
        return respond({ error: "Staff member not found." }, 404);
      }

      // Full Admin cannot remove another Full Admin.
      if (!isOwner && target.role === "full_admin") {
        return respond(
          { error: "Only the Owner can remove a Full Admin." },
          403
        );
      }

      // Remove staff role only. Do not delete the Auth account.
      const { error: deleteError } = await adminClient
        .from("staff_roles")
        .delete()
        .eq("user_id", userId)
        .neq("user_id", OWNER_ID);

      if (deleteError) throw deleteError;

      return respond({
        success: true,
        message: "Staff role removed successfully.",
      });
    }

    return respond({ error: "Invalid action." }, 400);
  } catch (error) {
    console.error("Staff function error:", error);

    return respond(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unexpected server error.",
      },
      500
    );
  }
});
