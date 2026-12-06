import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import ServiceWorker from "@/components/ServiceWorker";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Lumen Studio · Proyección para iglesias",
  description:
    "Proyecta letras de alabanza en minutos: pega la letra, se divide sola en diapositivas y la controlas desde cualquier computadora.",
  appleWebApp: { capable: true, title: "Lumen", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = { themeColor: "#020617" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${geistSans.variable} h-full antialiased`}>
      <body className="min-h-full">
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
