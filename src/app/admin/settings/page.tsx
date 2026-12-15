
"use client";

import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const OWNER_ID = "d6d7f71f-92e7-4caa-a3cb-b09c9590b70a";

type Settings = {
  store_name: string;
  logo_url: string;
  contact_email: string;
  contact_phone: string;
  whatsapp_number: string;
  delivery_fee: number;
  free_delivery_threshold: number;
  is_store_open: boolean;
};

const defaultSettings: Settings = {
  store_name: "Cat's World",
  logo_url: "",
  contact_email: "",
  contact_phone: "",
  whatsapp_number: "",
  delivery_fee: 20,
  free_delivery_threshold: 199,
  is_store_open: true,
};

export default function SettingsPage() {
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  async function checkPermission() {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      throw new Error("Please log in to access Settings.");
    }

    if (user.id === OWNER_ID) return true;

    const { data: staff, error: roleError } = await supabase
      .from("staff_roles")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle();

    if (roleError) throw roleError;

    if (staff?.role !== "full_admin") {
      throw new Error("You do not have permission to access Settings.");
    }

    return true;
  }

  async function loadSettings() {
    setLoading(true);
    setError("");
    setMessage("");

    try {
      await checkPermission();
      setAllowed(true);

      const { data, error: fetchError } = await supabase
        .from("store_settings")
        .select("*")
        .eq("id", 1)
        .single();

      if (fetchError) throw fetchError;

      setSettings({
        store_name: data.store_name ?? defaultSettings.store_name,
        logo_url: data.logo_url ?? "",
        contact_email: data.contact_email ?? "",
        contact_phone: data.contact_phone ?? "",
        whatsapp_number: data.whatsapp_number ?? "",
        delivery_fee: Number(data.delivery_fee ?? 20),
        free_delivery_threshold: Number(
          data.free_delivery_threshold ?? 199
        ),
        is_store_open: Boolean(data.is_store_open),
      });
    } catch (err) {
      setAllowed(false);
      setError(
        err instanceof Error ? err.message : "Unable to load Settings."
      );
    } finally {
      setLoading(false);
    }
  }

  function updateField<K extends keyof Settings>(
    field: K,
    value: Settings[K]
  ) {
    setSettings((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  async function saveSettings() {
    setSaving(true);
    setMessage("");
    setError("");

    try {
      await checkPermission();

      if (!settings.store_name.trim()) {
        throw new Error("Store name is required.");
      }

      if (
        !Number.isFinite(settings.delivery_fee) ||
        settings.delivery_fee < 0
      ) {
        throw new Error("Enter a valid delivery fee.");
      }

      if (
        !Number.isFinite(settings.free_delivery_threshold) ||
        settings.free_delivery_threshold < 0
      ) {
        throw new Error("Enter a valid free delivery threshold.");
      }

      const { error: saveError } = await supabase
        .from("store_settings")
        .update({
          store_name: settings.store_name.trim(),
          logo_url: settings.logo_url.trim(),
          contact_email: settings.contact_email.trim(),
          contact_phone: settings.contact_phone.trim(),
          whatsapp_number: settings.whatsapp_number.trim(),
          delivery_fee: settings.delivery_fee,
          free_delivery_threshold: settings.free_delivery_threshold,
          is_store_open: settings.is_store_open,
          updated_at: new Date().toISOString(),
        })
        .eq("id", 1);

      if (saveError) throw saveError;

      setMessage("Settings saved successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save Settings."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#faf7f2] p-6">
        <p className="py-20 text-center font-semibold text-[#651d32]">
          Loading Settings...
        </p>
      </main>
    );
  }

  if (!allowed) {
    return (
      <main className="min-h-screen bg-[#faf7f2] p-6">
        <div className="mx-auto mt-16 max-w-xl rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
          <h1 className="text-2xl font-bold text-[#651d32]">
            Settings Access
          </h1>
          <p className="mt-3 text-red-600">{error}</p>
          <button
            onClick={loadSettings}
            className="mt-6 rounded-xl bg-[#651d32] px-6 py-3 font-semibold text-white"
          >
            Try Again
          </button>
        </div>
      </main>
    );
  }

  const inputClass =
    "mt-2 w-full rounded-xl border border-[#e8dadd] bg-white px-4 py-3 text-sm text-gray-800 outline-none transition focus:border-[#8a304b] focus:ring-2 focus:ring-[#8a304b]/10";

  return (
    <main className="min-h-screen bg-[#faf7f2] p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#a16b78]">
              Cat's World • Admin Control
            </p>
            <h1 className="mt-2 text-3xl font-bold text-[#651d32]">
              Store Settings
            </h1>
            <p className="mt-2 text-sm text-gray-500">
              Manage your store information and delivery preferences.
            </p>
          </div>

          <button
            onClick={loadSettings}
            disabled={loading || saving}
            className="rounded-xl border border-[#651d32] bg-white px-5 py-3 text-sm font-semibold text-[#651d32] hover:bg-[#f7edf0] disabled:opacity-50"
          >
            Reload Settings
          </button>
        </div>

        {message && (
          <div className="mb-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm font-medium text-green-700">
            {message}
          </div>
        )}

        {error && (
          <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700">
            {error}
          </div>
        )}

        <div className="space-y-6">
          <section className="rounded-2xl border border-[#eee5e1] bg-white p-5 shadow-sm sm:p-7">
            <h2 className="text-lg font-bold text-[#651d32]">
              Store Information
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Basic identity of your online store.
            </p>

            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <label className="text-sm font-semibold text-gray-700">
                Store Name
                <input
                  className={inputClass}
                  value={settings.store_name}
                  onChange={(e) => updateField("store_name", e.target.value)}
                  placeholder="Cat's World"
                />
              </label>

              <label className="text-sm font-semibold text-gray-700">
                Store Logo Image URL
                <input
                  className={inputClass}
                  value={settings.logo_url}
                  onChange={(e) => updateField("logo_url", e.target.value)}
                  placeholder="https://example.com/logo.png"
                />
              </label>
            </div>

            {settings.logo_url && (
              <div className="mt-5">
                <p className="mb-2 text-sm font-semibold text-gray-600">
                  Logo Preview
                </p>
                <div className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-xl border border-gray-200 bg-gray-50 p-2">
                  <img
                    src={settings.logo_url}
                    alt="Store logo preview"
                    className="max-h-full max-w-full object-contain"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                </div>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-[#eee5e1] bg-white p-5 shadow-sm sm:p-7">
            <h2 className="text-lg font-bold text-[#651d32]">
              Contact Information
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Customer support contact details.
            </p>

            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <label className="text-sm font-semibold text-gray-700">
                Contact Email
                <input
                  type="email"
                  className={inputClass}
                  value={settings.contact_email}
                  onChange={(e) => updateField("contact_email", e.target.value)}
                  placeholder="support@example.com"
                />
              </label>

              <label className="text-sm font-semibold text-gray-700">
                Contact Phone
                <input
                  type="tel"
                  className={inputClass}
                  value={settings.contact_phone}
                  onChange={(e) => updateField("contact_phone", e.target.value)}
                  placeholder="+966..."
                />
              </label>

              <label className="text-sm font-semibold text-gray-700 sm:col-span-2">
                WhatsApp Number
                <input
                  type="tel"
                  className={inputClass}
                  value={settings.whatsapp_number}
                  onChange={(e) =>
                    updateField("whatsapp_number", e.target.value)
                  }
                  placeholder="+966..."
                />
              </label>
            </div>
          </section>

          <section className="rounded-2xl border border-[#eee5e1] bg-white p-5 shadow-sm sm:p-7">
            <h2 className="text-lg font-bold text-[#651d32]">
              Delivery Settings
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Configure delivery fees and free delivery offers.
            </p>

            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <label className="text-sm font-semibold text-gray-700">
                Delivery Fee (SAR)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className={inputClass}
                  value={settings.delivery_fee}
                  onChange={(e) =>
                    updateField("delivery_fee", Number(e.target.value))
                  }
                />
              </label>

              <label className="text-sm font-semibold text-gray-700">
                Free Delivery Threshold (SAR)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className={inputClass}
                  value={settings.free_delivery_threshold}
                  onChange={(e) =>
                    updateField(
                      "free_delivery_threshold",
                      Number(e.target.value)
                    )
                  }
                />
              </label>
            </div>
          </section>

          <section className="rounded-2xl border border-[#eee5e1] bg-white p-5 shadow-sm sm:p-7">
            <h2 className="text-lg font-bold text-[#651d32]">
              Store Availability
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Control whether your store is open for business.
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-[#faf7f2] p-5">
              <div>
                <p className="font-semibold text-[#651d32]">
                  Store Status
                </p>
                <p className="mt-1 text-sm text-gray-500">
                  {settings.is_store_open
                    ? "Your store is marked as open."
                    : "Your store is marked as closed."}
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  updateField("is_store_open", !settings.is_store_open)
                }
                className={`rounded-full px-5 py-2.5 text-sm font-bold ${
                  settings.is_store_open
                    ? "bg-green-100 text-green-700"
                    : "bg-red-100 text-red-700"
                }`}
              >
                {settings.is_store_open ? "OPEN" : "CLOSED"}
              </button>
            </div>
          </section>

          <div className="flex flex-wrap items-center justify-end gap-3 pb-8">
            <button
              onClick={loadSettings}
              disabled={saving}
              className="rounded-xl border border-[#651d32] bg-white px-6 py-3 font-semibold text-[#651d32] hover:bg-[#f7edf0] disabled:opacity-50"
            >
              Cancel Changes
            </button>

            <button
              onClick={saveSettings}
              disabled={saving}
              className="rounded-xl bg-[#651d32] px-8 py-3 font-semibold text-white shadow-sm hover:bg-[#4e1527] disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </div>

        <p className="pb-4 text-center text-xs text-gray-400">
          Cat's World Admin • Store Settings
        </p>
      </div>
    </main>
  );
}
