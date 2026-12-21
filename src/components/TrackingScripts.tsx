
"use client";

import { useEffect } from "react";
import { createClient } from "@supabase/supabase-js";

declare global {
  interface Window {
    dataLayer: Record<string, unknown>[];
  }
}

export default function TrackingScripts() {
  useEffect(() => {
    let active = true;

    async function initializeTracking() {
      try {
        const supabase = createClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL!,
          process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
        );

        const { data, error } = await supabase
          .from("store_settings")
          .select("gtm_id, ga4_measurement_id, favicon_url")
          .eq("id", 1)
          .single();

        if (error) throw error;
        if (!active || !data) return;

        // Apply Cat's World favicon to all existing icon links.
        if (data.favicon_url) {
          const faviconUrl = new URL(data.favicon_url);
          faviconUrl.searchParams.set(
            "v",
            String(Date.now())
          );

          document
            .querySelectorAll<HTMLLinkElement>(
              'link[rel~="icon"]'
            )
            .forEach((link) => {
              link.href = faviconUrl.toString();
              link.type = "image/png";
              link.sizes = "256x256";
            });

          let favicon = document.getElementById(
            "store-dynamic-favicon"
          ) as HTMLLinkElement | null;

          if (!favicon) {
            favicon = document.createElement("link");
            favicon.id = "store-dynamic-favicon";
            favicon.rel = "icon";
            document.head.appendChild(favicon);
          }

          favicon.href = faviconUrl.toString();
          favicon.type = "image/png";
          favicon.sizes = "256x256";
        }

        // Load Google Tag Manager.
        const gtmId = (data.gtm_id || "").trim().toUpperCase();
        const ga4Id = (data.ga4_measurement_id || "").trim().toUpperCase();

        if (!/^GTM-[A-Z0-9]+$/.test(gtmId)) return;

        if (
          document.getElementById("google-tag-manager-script")
        ) {
          return;
        }

        window.dataLayer = window.dataLayer || [];

        window.dataLayer.push({
          "gtm.start": new Date().getTime(),
          event: "gtm.js",
          ga4_measurement_id: ga4Id,
        });

        const script = document.createElement("script");
        script.id = "google-tag-manager-script";
        script.async = true;
        script.src =
          "https://www.googletagmanager.com/gtm.js?id=" +
          encodeURIComponent(gtmId);

        document.head.appendChild(script);
      } catch (error) {
        console.error(
          "Tracking initialization failed:",
          error
        );
      }
    }

    void initializeTracking();

    return () => {
      active = false;
    };
  }, []);

  return null;
}
