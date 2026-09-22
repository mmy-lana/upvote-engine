import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'LaunchTally - Discover and Upvote Next-Gen Products',
  description: 'Curated daily showcase of innovative tools, apps, and platforms with an optimistic upvote engine.',
};

export default function RootLayout({
  children,
  modal,
}: {
  children: React.ReactNode;
  modal: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#FBFBFB] dark:bg-[#0D1117] text-[#121826] dark:text-[#F0F6FC]">
        {children}
        {modal}
      </body>
    </html>
  );
}
