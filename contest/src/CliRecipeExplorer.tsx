import { useMemo, useState } from 'react'
import { PixelIcon } from '../../src/soup/PixelIcon'
import catalog from '../../src/soup/docs/pages/recipe-catalog.json'
import { docsHref } from './docs-routing'
import { filterRecipes, parseRecipeCatalog } from './cli-journey'
import { CliCopy } from './CliTerminal'

const recipes = parseRecipeCatalog(catalog.blocks)
const tasks = [...new Set(recipes.map((recipe) => recipe.task))]
const pageSize = 6
const catalogVersion =
  catalog.description.match(/v\d+\.\d+\.\d+/)?.[0] ?? 'saved version'

export default function CliRecipeExplorer() {
  const [query, setQuery] = useState('')
  const [task, setTask] = useState('')
  const [page, setPage] = useState(0)
  const results = useMemo(
    () => filterRecipes(recipes, query, task),
    [query, task],
  )
  const pages = Math.max(1, Math.ceil(results.length / pageSize))
  const shown = results.slice(page * pageSize, (page + 1) * pageSize)
  function reset() {
    setQuery('')
    setTask('')
    setPage(0)
  }
  return (
    <section
      className="cli-recipes"
      aria-labelledby="cli-recipes-heading"
      id="cli-recipes"
    >
      <header className="cli-section-heading">
        <div>
          <p className="eyebrow">Recipe library</p>
          <h2 id="cli-recipes-heading" tabIndex={-1}>
            Find a starting point<span className="heading-dot">.</span>
          </h2>
        </div>
        <div>
          <p>
            Search the saved Soup recipe reference by model, task or size, then
            inspect the configuration before training.
          </p>
          <a className="text-link" href={docsHref('recipe-catalog')}>
            Read the complete recipe guide{' '}
            <PixelIcon name="arrowUpRight" size={14} />
          </a>
        </div>
      </header>
      <div className="cli-recipe-panel">
        <div className="cli-recipe-tools">
          <label className="cli-recipe-search">
            <span>Search recipes</span>
            <input
              type="search"
              value={query}
              placeholder="e.g. Qwen, 7B, Whisper"
              onChange={(event) => {
                setQuery(event.target.value)
                setPage(0)
              }}
            />
          </label>
          <label>
            <span>Training task</span>
            <select
              value={task}
              onChange={(event) => {
                setTask(event.target.value)
                setPage(0)
              }}
            >
              <option value="">All tasks</option>
              {tasks.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="cli-recipe-reset"
            onClick={reset}
            disabled={!query && !task}
          >
            Clear filters <PixelIcon name="close" size={14} />
          </button>
        </div>
        <div className="cli-recipe-summary">
          <span role="status" aria-live="polite">
            {results.length} {results.length === 1 ? 'recipe' : 'recipes'}
            {results.length
              ? ` · showing ${page * pageSize + 1}–${Math.min((page + 1) * pageSize, results.length)}`
              : ''}
          </span>
          <span>
            Saved reference · {catalogVersion} · {catalog.retrieved}
          </span>
        </div>
        {shown.length ? (
          <div className="cli-recipe-list">
            {shown.map((recipe) => (
              <article
                className="cli-recipe-row"
                data-recipe={recipe.name}
                key={recipe.name}
              >
                <div className="cli-recipe-info">
                  <a href={docsHref('recipe-catalog', recipe.anchor)}>
                    {recipe.name} <PixelIcon name="arrowUpRight" size={13} />
                  </a>
                  <code dir="ltr">{recipe.model}</code>
                  <p>{recipe.description}</p>
                  {!recipe.available && (
                    <span className="cli-recipe-unavailable">
                      Unavailable in saved version
                    </span>
                  )}
                </div>
                <div className="cli-recipe-specs">
                  <span className="cli-recipe-task">{recipe.task}</span>
                  <span>
                    {recipe.size} / {recipe.quantization}
                  </span>
                </div>
                <div className="cli-recipe-action">
                  <CliCopy
                    label="Copy inspect command"
                    value={`soup recipes show ${recipe.name}`}
                  />
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="cli-recipe-empty">
            <PixelIcon name="file" size={28} />
            <strong>No matching recipes</strong>
            <p>Try a different model name, size or task.</p>
            <button className="button secondary" type="button" onClick={reset}>
              Clear filters
            </button>
          </div>
        )}
        <div className="cli-recipe-pagination">
          <button
            className="cli-page-button"
            type="button"
            disabled={page === 0}
            onClick={() => setPage((value) => Math.max(0, value - 1))}
          >
            <PixelIcon name="arrowRight" className="cli-back-arrow" /> Previous
          </button>
          <span>
            Page {page + 1} of {pages}
          </span>
          <button
            className="cli-page-button"
            type="button"
            disabled={page + 1 >= pages}
            onClick={() => setPage((value) => Math.min(pages - 1, value + 1))}
          >
            Next <PixelIcon name="arrowRight" />
          </button>
        </div>
      </div>
      <p className="cli-snapshot-note">
        {recipes.length} records from the saved {catalogVersion} documentation.
        This is a historical reference, not a live inventory of the installed
        release. Compatibility and successful training are not guaranteed; read
        the recipe notes before use.
      </p>
    </section>
  )
}
