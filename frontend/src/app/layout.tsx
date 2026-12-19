import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";
import "./responsive.css";

const description =
  "Connect your own IPFS node, pin files and manage encrypted backups in OrbitCID.";
const card = {
  url: "/brand/social-card.png",
  width: 1200,
  height: 630,
  type: "image/png",
  alt: "OrbitCID | Self-hosted IPFS. Your files. Your orbit.",
};

export const metadata: Metadata = {
  metadataBase: new URL(process.env.BETTER_AUTH_URL || "http://localhost:3000"),
  icons: {
    icon: { url: "/brand/favicon.png", sizes: "64x64", type: "image/png" },
    apple: { url: "/brand/apple-icon.png", sizes: "180x180", type: "image/png" },
  },
  title: { default: "OrbitCID | Self-hosted IPFS", template: "%s | OrbitCID" },
  description,
  openGraph: {
    url: "./",
    type: "website",
    siteName: "OrbitCID",
    title: "OrbitCID | Self-hosted IPFS",
    description,
    images: [card],
  },
  twitter: {
    card: "summary_large_image",
    title: "OrbitCID | Self-hosted IPFS",
    description,
    images: [card],
  },
  robots: { index: true, follow: true },
};
export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#f7f6f2",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#content">
          Skip to content
        </a>
        <SiteHeader />
        <div id="content">{children}</div>
        <footer className="site-footer">
          <span>© 2026 Md. Rakib • made with love and passion.</span>
          <nav aria-label="Legal">
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
          </nav>
        </footer>
      </body>
    </html>
  );
}
