import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[70svh] max-w-[1600px] flex-col items-start justify-center px-5 pt-28 md:px-10">
      <p className="text-xs tracking-[0.22em] text-ink-soft uppercase">404</p>
      <h1 className="mt-3 font-display text-[clamp(3rem,8vw,7rem)] leading-[0.9]">Nobody&apos;s standing here.</h1>
      <p className="mt-6 max-w-md text-ink-soft">That page doesn&apos;t exist, or the piece has left the lineup.</p>
      <Link
        href="/"
        className="mt-10 rounded-full bg-ink px-6 py-3 text-sm font-medium text-paper transition-colors hover:bg-ink/85"
      >
        Back to the lineup
      </Link>
    </div>
  );
}
