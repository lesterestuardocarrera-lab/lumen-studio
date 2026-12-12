import type { Metadata, Viewport } from "next";
import { Geist, Inter, Sora } from "next/font/google";
import "./globals.css";
import ServiceWorker from "@/components/ServiceWorker";

// Geist se usa en las diapositivas (letra «Moderna»); Inter y Sora son la marca.
const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const sora = Sora({ variable: "--font-sora", subsets: ["latin"], weight: ["400", "600", "700"] });

export const metadata: Metadata = {
  title: "Lumen Studio · Proyección para iglesias",
  description:
    "Proyecta letras de alabanza en minutos: pega la letra, se divide sola en diapositivas y la controlas desde cualquier computadora.",
  appleWebApp: { capable: true, title: "Lumen", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = { themeColor: "#0b1026" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${geistSans.variable} ${inter.variable} ${sora.variable} h-full antialiased`}>
      <body className="min-h-full">
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
