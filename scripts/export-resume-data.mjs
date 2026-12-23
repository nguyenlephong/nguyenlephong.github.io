import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const projectRoot = path.resolve(scriptDir, '..')

const [{ experience }, { contact, education }, { email, social }, { projects }, { resume }] = await Promise.all([
  import(pathToFileURL(path.join(projectRoot, 'src/content/experience.ts'))),
  import(pathToFileURL(path.join(projectRoot, 'src/content/profile.ts'))),
  import(pathToFileURL(path.join(projectRoot, 'src/content/social.ts'))),
  import(pathToFileURL(path.join(projectRoot, 'src/content/projects.ts'))),
  import(pathToFileURL(path.join(projectRoot, 'src/content/resume.ts'))),
])

const messages = JSON.parse(
  await readFile(path.join(projectRoot, 'messages/en.json'), 'utf8'),
)

const decodeEntities = (value) =>
  value
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")

const toAscii = (value) =>
  value
    .replace(/[\u2010-\u2015]/g, ' - ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u2026/g, '...')
    .replace(/\u00a0/g, ' ')

const plainText = (value) =>
  toAscii(
    decodeEntities(
      value
        .replace(/<(?=\d)/g, '&lt;')
        .replace(/<[^>]+>/g, ''),
    ),
  )
    .replace(/\s+/g, ' ')
    .trim()

// Copy keeps <b> on the figure a skimmer needs; everything else is escaped for ReportLab markup.
const richText = (value) =>
  value
    .split(/(<\/?b>)/)
    .map((part) =>
      /^<\/?b>$/.test(part)
        ? part
        : toAscii(decodeEntities(part.replace(/<[^>]+>/g, '')))
            .replaceAll('&', '&amp;')
            .replaceAll('<', '&lt;'),
    )
    .join('')
    .replace(/\s+/g, ' ')
    .trim()

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const formatMonth = (ym) => {
  const [year, month] = ym.split('-').map(Number)
  return `${MONTHS[month - 1]} ${year}`
}
const links = (evidence = []) =>
  evidence.map((item) => ({ label: plainText(item.publisher), href: item.href }))

const point = ([figure, unit, how]) => ({ figure: plainText(figure), unit: plainText(unit), how: richText(how) })
const labelled = (rows) => rows.map(([label, text]) => ({ label: plainText(label), text: richText(text) }))

const copyOf = (id) => ({
  scope: richText(resume.roles[id].scope),
  points: resume.roles[id].points.map(point),
})

const period = (role) => `${formatMonth(role.start)} - ${role.end ? formatMonth(role.end) : 'Present'}`

const job = (id) => {
  const role = experience.find((item) => item.id === id)
  return {
    title: plainText(role.title),
    company: plainText(role.company),
    duration: period(role),
    technologies: role.techs.map(plainText),
    links: links(role.evidence && [role.evidence]),
    ...copyOf(id),
  }
}

const venture = (id, title, name) => {
  const project = projects.find((item) => item.name === name)
  return {
    title,
    company: plainText(project.name.split(' - ')[0]),
    duration: plainText(project.duration),
    technologies: project.technologies.map(plainText),
    links: links(project.evidence),
    ...copyOf(id),
  }
}

// The two first jobs share one line.
const firstRoles = experience.filter((role) => role.earlier)

const data = {
  name: 'Nguyen Le Phong',
  headline: plainText(resume.headline),
  openTo: plainText(messages.CTA.openTo),
  where: plainText(messages.CTA.where),
  contact: {
    phone: plainText(contact.phone),
    email: plainText(email),
    github: plainText(social.github),
    linkedin: plainText(social.linkedin),
    portfolio: 'https://nguyenlephong.github.io',
  },
  summary: richText(resume.summary),
  skills: labelled(resume.skills),
  experience: [
    job('zaloLead'),
    venture('bonbon', 'Co-founder', 'BonBon Mobility - VETC Mini App & Automotive Platform'),
    job('ndsvn'),
    venture('logiup', 'Tech Lead and system architect', 'LogiUP - Multi-tenant Logistics SaaS'),
  ],
  earlier: [
    ...['zaloSenior', 'primedata'].map((id) => {
      const role = experience.find((item) => item.id === id)
      return {
        company: plainText(role.company),
        title: plainText(role.title),
        duration: period(role),
        ...point(resume.earlier[id]),
      }
    }),
    {
      company: firstRoles.map((role) => plainText(role.company)).join(', '),
      title: '',
      duration: `${firstRoles.at(-1).start.slice(0, 4)} - ${firstRoles[0].end.slice(0, 4)}`,
      ...point(resume.earlier.first),
    },
  ],
  also: [
    ...labelled(resume.also),
    ...education.map((item) => ({
      label: 'Education',
      text: `${plainText(item.school)}, ${plainText(item.description.join(' '))} (${plainText(item.duration)})`,
    })),
  ],
}

process.stdout.write(JSON.stringify(data))
