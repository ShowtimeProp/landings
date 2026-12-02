import { headers } from 'next/headers';
import Link from 'next/link';
import PortfolioPropertyCard from '@/components/PortfolioPropertyCard';
import { fetchUnavailableProperty, PROPERTY_PATH_HEADER } from '@/lib/unavailable-property';

export default async function PropertyNotFound() {
  const requestHeaders = await headers();
  const result = await fetchUnavailableProperty(requestHeaders.get(PROPERTY_PATH_HEADER) || '');
  if (!result) return <main className="mx-auto max-w-3xl px-5 py-20 text-zinc-900"><h1 className="text-3xl font-semibold">No encontramos esta propiedad</h1><p className="mt-4 text-zinc-600">Revisá el enlace que recibiste.</p></main>;
  const { data, theme } = result;
  const light = theme === 'light';
  const focus = light ? 'focus-visible:outline-cyan-700' : 'focus-visible:outline-cyan-300';
  const text = light ? 'text-zinc-900' : 'text-zinc-100';
  const muted = light ? 'text-zinc-600' : 'text-zinc-300';
  const portfolio = new URL(data.portfolio_url, 'http://landings.invalid');
  portfolio.searchParams.set('theme', theme);
  const href = portfolio.hostname === 'landings.invalid' ? portfolio.pathname + portfolio.search : portfolio.href;
  return <div className={`min-h-screen ${light ? 'bg-zinc-50' : theme === 'soft' ? 'bg-slate-900' : 'bg-[#07090d]'} ${text}`}>
    <header className={`border-b ${light ? 'border-zinc-200 bg-white' : 'border-white/10'}`}>
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-5 py-5">
        {/* eslint-disable-next-line @next/next/no-img-element -- Logo remoto de la inmobiliaria; mismo criterio que el portfolio. */}
        {data.tenant.logo_url ? <img src={data.tenant.logo_url} alt="" width={48} height={48} className="size-12 shrink-0 rounded-full object-cover" /> : <span aria-hidden="true" className="flex size-12 items-center justify-center rounded-full bg-cyan-100 text-xl font-semibold text-cyan-950">{data.tenant.name.slice(0, 1)}</span>}
        <Link href={href} className={`min-w-0 break-words rounded-sm text-lg font-semibold focus-visible:outline-2 focus-visible:outline-offset-4 ${focus}`}>{data.tenant.name}</Link>
      </div>
    </header>
    <main className="mx-auto max-w-6xl px-5 py-12 sm:py-16">
      <section className="max-w-2xl">
        <h1 className="break-words text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">Esta propiedad ya no está disponible</h1>
        <p className={`mt-4 text-base leading-relaxed ${muted}`}>Podés seguir buscando en el portfolio de {data.tenant.name}.</p>
        <Link href={href} className={`mt-7 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-cyan-300 px-5 py-3 font-semibold text-zinc-950 hover:bg-cyan-200 focus-visible:outline-2 focus-visible:outline-offset-4 sm:w-auto ${focus}`}>Ver propiedades disponibles</Link>
      </section>
      {data.similar_properties.length > 0 && <section aria-label="Otras propiedades disponibles" className="mt-14">
        <h2 className="mb-5 text-xl font-semibold">Otras propiedades disponibles</h2>
        <div className={`grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 [&_.justify-between]:flex-wrap [&_.justify-between]:gap-3 ${light ? '[&_.text-cyan-200]:text-cyan-800 [&_.group:hover_.text-cyan-200]:text-cyan-900' : ''}`}>{data.similar_properties.map(item => <PortfolioPropertyCard key={item.id} tenantSlug={data.tenant.slug} item={item} theme={theme} isLight={light}
          cardClass={light ? 'border-zinc-200 bg-white' : 'border-white/10 bg-zinc-900/70'} titleTextClass={text}
          badgeBaseClass={light ? 'border-zinc-200 bg-zinc-100 text-zinc-700' : 'border-white/15 bg-white/5 text-zinc-200'} propertyType={null} operationType={null} />)}</div>
      </section>}
    </main>
  </div>;
}
