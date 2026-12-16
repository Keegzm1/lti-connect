import "./globals.css";
export const metadata = {
  title: "LTI Connect V0.2 | Leisure Travel International",
  referrer: "no-referrer",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
