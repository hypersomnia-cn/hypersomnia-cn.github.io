import fs from 'node:fs';
import { readScales } from '../src/lib/content';
const escape = (s: string) => s.replaceAll('|', '\\|').replaceAll('\n', ' ');
let text =
  '# 中英内容校对表\n\n由 YAML 自动生成。请修改 内容仓库 scales/*.yaml 后重新运行 pnpm review:content，不要只修改此文档。\n\n';
for (const s of readScales()) {
  const bilingual = (label: string, value: { zh: string; en: string }) =>
    `### ${label}\n\n${value.zh}\n\n${value.en}\n\n`;
  text += `## ${s.abbreviation}\n\n来源版本：${s.sourceVersion}；内容 ${s.contentVersion}；计分 ${s.scoringVersion}。\n\n${s.sources.map((x) => `- [${x.title.zh}](${x.url})`).join('\n')}\n\n| ID | 中文 | English | 分值 |\n| --- | --- | --- | --- |\n`;
  // Keep every patient-facing instruction in the review, including optional help.
  const fields = [
    ['标题', s.title],
    ['简介', s.description],
    ['填写说明', s.instructions],
    ['回顾范围', s.recall],
    ['填写时间', s.duration],
    ['分数名称', s.scoreLabel],
    ['结果解释', s.interpretationNote],
    ['自评说明', s.disclaimer],
  ] as const;
  for (const section of s.sections) {
    text += `| ${section.id} 标题 | ${escape(section.title.zh)} | ${escape(section.title.en)} | — |\n`;
    if (section.description)
      text += `| ${section.id} 说明 | ${escape(section.description.zh)} | ${escape(section.description.en)} | — |\n`;
    for (const q of section.questions) {
      text += `| ${q.id} | ${escape(q.label.zh)} | ${escape(q.label.en)} | ${q.scored ? '计分' : '不计分'} |\n`;
      if (q.help) text += `| ${q.id} 提示 | ${escape(q.help.zh)} | ${escape(q.help.en)} | — |\n`;
      for (const o of q.options ?? [])
        text += `| ${q.id}.${o.id} | ${escape(o.label.zh)} | ${escape(o.label.en)} | ${o.score} |\n`;
    }
  }
  text += '\n';
  for (const [label, value] of fields) text += bilingual(label, value);
  for (const b of s.bands)
    text += `### ${b.id} (${b.min}–${b.max})\n\n${b.title.zh} / ${b.title.en}\n\n${b.explanation.zh}\n\n${b.explanation.en}\n\n建议：${b.advice.zh}\n\n${b.advice.en}\n\n`;
}
fs.mkdirSync('.local/development', { recursive: true });
fs.writeFileSync('.local/development/content-review.md', text);
