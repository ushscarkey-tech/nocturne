import Link from "next/link";
import { Icon } from "@/components/ui/Icon";

export function Back({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className="group -ml-1.5 mb-4 inline-flex h-11 items-center gap-1 text-paper-dim transition-colors hover:text-lamp">
      <Icon name="back" size={20} className="transition-transform duration-300 group-hover:-translate-x-1" />
      {children}
    </Link>
  );
}
