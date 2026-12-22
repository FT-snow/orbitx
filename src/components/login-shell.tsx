import Image, { type StaticImageData } from "next/image";
import Link from "next/link";

export default function LoginShell({
  image,
  alt,
  title,
  lead,
  children,
}: {
  image: StaticImageData;
  alt: string;
  title: string;
  lead: string;
  children: React.ReactNode;
}) {
  return (
    <main className="grid min-h-svh lg:grid-cols-2">
      <div className="flex flex-col px-5 py-4 md:px-8">
        <Link href="/" className="font-display self-start py-2 text-3xl hover:text-flux">OrbitX</Link>
        <div className="my-auto w-full max-w-md py-12">
          <h1 className="font-display text-6xl md:text-7xl">{title}</h1>
          <p className="mt-4 text-lg">{lead}</p>
          <div className="mt-8">{children}</div>
        </div>
      </div>
      <div className="relative hidden overflow-hidden lg:block">
        <Image src={image} alt={alt} fill priority sizes="50vw" className="drift object-cover" />
      </div>
    </main>
  );
}

export function LoginField({ label, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="font-medium">{label}</span>
      <input {...props} required spellCheck={false} className="field mt-2 w-full px-4 py-3 text-lg" />
    </label>
  );
}
