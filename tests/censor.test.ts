import test from "node:test";
import assert from "node:assert/strict";
import { renderMarkdown } from "../scripts/build-content.mjs";
import { regionScript } from "../src/lib/region-script";

function detectRegion(timeZone: string, languages: string[]): string {
  const root = { dataset: {} as Record<string, string> };
  const document = { documentElement: root };
  const navigator = { language: languages[0] || "", languages };
  const Intl = {
    DateTimeFormat: () => ({ resolvedOptions: () => ({ timeZone }) }),
  };
  new Function("document", "navigator", "Intl", regionScript)(
    document,
    navigator,
    Intl,
  );
  return root.dataset.region;
}

test("censored blocks render a notice and keep their Markdown", async () => {
  const { html } = await renderMarkdown(
    "前文\n\n<censor>\n**秘密**\n</censor>\n\n后文",
    "zh",
    { censor: true },
  );
  assert.match(html, /class="censor"/);
  assert.match(html, /此内容在您所在地区不可见。/);
  assert.match(html, /<strong>秘密<\/strong>/);
  assert.match(html, /class="censor__body"/);
});

test("censored headings stay out of the table of contents", async () => {
  const { toc } = await renderMarkdown(
    "## 可见\n\n<censor>\n## 秘密标题\n</censor>\n\n## 结尾",
    "zh",
    { censor: true },
  );
  assert.deepEqual(
    toc.map((item: { text: string }) => item.text),
    ["可见", "结尾"],
  );
});

test("censor tags inside fenced code are left alone", async () => {
  const { html } = await renderMarkdown(
    "```md\n<censor>\nsecret\n</censor>\n```",
    "zh",
    { censor: true },
  );
  assert.doesNotMatch(html, /class="censor"/);
});

test("word counts and plain text skip censored content", async () => {
  const hidden = await renderMarkdown(
    "可见\n\n<censor>\n很多很多秘密内容\n</censor>",
    "zh",
    { censor: true },
  );
  const plain = await renderMarkdown("可见", "zh", { censor: true });
  assert.equal(hidden.words, plain.words);
  assert.equal(hidden.plain, "可见");
});

test("multiple censored blocks are each wrapped", async () => {
  const { html } = await renderMarkdown(
    "<censor>\n一\n</censor>\n\n<censor>\n二\n</censor>",
    "zh",
    { censor: true },
  );
  assert.equal((html.match(/class="censor"/g) || []).length, 2);
});

test("an unclosed censor block covers the rest of the document", async () => {
  const { html } = await renderMarkdown(
    "<censor>\n秘密\n\n更多秘密",
    "zh",
    { censor: true },
  );
  assert.match(html, /class="censor"/);
  assert.match(html, /更多秘密/);
});

test("pages do not transform censor tags", async () => {
  const { html } = await renderMarkdown("<censor>\nsecret\n</censor>", "zh");
  assert.doesNotMatch(html, /class="censor"/);
});

test("inline censor tags are not transformed", async () => {
  const { html } = await renderMarkdown(
    "a <censor>secret</censor> b",
    "zh",
    { censor: true },
  );
  assert.doesNotMatch(html, /class="censor"/);
});

test("mainland timezones and zh-CN both mark the visitor as mainland", () => {
  assert.equal(detectRegion("Asia/Shanghai", ["en-US"]), "cn");
  assert.equal(detectRegion("Asia/Urumqi", ["en-US"]), "cn");
  assert.equal(detectRegion("America/New_York", ["zh-CN"]), "cn");
  assert.equal(detectRegion("America/New_York", ["en-US", "zh-Hans-CN"]), "cn");
});

test("visitors outside mainland China are marked as international", () => {
  assert.equal(detectRegion("America/New_York", ["en-US"]), "intl");
  assert.equal(detectRegion("Asia/Tokyo", ["ja-JP"]), "intl");
  assert.equal(detectRegion("Asia/Hong_Kong", ["zh-HK"]), "intl");
});
