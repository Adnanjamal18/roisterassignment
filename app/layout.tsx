import type { Metadata } from "next";
import { SidebarLayout } from "@/components/SidebarLayout";
import "./globals.css";

export const metadata: Metadata = {
  title: "roister — Lead List Qualification",
  description: "Automated lead qualification and data cleaning pipeline",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full font-sans">
        <SidebarLayout>{children}</SidebarLayout>
      </body>
    </html>
  );
}
