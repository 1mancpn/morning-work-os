export default function RulesLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-card px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-2xl">{children}</div>
    </div>
  );
}
