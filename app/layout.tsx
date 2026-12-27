import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin"] });
const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Twiggy Genie",
  description: "Order food by chatting, with your diet and allergies respected.",
};

// Every page is drawn inside this layout.
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Set by the light and dark switch. Knowing it here means the page never
  // flashes the wrong colours first.
  const theme = (await cookies()).get("theme")?.value;
  return (
    <html
      lang="en"
      data-theme={theme}
      className={`${figtree.variable} ${bricolage.variable}`}
    >
      <body className="font-sans antialiased">
        <SiteHeader />
        {children}
      </body>
    </html>
  );
}
