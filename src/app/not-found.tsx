import Link from "next/link";
import { SiteNav } from "@/components/SiteNav";

export default function NotFound() {
  return (
    <>
      <SiteNav strategy="breakout" />
      <main className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-10">
        <h1 className="text-2xl font-semibold tracking-tight">Page not found</h1>
        <p className="text-sm text-muted">There is no page at this address.</p>
        <p>
          <Link href="/" className="text-sm underline underline-offset-4">
            Back to the dashboard
          </Link>
        </p>
      </main>
    </>
  );
}
