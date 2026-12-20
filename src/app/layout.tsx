import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Oooh_Baby } from "next/font/google";
import { Suspense } from "react";
import Script from "next/script";
import { Interactions } from "@/components/fx/interactions";
import "./globals.css";

/**
 * PP Agrandir is the brand typeface for everything: headlines, interface text and numbers.
 * The family ships only Regular and Italic, so both files cover the whole 400-700 range and the
 * browser never fakes a bold. Hierarchy comes from size and spacing instead.
 * Oooh Baby stays as the single script accent on the login page.
 */
const agrandir = localFont({
  src: [
    { path: "../fonts/PPAgrandir-Regular.otf", weight: "400 700", style: "normal" },
    { path: "../fonts/PPAgrandir-Italic.otf", weight: "400 700", style: "italic" },
  ],
  variable: "--font-agrandir",
  display: "swap",
});

const script = Oooh_Baby({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-script",
});

export const metadata: Metadata = {
  title: { default: "makehappn", template: "%s · makehappn" },
  description: "The operating system behind MakeHappn: from first inquiry to final applause.",
};

export const viewport: Viewport = {
  themeColor: "#000000",
  colorScheme: "dark",
};

const themeBoot = `(function(){try{var t=localStorage.getItem("mh-theme");if(t!=="light"&&t!=="dark")t="dark";var root=document.documentElement;root.dataset.theme=t;root.style.colorScheme=t;var color=t==="light"?"#ffffff":"#000000";var themeColor=document.querySelector('meta[name="theme-color"]');if(themeColor)themeColor.setAttribute("content",color);var scheme=document.querySelector('meta[name="color-scheme"]');if(scheme)scheme.setAttribute("content",t);}catch(e){document.documentElement.dataset.theme="dark";}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme="dark"
      suppressHydrationWarning
      className={`${agrandir.variable} ${script.variable}`}
    >
      <body>
        <Script id="mh-theme" strategy="beforeInteractive">
          {themeBoot}
        </Script>
        {children}
        <Suspense fallback={null}>
          <Interactions />
        </Suspense>
      </body>
    </html>
  );
}
