import { useLocale } from './locale'
import { PixelIcon } from '../../src/soup/PixelIcon'
import { SoupBowl } from '../../src/soup/SoupBowl'
import { communityIcon } from './community-icons'
import { CommunityIcon } from './CommunityIcon'
import { safeHref } from './model'
import type { Company } from './model'
import type { Person, TeamShowcaseData } from './showcase-data'
import './BowlArtwork.css'
import './CompanyPeople.css'
import { AboutAscii } from './AboutEditorial'

function PersonCard({
  person,
  group,
}: {
  person: Person
  group: 'founder' | 'contributor'
}) {
  const { tr, language } = useLocale()
  const initials = person.name
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
  const github = person.links.find((link) => link.label === 'GitHub')
  if (group === 'contributor' && github && person.commits !== undefined)
    return (
      <a
        className="team-person team-ranked-contributor"
        data-group={group}
        data-commits={person.commits}
        href={github.url}
        target="_blank"
        rel="noopener noreferrer"
      >
        <span className="team-contributor-account">
          <CommunityIcon name="github" size={18} />
          <strong dir="ltr">@{person.name}</strong>
        </span>
        <span className="team-commit-total">
          {person.commits.toLocaleString(language)}
          <span className="team-commit-label"> {tr('Commits')}</span>
        </span>
      </a>
    )
  return (
    <article className="team-person" data-group={group}>
      <div className="team-person-body">
        <div className="team-identity">
          {person.avatar ? (
            <img
              className="team-avatar"
              src={`./images/team/${person.avatar}.webp`}
              width={96}
              height={96}
              alt=""
              loading="lazy"
              decoding="async"
            />
          ) : (
            <span className="team-avatar team-monogram" aria-hidden="true">
              {initials}
            </span>
          )}
          <div>
            <h3>{person.name}</h3>
            <p className="team-role">{tr(person.role)}</p>
          </div>
        </div>
        {person.note && <p className="team-person-note">{tr(person.note)}</p>}
      </div>
      <div className="team-person-links">
        <div className="team-socials">
          {person.links.map((link) => (
            <a
              key={link.url}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${person.name} on ${link.label}`}
              title={link.label}
            >
              <CommunityIcon name={communityIcon(link.url)} size={20} />
            </a>
          ))}
        </div>
        {github ? (
          <span className="team-handle">@{github.url.split('/').at(-1)}</span>
        ) : null}
      </div>
    </article>
  )
}

export function SoupTeam({
  team,
  companyName,
}: {
  team: TeamShowcaseData
  companyName: string
}) {
  const { tr, language, copy } = useLocale()
  const ranked =
    team.contributors.length > 0 &&
    team.contributorsSource &&
    team.contributors.every((person) => person.commits !== undefined)
  const [beforeDate, afterDate] = copy.contributorSnapshot.split('{date}')
  return (
    <section
      className="company-team"
      lang={language}
      id="about-team"
      aria-labelledby="team-title"
    >
      <header className="team-heading">
        <p className="eyebrow">
          {language === 'en'
            ? `${companyName} team`
            : `${companyName} · ${tr('Team')}`}
        </p>
        <h2 id="team-title" tabIndex={-1}>
          {tr('Meet the team')}
          <span className="heading-dot">.</span>
        </h2>
        {team.description && <p>{tr(team.description)}</p>}
      </header>
      <div className="team-group-label">
        <h3>{tr('Founders')}</h3>
      </div>
      <div className="team-grid team-founders">
        {team.founders.map((person) => (
          <PersonCard key={person.name} person={person} group="founder" />
        ))}
      </div>
      <div className="team-group-label team-ranking-heading">
        <h3>
          {ranked
            ? copy.contributorTop.replace(
                '{count}',
                team.contributors.length.toLocaleString(language),
              )
            : tr('Contributors')}
        </h3>
        <div className="team-ranking-meta">
          {ranked && team.contributorsRetrieved && (
            <span className="team-ranking-asof">
              {beforeDate}
              <time
                className="team-ranking-date"
                dateTime={team.contributorsRetrieved}
              >
                {new Intl.DateTimeFormat(language, {
                  dateStyle: 'medium',
                  timeZone: 'UTC',
                }).format(new Date(team.contributorsRetrieved))}
              </time>
              {afterDate}
            </span>
          )}
          {team.contributorsSource && (
            <a
              className="text-link team-contributor-source"
              href={team.contributorsSource}
              target="_blank"
              rel="noopener noreferrer"
              dir="auto"
            >
              {tr('Ranked by Soup CLI commits')}
              <PixelIcon name="arrowUpRight" size={14} />
            </a>
          )}
        </div>
      </div>
      <div className="team-grid team-contributors">
        {team.contributors.map((person) => (
          <PersonCard key={person.name} person={person} group="contributor" />
        ))}
      </div>
    </section>
  )
}

function JoinArtwork() {
  return (
    <div className="join-art" aria-hidden="true">
      <AboutAscii kind="join" className="join-ascii" />
      <div className="join-bowl">
        <SoupBowl />
      </div>
    </div>
  )
}

export function SoupJoin({
  company,
  join,
}: {
  company: Company
  join: NonNullable<TeamShowcaseData['join']>
}) {
  const { tr, language } = useLocale()
  const emailHref = company.email
    ? safeHref(`mailto:${company.email}`)
    : undefined
  return (
    <section
      className="company-join"
      lang={language}
      aria-labelledby="join-title"
    >
      <div className="join-intro">
        <div>
          <p className="eyebrow">{tr('Open source')}</p>
          <h2 id="join-title">
            {tr(join.title)}
            <span className="heading-dot">.</span>
          </h2>
          <p>{tr(join.description)}</p>
        </div>
        <div className="join-actions">
          {emailHref && (
            <a className="button primary" href={emailHref}>
              {tr('Email us')} <PixelIcon name="arrowUpRight" />
            </a>
          )}
          {join.contributeUrl && safeHref(join.contributeUrl) && (
            <a
              className="button secondary"
              href={safeHref(join.contributeUrl)}
              target="_blank"
              rel="noopener noreferrer"
            >
              {tr('Contribute on GitHub')} <CommunityIcon name="github" />
            </a>
          )}
        </div>
      </div>
      <div className="join-details">
        <JoinArtwork />
      </div>
      {!!join.cardTitles?.length && (
        <div className="join-fit">
          <h3>{tr('Ways to contribute')}</h3>
          <ul>
            {join.cardTitles.map((title, i) => (
              <li key={title}>
                {tr(title)}
                {join.cardDescriptions?.[i] && (
                  <p>{tr(join.cardDescriptions[i])}</p>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
