import type { Metadata } from "next";
import "./globals.css";
import { CoffeeProvider } from "@/store/coffee-provider";
import { AppShell } from "@/components/layout/app-shell";

export const metadata: Metadata = {
  title: "Coffee LeBlanc — Open-Source Personal OS",
  description:
    "Versão web de código aberto do Coffee LeBlanc: Calling Card, Deadline (Vida Pessoal, Universidade, Finanças, Tempo) e Hideout (Estúdio de Conteúdo), 100% Local-First.",
  manifest: "/manifest.json",
  icons: {
    icon: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      data-pal="floresta"
      data-texto="m"
      data-anim="on"
      suppressHydrationWarning
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800&family=Pixelify+Sans:wght@500;600;700&display=swap"
        />
      </head>
      <body>
        <CoffeeProvider>
          <AppShell>{children}</AppShell>
        </CoffeeProvider>
      </body>
    </html>
  );
}
