import type { Metadata, Viewport } from "next";
import { getStoreSettings } from "@/lib/settings";
import { Inter, Playfair_Display, Cormorant_Garamond } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import { Header, HeaderFallback } from "@/components/header";
import { Footer } from "@/components/footer";
import { MobileBottomNav } from "@/components/mobile-bottom-nav";
import { StorefrontTopChrome, StorefrontBottomChrome } from "@/components/storefront-chrome";
import { CartProvider } from "@/lib/cart";
import { WishlistProvider } from "@/components/wishlist-button";
import { ServiceWorkerRegister } from "@/components/service-worker-register";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
});

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["500", "600"],
});

export const viewport: Viewport = {
  themeColor: "#0D0C0A",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export async function generateMetadata(): Promise<Metadata> {
  const fallback: Metadata = {
    title: "Accessories Shop | Uganda",
    description: "Accessories shop in Uganda - bags, watches, phone accessories, jewelry and more.",
    manifest: "/manifest.webmanifest",
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: "Accessories Shop",
    },
    icons: {
      icon: [
        { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
      apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    },
  };
  try {
    const settings = await getStoreSettings();
    const title = settings.metaTitle?.trim() || settings.storeName || fallback.title as string;
    const description = settings.metaDescription?.trim() || fallback.description as string;
    return {
      title,
      description,
      manifest: "/manifest.webmanifest",
      appleWebApp: {
        capable: true,
        statusBarStyle: "default",
        title: settings.storeName || "Accessories Shop",
      },
      icons: {
        icon: [
          { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
        ],
        apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
      },
      openGraph: {
        title,
        description,
        images: settings.ogImageUrl ? [{ url: settings.ogImageUrl }] : undefined,
      },
    };
  } catch {
    return fallback;
  }
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${playfair.variable} ${cormorant.variable} h-full antialiased`}
    >
      <body suppressHydrationWarning className="flex min-h-full max-w-full flex-col overflow-x-clip bg-[#FAF7F2] text-[#1a1612]">
        <CartProvider>
          <WishlistProvider>
          <Suspense fallback={null}>
            <StorefrontTopChrome header={<Suspense fallback={<HeaderFallback />}><Header /></Suspense>} />
          </Suspense>
          <main className="flex min-w-0 max-w-full flex-1 flex-col overflow-x-clip pb-20 md:pb-0">{children}</main>
          <Suspense fallback={null}>
            <StorefrontBottomChrome
              footer={<Suspense fallback={<footer className="border-t border-[#e7e1d8] bg-[#F5F0E8]"><div className="mx-auto max-w-6xl px-4 py-10 text-sm text-stone-500">Loading...</div></footer>}><Footer /></Suspense>}
              mobileNav={<MobileBottomNav />}

            />
          </Suspense>
          </WishlistProvider>
        </CartProvider>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
