import type { Metadata } from "next";
import { getStoreSettings } from "@/lib/settings";
import { Inter, Playfair_Display } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import { Header, HeaderFallback } from "@/components/header";
import { Footer } from "@/components/footer";
import { MobileBottomNav } from "@/components/mobile-bottom-nav";
import { StorefrontTopChrome, StorefrontBottomChrome } from "@/components/storefront-chrome";
import { CartProvider } from "@/lib/cart";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const fallback: Metadata = {
    title: "Accessories Shop | Uganda",
    description: "Accessories shop in Uganda - bags, watches, phone accessories, jewelry and more.",
  };
  try {
    const settings = await getStoreSettings();
    const title = settings.metaTitle?.trim() || settings.storeName || fallback.title as string;
    const description = settings.metaDescription?.trim() || fallback.description as string;
    return {
      title,
      description,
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
      className={`${inter.variable} ${playfair.variable} h-full antialiased`}
    >
      <body suppressHydrationWarning className="flex min-h-full flex-col bg-[#FAF7F2] text-[#1a1612]">
        <CartProvider>
          <Suspense fallback={null}>
            <StorefrontTopChrome header={<Suspense fallback={<HeaderFallback />}><Header /></Suspense>} />
          </Suspense>
          <main className="flex flex-1 flex-col pb-20 md:pb-0">{children}</main>
          <Suspense fallback={null}>
            <StorefrontBottomChrome
              footer={<Suspense fallback={<footer className="border-t border-[#e7e1d8] bg-[#F5F0E8]"><div className="mx-auto max-w-6xl px-4 py-10 text-sm text-stone-500">Loading...</div></footer>}><Footer /></Suspense>}
              mobileNav={<MobileBottomNav />}

            />
          </Suspense>
        </CartProvider>
      </body>
    </html>
  );
}
