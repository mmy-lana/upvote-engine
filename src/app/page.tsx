import React from 'react';
import Link from 'next/link';

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 border-b border-gray-200 dark:border-gray-800 bg-white/80 dark:bg-[#161B22]/80 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-[#FF6154] flex items-center justify-center text-white font-extrabold text-xl shadow-sm">
              P
            </div>
            <span className="font-extrabold text-xl tracking-tight text-gray-900 dark:text-white">
              LaunchTally
            </span>
          </div>
          <nav className="flex items-center gap-4">
            <Link
              href="/submit"
              className="inline-flex items-center justify-center px-4 py-2 rounded-lg text-sm font-semibold bg-[#FF6154] hover:bg-[#DE4F43] text-white transition-colors duration-150"
            >
              Submit Launch
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8">
        <div className="p-8 text-center rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-[#161B22] shadow-sm">
          <h1 className="text-3xl font-extrabold tracking-tight text-gray-900 dark:text-white sm:text-4xl">
            Welcome to LaunchTally
          </h1>
          <p className="mt-3 text-base text-gray-500 dark:text-gray-400 max-w-xl mx-auto">
            The community-driven upvoting and discovery feed. Foundation setup complete. Ready for component logic and hydration.
          </p>
        </div>
      </main>
    </div>
  );
}
