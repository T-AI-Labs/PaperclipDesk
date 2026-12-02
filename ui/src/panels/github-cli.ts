import { useEffect, useState } from 'react'

import { githubCliSignedIn } from '@/lib/client'

const GITHUB_TOKENS = ['GH_TOKEN', 'GITHUB_TOKEN']

/// Which of a package's inputs the signed-in GitHub CLI can fill: `offered` are those it could, `taken` those the user leaves to it.
export function useGithubCli(inputs: readonly string[]) {
  const [signedIn, setSignedIn] = useState(false)
  const [on, setOn] = useState(true)
  const keys = inputs.filter((key) => GITHUB_TOKENS.includes(key))
  useEffect(() => {
    if (keys.length === 0) return
    let current = true
    githubCliSignedIn()
      .then((answer) => current && setSignedIn(answer))
      .catch(() => undefined)
    return () => {
      current = false
    }
  }, [keys.length])
  const offered = signedIn ? keys : []
  return { offered, on, setOn, taken: on ? offered : [] }
}
