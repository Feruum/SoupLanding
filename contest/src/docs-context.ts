import { createContext, useContext } from 'react'
import { localDocumentationHref, localResourceHref } from './docs-routing'
import type { Project } from './model'

/** Shared runtime scope guarantees every rewritten link has a reachable article. */
export const DocumentationScope = createContext<Set<string>>(new Set())
export function useLocalDocHref(raw: string): string | undefined {
  return localDocumentationHref(raw, useContext(DocumentationScope))
}

export const ProjectLinkScope = createContext<readonly Project[]>([])
export function useLocalResourceHref(raw: string): string | undefined {
  return localResourceHref(
    raw,
    useContext(DocumentationScope),
    useContext(ProjectLinkScope),
  )
}
