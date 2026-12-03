// UTF-8 text at the contest limits for the four bounded prose fields.
// Use three-byte characters and the maximum number of feature entries from
// §2.1 to test an uncompressed payload, not merely a typical large catalogue.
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
    features: Array.from({ length: 16 }, (_, j) => ({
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

// Exercise every bounded list and text field together. Link labels and feature
// prose are representative lengths because the brief does not bound them.
const projectId = (index) => `project-${index + 1}`.padEnd(40, 'x')
export const denseCompleteCatalogue = {
  ...denseLatinCatalogue,
  company: {
    name: `Aster ${text(54)}`,
    tagline: `Café ${text(195)}`,
    about: text(1500),
    contact: { email: 'hello@example.test' },
    links: [{ kind: 'site', label: 'Website', url: 'https://example.test' }],
  },
  projects: denseLatinCatalogue.projects.map((project, index) => {
    const prefix = `${index + 1} `
    return {
      ...project,
      id: projectId(index),
      name: prefix + text(120 - prefix.length),
      status_note: text(120),
      category: 'Café',
      tags: Array.from({ length: 12 }, (_, j) => `${j + 1} ${text(6)}`),
      links: Array.from({ length: 12 }, (_, j) => ({
        kind: 'site',
        label: `Resource ${j + 1}`,
        url: `https://example.test/p${index + 1}/r${j + 1}`,
      })),
      highlights: Array.from({ length: 6 }, (_, j) => ({
        value: `${j + 1}.2 GB`,
        label: text(10),
      })),
      license: 'MIT',
      install: `tool install project-${index + 1}`,
      image: index === 0 ? 'images/soup-wall-mark.svg' : null,
      parent: index === 0 ? null : projectId(0),
      updated: '2026-11-29',
      featured: index === 0,
    }
  }),
}
