import Image from "next/image";

export default function Logo({ className = "h-8 w-auto" }: { className?: string }) {
  return <Image src="/logo.png" alt="Bharat Voice logo" width={480} height={228} unoptimized priority className={className} />;
}
