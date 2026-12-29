import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import { Header, HeaderFallback } from "@/components/header";
import { Footer } from "@/components/footer";
import { MobileBottomNav } from "@/components/mobile-bottom-nav";
import { StorefrontChrome } from "@/components/storefront-chrome";
import { CartProvider } from "@/lib/cart";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Accessories Shop | Uganda",
  description: "Accessories shop in Uganda - bags, watches, phone accessories, jewelry and more.",
};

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
          <StorefrontChrome
            header={
              <Suspense fallback={<HeaderFallback />}>
                <Header />
              </Suspense>
            }
            footer={<Suspense fallback={<footer className="border-t border-[#e7e1d8] bg-[#F5F0E8]"><div className="mx-auto max-w-6xl px-4 py-10 text-sm text-stone-500">Loading...</div></footer>}><Footer /></Suspense>}
            mobileNav={<MobileBottomNav />}
          >
            {children}
          </StorefrontChrome>
          </Suspense>
        </CartProvider>
      </body>
    </html>
  );
}
