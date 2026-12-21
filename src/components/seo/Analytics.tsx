"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { GA_ID } from "@/lib/analytics";

/** Google Analytics, on the storefront only — admin visits aren't counted. */
export default function Analytics() {
  const pathname = usePathname();
  if (!/^G-[A-Z0-9]+$/.test(GA_ID) || pathname.startsWith("/admin")) return null;

  return (
    <>
      <Script id="ga-init" strategy="afterInteractive">
        {`window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments);};gtag('js',new Date());gtag('config','${GA_ID}');`}
      </Script>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
    </>
  );
}
