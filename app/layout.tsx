import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "RH PRO | LUXURY FOR WOMEN",
  description: "Gestão de Recursos Humanos e Departamento Pessoal"
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}