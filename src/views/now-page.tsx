import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { getPage } from "@/lib/content";
import { fill, formatDate } from "@/lib/format";
import { getDict, localePath, type Locale } from "@/lib/i18n";

export function NowPage({ locale }: { locale: Locale }) {
  const d = getDict(locale);
  const page = getPage(locale, "now");
  if (!page) notFound();

  return (
    <div className="wrap wrap--narrow">
      <PageHeader
        title={page.title}
        meta={page.date ? fill(d.footer.updated, { date: formatDate(page.date) }) : undefined}
        description={d.now.intro}
      />
      {page.isFallback ? (
        <aside className="fallback-note">
          <strong>{d.article.fallbackTitle}</strong>{" "}
          {d.article.fallbackBody}{" "}
          <Link href={localePath("zh", "/now")}>{d.article.fallbackLink}</Link>
        </aside>
      ) : null}
      <div
        className="prose"
        lang={page.isFallback ? "zh-CN" : undefined}
        dangerouslySetInnerHTML={{ __html: page.html }}
      />
    </div>
  );
}
