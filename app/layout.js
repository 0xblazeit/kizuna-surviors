import localFont from "next/font/local";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { Providers } from "@/providers";
import AnimateBackground from "./components/AnimateBackground";
import Footer from "./components/Footer";
import Navbar from "./components/Navbar";

const vt323 = localFont({
  src: "./fonts/VT323-Regular.ttf",
  variable: "--font-vt323",
  weight: "400",
});

export const metadata = {
  title: "ShapeCraft Survivors",
  description: "2D top-down survival shooter with on-chain Shape L2 weapon boosts and global leaderboard.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark">
      <body className={`${vt323.variable} antialiased min-h-screen bg-black text-white`}>
        <Providers>
          <AnimateBackground />
          <Navbar />
          <div className="pb-16">{children}</div>
          <Toaster />
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
