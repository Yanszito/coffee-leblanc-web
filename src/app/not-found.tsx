import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-[60vh] grid place-items-center p-6">
      <div className="cl-card p-6 text-center max-w-sm flex flex-col gap-3">
        <div className="font-pixel text-4xl text-[var(--t-acc)]">404</div>
        <div className="font-pixel text-lg">Página não encontrada</div>
        <Link href="/" className="cl-btn cl-btn-primary text-xs self-center">
          Voltar ao Café
        </Link>
      </div>
    </div>
  );
}
