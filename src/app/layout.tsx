// public: the root shell; renders no data
import './assetline.css';

export const metadata = { title: 'assetline' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
