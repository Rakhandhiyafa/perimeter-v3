import "./globals.css";

export const metadata = {
  title: "Perimeter — Network Planner and Security Analysis",
  description:
    "Visual CIDR/VLSM subnet planning and web security analysis: security headers, TLS certificates, and DNS records with grade scoring.",
};

// Apply saved theme before first paint to avoid a flash of the wrong theme.
const themeScript = `try{if(localStorage.getItem('perimeter.theme')==='light')document.documentElement.classList.add('light')}catch(e){}`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen text-paper font-display antialiased">
        <div className="bg-scene" aria-hidden="true">
          <div className="bg-grid" />
          <div className="bg-sweep" />
          <span className="bg-pulse" />
          <span className="bg-pulse p2" />
          <span className="bg-pulse p3" />
        </div>
        {children}
      </body>
    </html>
  );
}
