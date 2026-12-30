import { notFound } from 'next/navigation';
import { Home } from '../../components/site/home.tsx';
import { preloadFonts } from '../../components/site/fonts.ts';
import { pageMeta } from '../../components/site/meta.ts';
import { isLanguage, LANGUAGES } from '../../core/languages.ts';
import { pathOf, siteWords } from '../../text/site.ts';

type Props = { params: Promise<{ lang: string }> };
export const dynamicParams = false;
export const generateStaticParams = () =>
  LANGUAGES.filter((one) => one !== 'en').map((lang) => ({ lang }));

export const generateMetadata = async ({ params }: Props) => {
  const { lang } = await params;
  if (!isLanguage(lang)) return {};
  const s = siteWords(lang);
  return pageMeta(s('title'), s('lead'), pathOf(lang), lang);
};
export default async function Page({ params }: Props) {
  const { lang } = await params;
  if (!isLanguage(lang)) notFound();
  preloadFonts(lang);
  return <Home language={lang} />;
}
