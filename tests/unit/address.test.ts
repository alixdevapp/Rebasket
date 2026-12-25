import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

/** Une adresse oubliée dans un seul de ces fichiers couperait les mises à jour des téléphones. */
it('l’app, Android et le README donnent la même adresse', () => {
  const site = /https:\/\/[\w-]+\.github\.io\/[\w-]+\//g
  const java = 'android/app/src/main/java/io/github/cramy25/rebasket/UpdaterPlugin.java'
  const found = ['src/updates.ts', 'src/native.ts', java, 'README.md'].map((f) => readFileSync(f, 'utf8').match(site) ?? [])
  expect(found.every((addresses) => addresses.length > 0)).toBe(true)
  expect(new Set(found.flat()).size).toBe(1)
})

it('l’identifiant Android ne change pas : sinon l’app s’installerait à côté, sans les listes', () => {
  expect(readFileSync('android/app/build.gradle', 'utf8')).toContain('applicationId "io.github.cramy25.rebasket"')
})
