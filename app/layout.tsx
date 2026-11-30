import type { Metadata, Viewport } from "next";
import { Fraunces, Geist } from "next/font/google";
import "./globals.css";
import PwaClient from "@/components/PwaClient";
import { BG } from "@/lib/theme";
import splashDevices from "@/lib/splash-devices.json";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
});
const serif = Fraunces({
  subsets: ["latin"],
  variable: "--font-serif",
  weight: "variable",
  axes: ["SOFT", "opsz"],
  style: ["normal", "italic"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "BagiBareng",
  description:
    "Snap the receipt, AI sorts it out, everyone pays exactly their share. No cap.",
  applicationName: "BagiBareng",
  appleWebApp: {
    capable: true,
    title: "BagiBareng",
    statusBarStyle: "default",
    // iOS launch screens (scripts/splash.mjs) — first frame of the animated splash
    startupImage: splashDevices.map((d) => ({
      url: `/splash/${d.w}x${d.h}@${d.dpr}x.png`,
      media: `(device-width: ${d.w}px) and (device-height: ${d.h}px) and (-webkit-device-pixel-ratio: ${d.dpr}) and (orientation: portrait)`,
    })),
  },
  formatDetection: { telephone: false },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/pwa-64x64.png", type: "image/png", sizes: "64x64" },
    ],
    apple: "/apple-touch-icon-180x180.png",
  },
  other: { "mobile-web-app-capable": "yes" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: BG,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${geist.variable} ${serif.variable}`}>
      <body className="antialiased">
        <PwaClient />
        {children}
      </body>
    </html>
  );
}
