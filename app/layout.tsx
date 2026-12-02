import "./globals.css";
import AuthGuard from "@/components/AuthGuard";
import PresenceProvider from "@/components/PresenceProvider";
import NetworkStatusIndicator from "@/components/NetworkStatusIndicator";
import SentinelAlertCapsule from "@/components/SentinelAlertCapsule";
import AppShell from "@/components/AppShell";

import type { Metadata, Viewport } from "next";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FBF9F4" },
    { media: "(prefers-color-scheme: dark)", color: "#0D0F1F" },
  ],
};

export const metadata: Metadata = {
  title: {
    default: "Enway 考研英语 · 历年真题沉浸式研习系统",
    template: "%s | Enway 考研英语",
  },
  description:
    "面向全国硕士研究生统一招生考试英语（英语一 / 英语二）的权威专业级历年真题研习、分栏双读、全真限时模考与官方黄皮书精解平台",
  keywords: ["考研英语", "考研英语一", "考研英语二", "考研真题", "真题模考", "在线刷题", "黄皮书精解", "智能错题本"],
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "考研英语",
  },
  icons: {
    icon: "/icon.svg",
    apple: "/icon.svg",
  },
  openGraph: {
    title: "Enway 考研英语 · 历年真题沉浸式研习系统",
    description: "全国硕士研究生统一招生考试英语（英语一 / 英语二）权威历年真题研习与全真模考系统",
    siteName: "Enway 考研英语",
    locale: "zh_CN",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var p=(window.location&&window.location.pathname)||'';var isLogin=p==='/login'||p.indexOf('/login/')===0;var sysDark=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches;var t=isLogin?(sysDark?'dark':'light'):(localStorage.getItem('enway_theme')||(sysDark?'dark':'light'));if(t==='dark'){document.documentElement.classList.add('dark');}else{document.documentElement.classList.remove('dark');}if(isLogin){document.documentElement.dataset.themeColor='emerald';}else{var c=localStorage.getItem('enway_theme_color');if(c==='violet'){delete document.documentElement.dataset.themeColor;}else if(c==='emerald'||c==='ocean'||c==='rose'||c==='amber'){document.documentElement.dataset.themeColor=c;}else{document.documentElement.dataset.themeColor='emerald';}}var m=localStorage.getItem('enway_motion');if(m!=='full'&&m!=='lite'&&m!=='off'){if(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches){m='off';}else{var hc=navigator.hardwareConcurrency||8;var dm=navigator.deviceMemory||8;m=(hc<=4||dm<=4)?'lite':'full';}}document.documentElement.dataset.motion=m;if(localStorage.getItem('enway_last_user_id')){document.documentElement.dataset.authHint='1';}}catch(e){}if(typeof window!=='undefined'){var handleChunkErr=function(m){if(!m)return;if(m.indexOf('Loading chunk')!==-1||m.indexOf('Failed to fetch dynamically imported module')!==-1){var l=0;try{l=Number(sessionStorage.getItem('enway_chunk_reload_ts')||'0');}catch(e){}if(Date.now()-l>8000){try{sessionStorage.setItem('enway_chunk_reload_ts',String(Date.now()));}catch(e){}window.location.reload();}}};window.addEventListener('error',function(e){handleChunkErr((e&&e.message)?e.message:'');});window.addEventListener('unhandledrejection',function(e){handleChunkErr((e&&e.reason)?(e.reason.message||String(e.reason)):'');});}})();`,
          }}
        />
      </head>
      <body className="min-h-screen bg-bg text-fg flex flex-col antialiased selection:bg-primary-soft selection:text-primary-soft-fg">
        <NetworkStatusIndicator />
        <SentinelAlertCapsule />
        <AuthGuard>
          <PresenceProvider>
            <AppShell>{children}</AppShell>
          </PresenceProvider>
        </AuthGuard>
      </body>
    </html>
  );
}
