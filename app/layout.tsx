import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Trading Analytics | Powfolio", template: "%s | Trading Analytics" },
  description: "An independent trading journal for synchronized exchange data and performance analytics.",
  applicationName: "Powfolio Trading Analytics",
  robots: { index: false, follow: false }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" className="dark"><body>{children}</body></html>;
}
