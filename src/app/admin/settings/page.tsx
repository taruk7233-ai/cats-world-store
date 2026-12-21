
"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const OWNER_ID = "d6d7f71f-92e7-4caa-a3cb-b09c9590b70a";
const BUCKET = "product-images";

type Settings = {
  id: number;
  store_name: string;
  logo_url: string;
  favicon_url: string;
  contact_email: string;
  contact_phone: string;
  whatsapp_number: string;
  delivery_fee: number;
  free_delivery_threshold: number;
  is_store_open: boolean;
  gtm_id: string;
  ga4_measurement_id: string;
};

const initialSettings: Settings = {
  id: 1,
  store_name: "Cat's World",
  logo_url: "",
  favicon_url: "",
  contact_email: "",
  contact_phone: "",
  whatsapp_number: "",
  delivery_fee: 20,
  free_delivery_threshold: 199,
  is_store_open: true,
  gtm_id: "",
  ga4_measurement_id: "",
};

const buttonClass =
  "inline-flex items-center justify-center rounded-xl bg-[#741f35] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#5c1729] disabled:cursor-not-allowed disabled:opacity-50";

const inputClass =
  "mt-2 w-full rounded-xl border border-[#e7d9d5] bg-white px-4 py-3 text-sm text-[#38252a] outline-none transition focus:border-[#741f35] focus:ring-2 focus:ring-[#741f35]/10";

const labelClass = "text-sm font-semibold text-[#482d34]";

function getStoragePath(url: string): string | null {
  const marker = `/storage/v1/object/public/${BUCKET}/`;

  if (!url.includes(marker)) return null;

  try {
    return decodeURIComponent(url.split(marker)[1].split("?")[0]);
  } catch {
    return null;
  }
}

export default function SettingsPage() {
  const [settings, setSettings] = useState<Settings>(initialSettings);
  const [original, setOriginal] = useState<Settings>(initialSettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadingFavicon, setUploadingFavicon] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const faviconInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void loadSettings();
  }, []);

  async function checkPermission() {
    const { data, error: authError } = await supabase.auth.getUser();

    if (authError || !data.user) {
      throw new Error("Please login to access Store Settings.");
    }

    const userId = data.user.id;

    if (userId === OWNER_ID) return true;

    const { data: roleData, error: roleError } = await supabase
      .from("staff_roles")
      .select("role")
      .eq("user_id", userId)
      .maybeSingle();

    if (roleError) throw roleError;

    return roleData?.role === "full_admin";
  }

  async function loadSettings() {
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const allowed = await checkPermission();

      if (!allowed) {
        setAuthorized(false);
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

  async function removeStorageFile(url: string, folder: string) {
    const path = getStoragePath(url);

    if (!path || !path.startsWith(`${folder}/`)) return;

    const { error: removeError } = await supabase.storage
      .from(BUCKET)
      .remove([path]);

    if (removeError) {
      console.error("Storage cleanup failed:", removeError.message);
    }
  }

  async function uploadLogo(file?: File) {
    if (!file) return;

    setError("");
    setMessage("");

    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image file.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Logo image must be smaller than 5 MB.");
      return;
    }

    setUploading(true);

    try {
      const allowed = await checkPermission();

      if (!allowed) {
        throw new Error("You are not allowed to upload store logos.");
      }

      const extension = file.name.split(".").pop()?.toLowerCase() || "png";

      if (!/^[a-z0-9]+$/.test(extension)) {
        throw new Error("Invalid image file extension.");
      }

      const filePath = `store-logo/${Date.now()}-${Math.random()
        .toString(36)
        .slice(2)}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from(BUCKET)
        .upload(filePath, file, {
          cacheControl: "3600",
          upsert: false,
          contentType: file.type,
        });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage
        .from(BUCKET)
        .getPublicUrl(filePath);

      updateField("logo_url", data.publicUrl);
      setMessage("Logo uploaded. Click Save Changes to apply it.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Logo upload failed."
      );
    } finally {
      setUploading(false);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  async function uploadFavicon(file?: File) {
    if (!file) return;

    setError("");
    setMessage("");

    const allowedTypes = [
      "image/png",
      "image/x-icon",
      "image/vnd.microsoft.icon",
      "image/jpeg",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setError("Please select a PNG, ICO, JPG or WebP favicon image.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Favicon image must be smaller than 5 MB.");
      return;
    }

    setUploadingFavicon(true);

    try {
      const allowed = await checkPermission();

      if (!allowed) {
        throw new Error("You are not allowed to upload a favicon.");
      }

      const extension = file.name.split(".").pop()?.toLowerCase() || "png";

      if (!["png", "ico", "jpg", "jpeg", "webp"].includes(extension)) {
        throw new Error("Invalid favicon file extension.");
      }

      const filePath = `store-favicon/${Date.now()}-${Math.random()
        .toString(36)
        .slice(2)}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from(BUCKET)
        .upload(filePath, file, {
          cacheControl: "3600",
          upsert: false,
          contentType: file.type,
        });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage
        .from(BUCKET)
        .getPublicUrl(filePath);

      updateField("favicon_url", data.publicUrl);
      setMessage("Favicon uploaded. Click Save Changes to apply it.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Favicon upload failed."
      );
    } finally {
      setUploadingFavicon(false);

      if (faviconInputRef.current) {
        faviconInputRef.current.value = "";
      }
    }
  }

  async function saveSettings() {
    setError("");
    setMessage("");

    const storeName = settings.store_name.trim();
    const email = settings.contact_email.trim();
    const gtmId = settings.gtm_id.trim().toUpperCase();
    const ga4Id = settings.ga4_measurement_id.trim().toUpperCase();

    if (!storeName) {
      setError("Please enter a store name.");
      return;
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Please enter a valid contact email.");
      return;
    }

    if (
      !Number.isFinite(Number(settings.delivery_fee)) ||
      Number(settings.delivery_fee) < 0
    ) {
      setError("Delivery fee cannot be negative.");
      return;
    }

    if (
      !Number.isFinite(Number(settings.free_delivery_threshold)) ||
      Number(settings.free_delivery_threshold) < 0
    ) {
      setError("Free delivery threshold cannot be negative.");
      return;
    }

    if (gtmId && !/^GTM-[A-Z0-9]+$/.test(gtmId)) {
      setError("Invalid Google Tag Manager ID. Example: GTM-ABC1234");
      return;
    }

    if (ga4Id && !/^G-[A-Z0-9]+$/.test(ga4Id)) {
      setError("Invalid GA4 Measurement ID. Example: G-ABC1234567");
      return;
    }

    setSaving(true);

    try {
      const allowed = await checkPermission();

      if (!allowed) {
        throw new Error("You are not allowed to update Store Settings.");
      }

      const savedValues = {
        store_name: storeName,
        logo_url: settings.logo_url,
        favicon_url: settings.favicon_url,
        contact_email: email,
        contact_phone: settings.contact_phone.trim(),
        whatsapp_number: settings.whatsapp_number.trim(),
        delivery_fee: Number(settings.delivery_fee),
        free_delivery_threshold: Number(
          settings.free_delivery_threshold
        ),
        is_store_open: settings.is_store_open,
        gtm_id: gtmId,
        ga4_measurement_id: ga4Id,
        updated_at: new Date().toISOString(),
      };

      const { error: saveError } = await supabase
        .from("store_settings")
        .update(savedValues)
        .eq("id", 1);

      if (saveError) throw saveError;

      const saved = {
        ...settings,
        ...savedValues,
      };

      setSettings(saved);
      setOriginal(saved);

      if (original.logo_url && original.logo_url !== saved.logo_url) {
        await removeStorageFile(original.logo_url, "store-logo");
      }

      if (
        original.favicon_url &&
        original.favicon_url !== saved.favicon_url
      ) {
        await removeStorageFile(original.favicon_url, "store-favicon");
      }

      setMessage("Settings saved successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save settings."
      );
    } finally {
      setSaving(false);
    }
  }

  async function cancelChanges() {
    if (saving || uploading || uploadingFavicon) return;

    const currentLogo = settings.logo_url;
    const originalLogo = original.logo_url;
    const currentFavicon = settings.favicon_url;
    const originalFavicon = original.favicon_url;

    setSettings({ ...original });
    setError("");
    setMessage("Changes have been cancelled.");

    if (currentLogo && currentLogo !== originalLogo) {
      await removeStorageFile(currentLogo, "store-logo");
    }

    if (currentFavicon && currentFavicon !== originalFavicon) {
      await removeStorageFile(currentFavicon, "store-favicon");
    }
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
            Manage your store identity, contact information, delivery rules and tracking.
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
                Customize your brand name, store logo and browser favicon.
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
                    disabled={uploading || uploadingFavicon || saving}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {uploading ? "Uploading..." : "Upload Logo"}
                  </button>

                  <button
                    type="button"
                    className={buttonClass}
                    disabled={
                      uploading || uploadingFavicon || saving || !settings.logo_url
                    }
                    onClick={() => updateField("logo_url", "")}
                  >
                    Remove Logo
                  </button>
                </div>
              </div>

              <p className="mt-2 text-xs text-[#9a8587]">
                Image formats supported. Maximum size: 5 MB.
              </p>
            </div>

            <div className="mt-8 border-t border-[#eadbd5] pt-7">
              <label className={labelClass}>Website Favicon</label>

              <p className="mt-1 text-sm text-[#907b7e]">
                This small icon appears in the browser tab beside your website name.
              </p>

              <div className="mt-4 flex flex-col items-center gap-5 rounded-2xl border border-dashed border-[#d9c2bd] bg-[#fcf9f6] p-6 sm:flex-row">
                <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#eadbd5] bg-white">
                  {settings.favicon_url ? (
                    <img
                      src={settings.favicon_url}
                      alt="Website favicon preview"
                      className="h-16 w-16 object-contain"
                    />
                  ) : (
                    <span className="text-center text-xs text-[#a58b8d]">
                      Favicon Preview
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-3">
                  <input
                    ref={faviconInputRef}
                    type="file"
                    accept=".png,.ico,.jpg,.jpeg,.webp,image/png,image/x-icon,image/vnd.microsoft.icon,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => uploadFavicon(e.target.files?.[0])}
                  />

                  <button
                    type="button"
                    className={buttonClass}
                    disabled={uploading || uploadingFavicon || saving}
                    onClick={() => faviconInputRef.current?.click()}
                  >
                    {uploadingFavicon ? "Uploading..." : "Upload Favicon"}
                  </button>

                  <button
                    type="button"
                    className={buttonClass}
                    disabled={
                      uploading || uploadingFavicon || saving || !settings.favicon_url
                    }
                    onClick={() => updateField("favicon_url", "")}
                  >
                    Remove Favicon
                  </button>
                </div>
              </div>

              <p className="mt-2 text-xs text-[#9a8587]">
                Supported: PNG, ICO, JPG and WebP. Maximum size: 5 MB.
                A square image is recommended.
              </p>
            </div>
          </section>

          <section className="rounded-3xl border border-[#eadbd5] bg-white p-5 shadow-sm sm:p-7">
            <div className="mb-6">
              <h2 className="text-xl font-bold text-[#741f35]">
                Google Analytics & Tracking
              </h2>
              <p className="mt-1 text-sm text-[#907b7e]">
                Add your Google tracking IDs to manage website analytics.
              </p>
            </div>

            <div className="space-y-5">
              <div>
                <label className={labelClass}>
                  Google Tag Manager ID
                </label>
                <input
                  className={inputClass}
                  value={settings.gtm_id}
                  onChange={(e) =>
                    updateField("gtm_id", e.target.value.toUpperCase())
                  }
                  placeholder="GTM-XXXXXXXX"
                  autoCapitalize="characters"
                />
                <p className="mt-2 text-xs text-[#9a8587]">
                  Example: GTM-ABC1234. Find this ID in your Google Tag Manager container.
                </p>
              </div>

              <div>
                <label className={labelClass}>
                  GA4 Measurement ID
                </label>
                <input
                  className={inputClass}
                  value={settings.ga4_measurement_id}
                  onChange={(e) =>
                    updateField(
                      "ga4_measurement_id",
                      e.target.value.toUpperCase()
                    )
                  }
                  placeholder="G-XXXXXXXXXX"
                  autoCapitalize="characters"
                />
                <p className="mt-2 text-xs text-[#9a8587]">
                  Example: G-ABC1234567. Find this ID in Google Analytics → Admin → Data Streams.
                </p>
              </div>

              <div className="rounded-xl border border-[#eadbd5] bg-[#fcf9f6] p-4 text-sm text-[#806d70]">
                <strong className="text-[#741f35]">Important:</strong>{" "}
                Saving these IDs stores them in your store settings. The website
                tracking integration and Google Tag Manager tag configuration
                must also be completed before analytics data appears in GA4.
              </div>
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
                  step="0.01"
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
                disabled={saving || uploading || uploadingFavicon}
              >
                Cancel Changes
              </button>

              <button
                type="button"
                className={buttonClass}
                onClick={loadSettings}
                disabled={saving || uploading || uploadingFavicon}
              >
                Reload Settings
              </button>

              <button
                type="button"
                className={buttonClass}
                onClick={saveSettings}
                disabled={saving || uploading || uploadingFavicon}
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
