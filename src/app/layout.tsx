import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "族谱管理系统",
  description: "用于家族成员、关系和资料管理的内部后台系统",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
