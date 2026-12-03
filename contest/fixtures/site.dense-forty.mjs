// UTF-8 text at the contest limits for the four bounded prose fields.
// Keep all fields present and use three-byte characters to test an uncompressed payload.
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
    tagline: text(200),
    summary: text(600),
    description: text(6000),
    audience: text(300),
    features: Array.from({ length: 12 }, (_, j) => ({
      title: `研究方法 ${j + 1}`,
      text: text(150),
    })),
  })),
}

// A mostly CJK catalogue should not pay for a second complete Latin font face
// merely because one project has a few accented Latin letters in visible copy.
// Include accents in the immediately visible monospaced headline as well as
// a project name/summary and category/status note on the first released
// project, which remains near the top after status sorting.
export const denseLatinCatalogue = {
  ...denseCatalogue,
  company: { ...denseCatalogue.company, tagline: 'Café · 研究与开发工具' },
  projects: denseCatalogue.projects.map((project, index) =>
    index === 0
      ? {
          ...project,
          name: `${project.name} Café`,
          tagline: `Café ${text(195)}`,
          summary: `Résumé ${text(593)}`,
          category: 'Café',
          status_note: 'Version bêta',
        }
      : project,
  ),
}
