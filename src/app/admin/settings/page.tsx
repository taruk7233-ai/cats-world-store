
"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const OWNER_ID = "d6d7f71f-92e7-4caa-a3cb-b09c9590b70a";

type Settings = {
  id: number;
  store_name: string;
  logo_url: string;
  contact_email: string;
  contact_phone: string;
  whatsapp_number: string;
  delivery_fee: number;
  free_delivery_threshold: number;
  is_store_open: boolean;
};

const initialSettings: Settings = {
  id: 1,
  store_name: "Cat's World",
  logo_url: "",
  contact_email: "",
  contact_phone: "",
  whatsapp_number: "",
  delivery_fee: 20,
  free_delivery_threshold: 199,
  is_store_open: true,
};

const buttonClass =
  "inline-flex items-center justify-center rounded-xl bg-[#741f35] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#5c1729] disabled:cursor-not-allowed disabled:opacity-50";

const inputClass =
  "mt-2 w-full rounded-xl border border-[#e7d9d5] bg-white px-4 py-3 text-sm text-[#38252a] outline-none transition focus:border-[#741f35] focus:ring-2 focus:ring-[#741f35]/10";

const labelClass = "text-sm font-semibold text-[#482d34]";

export default function SettingsPage() {
  const [settings, setSettings] = useState<Settings>(initialSettings);
  const [original, setOriginal] = useState<Settings>(initialSettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadSettings();
  }, []);

  async function loadSettings() {
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const { data: userData, error: userError } =
        await supabase.auth.getUser();

      if (userError || !userData.user) {
        setError("Please login to access Settings.");
        setLoading(false);
        return;
      }

      const userId = userData.user.id;
      let allowed = userId === OWNER_ID;

      if (!allowed) {
        const { data: roleData, error: roleError } = await supabase
          .from("staff_roles")
          .select("role")
          .eq("user_id", userId)
          .maybeSingle();

        if (roleError) throw roleError;
        allowed = roleData?.role === "full_admin";
      }

      if (!allowed) {
        setAuthorized(false);
        setLoading(false);
        return;
      }

      setAuthorized(true);

      const { data, error: settingsError } = await supabase
        .from("store_settings")
        .select("*")
        .eq("id", 1)
        .single();

      if (settingsError) throw settingsError;

      const loaded = { ...initialSettings, ...data } as Settings;
      setSettings(loaded);
      setOriginal(loaded);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load settings."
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

  async function uploadLogo(file?: File) {
    if (!file) return;

    setError("");
    setMessage("");

    if (!file.type.startsWith("image/")) {
      setError("Please select an image file.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Logo image must be smaller than 5 MB.");
      return;
    }

    setUploading(true);

    try {
      const extension = file.name.split(".").pop() || "png";
      const filePath = `store-logo/${Date.now()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from("product-images")
        .upload(filePath, file, {
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage
        .from("product-images")
        .getPublicUrl(filePath);

      updateField("logo_url", data.publicUrl);
      setMessage("Logo uploaded. Click Save Changes to apply it.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Logo upload failed."
      );
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function saveSettings() {
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const { error: saveError } = await supabase
        .from("store_settings")
        .update({
          store_name: settings.store_name,
          logo_url: settings.logo_url,
          contact_email: settings.contact_email,
          contact_phone: settings.contact_phone,
          whatsapp_number: settings.whatsapp_number,
          delivery_fee: Number(settings.delivery_fee),
          free_delivery_threshold: Number(
            settings.free_delivery_threshold
          ),
          is_store_open: settings.is_store_open,
          updated_at: new Date().toISOString(),
        })
        .eq("id", 1);

      if (saveError) throw saveError;

      setOriginal({ ...settings });
      setMessage("Settings saved successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save settings."
      );
    } finally {
      setSaving(false);
    }
  }

  function cancelChanges() {
    setSettings({ ...original });
    setError("");
    setMessage("Changes have been cancelled.");
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#faf6f2] p-8 text-center text-[#741f35]">
        Loading Settings...
      </main>
    );
  }

  if (!authorized) {
    return (
      <main className="min-h-screen bg-[#faf6f2] p-6">
        <div className="mx-auto mt-20 max-w-lg rounded-3xl border border-[#eadbd5] bg-white p-8 text-center shadow-sm">
          <div className="text-4xl">🔒</div>
          <h1 className="mt-4 text-2xl font-bold text-[#741f35]">
            Access Restricted
          </h1>
          <p className="mt-3 text-sm text-[#806d70]">
            Only the Owner and Full Admin can access Store Settings.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#faf6f2] p-4 sm:p-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#a47a79]">
            Cat's World • Administration
          </p>
          <h1 className="mt-2 text-3xl font-bold text-[#741f35] sm:text-4xl">
            Store Settings
          </h1>
          <p className="mt-2 text-sm text-[#806d70]">
            Manage your store identity, contact information and delivery rules.
          </p>
        </div>

        {error && (
          <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {message && (
          <div className="mb-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">
            {message}
          </div>
        )}

        <div className="space-y-6">
          <section className="rounded-3xl border border-[#eadbd5] bg-white p-5 shadow-sm sm:p-7">
            <div className="mb-6">
              <h2 className="text-xl font-bold text-[#741f35]">
                Store Identity
              </h2>
              <p className="mt-1 text-sm text-[#907b7e]">
                Customize your brand name and store logo.
              </p>
            </div>

            <div>
              <label className={labelClass}>Store Name</label>
              <input
                className={inputClass}
                value={settings.store_name}
                onChange={(e) => updateField("store_name", e.target.value)}
                placeholder="Cat's World"
              />
            </div>

            <div className="mt-6">
              <label className={labelClass}>Store Logo</label>

              <div className="mt-3 flex flex-col items-center gap-5 rounded-2xl border border-dashed border-[#d9c2bd] bg-[#fcf9f6] p-6 sm:flex-row">
                <div className="flex h-32 w-32 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#eadbd5] bg-white">
                  {settings.logo_url ? (
                    <img
                      src={settings.logo_url}
                      alt="Store logo preview"
                      className="h-full w-full object-contain p-2"
                    />
                  ) : (
                    <span className="text-center text-xs text-[#a58b8d]">
                      Logo Preview
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-3">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => uploadLogo(e.target.files?.[0])}
                  />

                  <button
                    type="button"
                    className={buttonClass}
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {uploading ? "Uploading..." : "Upload Logo"}
                  </button>

                  <button
                    type="button"
                    className={buttonClass}
                    onClick={() => updateField("logo_url", "")}
                  >
                    Remove Logo
                  </button>
                </div>
              </div>

              <p className="mt-2 text-xs text-[#9a8587]">
                JPG, PNG, WEBP or other image formats. Maximum size: 5 MB.
              </p>
            </div>
          </section>

          <section className="rounded-3xl border border-[#eadbd5] bg-white p-5 shadow-sm sm:p-7">
            <div className="mb-6">
              <h2 className="text-xl font-bold text-[#741f35]">
                Contact Information
              </h2>
              <p className="mt-1 text-sm text-[#907b7e]">
                Set your store's contact details.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Contact Email</label>
                <input
                  type="email"
                  className={inputClass}
                  value={settings.contact_email}
                  onChange={(e) =>
                    updateField("contact_email", e.target.value)
                  }
                  placeholder="hello@example.com"
                />
              </div>

              <div>
                <label className={labelClass}>Contact Phone</label>
                <input
                  className={inputClass}
                  value={settings.contact_phone}
                  onChange={(e) =>
                    updateField("contact_phone", e.target.value)
                  }
                  placeholder="+966..."
                />
              </div>

              <div className="sm:col-span-2">
                <label className={labelClass}>WhatsApp Number</label>
                <input
                  className={inputClass}
                  value={settings.whatsapp_number}
                  onChange={(e) =>
                    updateField("whatsapp_number", e.target.value)
                  }
                  placeholder="+966..."
                />
                <p className="mt-2 text-xs text-[#9a8587]">
                  Include your country code.
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-3xl border border-[#eadbd5] bg-white p-5 shadow-sm sm:p-7">
            <div className="mb-6">
              <h2 className="text-xl font-bold text-[#741f35]">
                Delivery Settings
              </h2>
              <p className="mt-1 text-sm text-[#907b7e]">
                Configure delivery charges and free delivery threshold.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Delivery Fee (SAR)</label>
                <input
                  type="number"
                  min="0"
                  className={inputClass}
                  value={settings.delivery_fee}
                  onChange={(e) =>
                    updateField("delivery_fee", Number(e.target.value))
                  }
                />
              </div>

              <div>
                <label className={labelClass}>
                  Free Delivery Above (SAR)
                </label>
                <input
                  type="number"
                  min="0"
                  className={inputClass}
                  value={settings.free_delivery_threshold}
                  onChange={(e) =>
                    updateField(
                      "free_delivery_threshold",
                      Number(e.target.value)
                    )
                  }
                />
              </div>
            </div>
          </section>

          <section className="rounded-3xl border border-[#eadbd5] bg-white p-5 shadow-sm sm:p-7">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-xl font-bold text-[#741f35]">
                  Store Availability
                </h2>
                <p className="mt-1 text-sm text-[#907b7e]">
                  Control whether your store is open or closed.
                </p>
              </div>

              <button
                type="button"
                className={buttonClass}
                onClick={() =>
                  updateField("is_store_open", !settings.is_store_open)
                }
              >
                {settings.is_store_open ? "Store: Open" : "Store: Closed"}
              </button>
            </div>
          </section>

          <section className="rounded-3xl border border-[#eadbd5] bg-white p-5 shadow-sm sm:p-7">
            <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                className={buttonClass}
                onClick={cancelChanges}
                disabled={saving || uploading}
              >
                Cancel Changes
              </button>

              <button
                type="button"
                className={buttonClass}
                onClick={loadSettings}
                disabled={saving || uploading}
              >
                Reload Settings
              </button>

              <button
                type="button"
                className={buttonClass}
                onClick={saveSettings}
                disabled={saving || uploading}
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </section>
        </div>

        <p className="mt-6 text-center text-xs text-[#a18c8d]">
          Cat's World • Store Control Center
        </p>
      </div>
    </main>
  );
}
