import { useLocale } from './locale'
import { PixelIcon } from '../../src/soup/PixelIcon'
import { communityIcon } from './community-icons'
import { CommunityIcon } from './CommunityIcon'
import { safeHref } from './model'
import type { Company } from './model'
import type { Person, TeamShowcaseData } from './showcase-data'
import './CompanyPeople.css'
import { AboutAscii } from './AboutEditorial'

function PersonCard({
  person,
  group,
}: {
  person: Person
  group: 'founder' | 'contributor'
}) {
  const { tr } = useLocale()
  const initials = person.name
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
  const github = person.links.find((link) => link.label === 'GitHub')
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
        <p className="team-person-note">{tr(person.note)}</p>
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
  const { tr, language } = useLocale()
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
      <div className="team-group-label">
        <h3>{tr('Contributors')}</h3>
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
        <svg
          viewBox="0 0 32 26"
          shapeRendering="crispEdges"
          className="join-bowl-art"
        >
          <path
            className="join-bowl-steam"
            d="M8 1h2v3H8v3H6V4h2zM16 0h2v4h-2v3h-2V4h2zM24 1h2v3h-2v3h-2V4h2z"
            fill="#d8bca6"
          />
          <path
            d="M4 9h24v2h3v4h-3v4h-3v3h-4v2H11v-2H7v-3H4v-4H1v-4h3z"
            fill="#d7c1a9"
          />
          <path d="M4 10h24v2h-2v3H6v-3H4z" fill="#b34f31" />
          <path d="M9 11h2v1H9zM15 12h2v1h-2zM21 11h2v1h-2z" fill="#f7d4c4" />
          <path d="M7 16h2v4H7zM9 20h5v2H9z" fill="#bca38d" />
          <path d="M18 16h2v2h-2v2h-2v2h-2v-2h2v-2h2z" fill="#8e3d26" />
        </svg>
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
