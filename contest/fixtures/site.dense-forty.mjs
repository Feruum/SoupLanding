// UTF-8 text within the contest field limits. The uncompressed JSON is 944,948 bytes.
const sentence =
  '这款工具帮助团队整理资料，了解项目进展，并用简单的图表核对每一条记录。'
const text = (length) =>
  sentence.repeat(Math.ceil(length / sentence.length)).slice(0, length)

export const denseCatalogue = {
  schema: 1,
  company: { name: 'Aster', tagline: '研究与开发工具' },
  projects: Array.from({ length: 40 }, (_, i) => ({
    id: `project-${i + 1}`,
    name: `研究工具 ${i + 1}`,
    status: 'released',
    tagline: text(90),
    summary: text(440),
    description: text(5200),
    audience: text(150),
    features: Array.from({ length: 12 }, (_, j) => ({
      title: `研究方法 ${j + 1}`,
      text: text(150),
    })),
  })),
}
