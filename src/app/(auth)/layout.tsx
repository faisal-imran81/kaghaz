import Link from "next/link";
import { Sheet } from "@/components/ui/sheet";
import { siteConfig } from "@/config/site";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-12 outline-none"
    >
      <Link href="/" className="flex items-baseline gap-2 self-start">
        <span lang="ur" dir="rtl" className="font-urdu text-h3 leading-nastaliq">
          {siteConfig.nameUrdu}
        </span>
        <span className="font-serif text-lead">{siteConfig.name}</span>
      </Link>
      <Sheet perforated raised className="mt-6 px-6 pb-8 sm:px-8">
        {children}
      </Sheet>
    </main>
  );
}
