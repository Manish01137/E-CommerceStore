import type { Metadata } from "next";
import { Fraunces, Manrope } from "next/font/google";
import "./globals.css";
import { CartProvider } from "@/components/cart/CartContext";
import { WishlistProvider } from "@/components/wishlist/WishlistContext";
import { ToastProvider } from "@/components/ui/Toast";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import DemoBanner from "@/components/layout/DemoBanner";
import { IS_DEMO } from "@/lib/demo";
import CartDrawer from "@/components/cart/CartDrawer";
import PageTransition from "@/components/layout/PageTransition";
import ChatWidget from "@/components/chat/ChatWidget";
import Analytics from "@/components/seo/Analytics";
import { SITE_DESCRIPTION, SITE_URL } from "@/lib/site";

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  display: "swap",
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Ethereal Artisan — Organic Bath & Body",
    template: "%s · Ethereal Artisan",
  },
  description: SITE_DESCRIPTION,
  // Set GOOGLE_SITE_VERIFICATION to the code Search Console gives you.
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION || undefined },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${fraunces.variable} ${manrope.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <ToastProvider>
          <CartProvider>
          <WishlistProvider>
            {IS_DEMO && <DemoBanner />}
            <Navbar />
            <CartDrawer />
            <ChatWidget />
            <PageTransition>
              <main className="flex-1">{children}</main>
              <Footer />
            </PageTransition>
          </WishlistProvider>
          </CartProvider>
        </ToastProvider>
        <Analytics />
      </body>
    </html>
  );
}
