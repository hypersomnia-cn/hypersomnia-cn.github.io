import type { Scale } from '../../src/lib/schema';

const localized = (zh: string, en = zh) => ({ zh, en });

export const fixtureScale: Scale = {
  schemaVersion: 1,
  id: 'fixture',
  abbreviation: 'TEST',
  title: localized('测试量表', 'Test questionnaire'),
  itemCount: 1,
  description: localized('参见[[wiki:fixture-article|测试文章]]。', 'Test description.'),
  instructions: localized('选择答案', 'Choose an answer'),
  recall: localized('今天', 'Today'),
  duration: localized('一分钟', 'One minute'),
  contentVersion: '1.0.0',
  scoringVersion: '1.0.0',
  sourceVersion: 'fixture',
  calculator: 'sum',
  range: [0, 1],
  scoreLabel: localized('总分', 'Total'),
  disclaimer: localized('测试说明', 'Test notice'),
  interpretationNote: localized('测试解释', 'Test interpretation'),
  sources: [
    { title: localized('测试来源', 'Test source'), url: 'https://references.example.test/source' },
  ],
  sections: [
    {
      id: 'main',
      title: localized('测试问题', 'Test question'),
      questions: [
        {
          id: 'q1',
          label: localized('问题', 'Question'),
          type: 'choice',
          required: true,
          scored: true,
          options: [
            { id: '0', label: localized('否', 'No'), score: 0 },
            { id: '1', label: localized('是', 'Yes'), score: 1 },
          ],
        },
      ],
    },
  ],
  bands: [
    {
      id: 'all',
      min: 0,
      max: 1,
      title: localized('结果', 'Result'),
      explanation: localized('解释', 'Explanation'),
      advice: localized('建议', 'Advice'),
    },
  ],
};

export const fixtureArticleBody = `## 测试章节

第一条引用[^first]，再次引用[^first]，第二条引用[^second]。

| 项目 | 说明 |
| --- | --- |
| 测试项目 | 用于检查窄屏表格布局与滚动行为的固定说明文本 |

## 参考文献

以下来源用于测试。

[^first]: [第一来源](https://references.example.test/first)
[^second]: [第二来源](https://references.example.test/second)
`;

export const fixtureArticles = [
  { id: 'fixture-article', title: '测试文章', language: 'zh-CN', body: fixtureArticleBody },
  {
    id: 'english-only',
    title: 'English fixture',
    language: 'en',
    body: '## Details\n\nEnglish content.',
  },
  {
    id: 'unpublished',
    title: 'Unpublished fixture',
    language: 'zh-CN',
    status: 'draft',
    body: 'Draft.',
  },
];
