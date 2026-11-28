#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'

import { tmpdir } from 'node:os'
import { dirname, extname, isAbsolute, join, normalize, relative, resolve, sep } from 'node:path'
import { checkPackedPackage } from './pack-check.ts'
import { defaultExtensions, platformVariantOf } from './platform-variants.ts'

const manifestName = '.tsrx-typegen-manifest.json'

function usage() {
  console.log(`Usage: tsrx-typegen --project <tsconfig> [--target <name>] [--check]
       tsrx-typegen --target <name> [--check]
       tsrx-typegen --pack-check [--target <name>]

Generate declarations with TypeScript 7.1 through the project's content mappers (tsc --runExternalCode --noCheck); entrypoint sources must be the unsuffixed contract files.

Options:
  --project <path>  TypeScript config for declaration generation
  --target <name>   Target in tsrx-typegen.json (selects its project and output)
  --check           Compare generated declarations without writing files
  --pack-check      Check declarations, pack the package, and validate the tarball
                    (targets with emit: false skip generation and only validate)
  -h, --help        Show this help`)
}

function parseArgs(args) {
  let project
  let target
  let check = false
  let packCheck = false

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]

    if (arg === '--help' || arg === '-h') {
      usage()
      process.exit(0)
    } else if (arg === '--check') {
      check = true
    } else if (arg === '--pack-check') {
      packCheck = true
    } else if (arg === '--project') {
      if (!args[index + 1] || args[index + 1].startsWith('--')) {
        throw new Error('Pass a path after --project.')
      }

      project = args[++index]
    } else if (arg === '--target') {
      if (!args[index + 1] || args[index + 1].startsWith('--')) {
        throw new Error('Pass a name after --target.')
      }

      target = args[++index]
    } else {
      throw new Error(`Unknown argument: ${arg}`)
    }
  }

  if (!project && !target && !packCheck) {
    throw new Error('Pass --project <tsconfig>, --target <name>, or --pack-check.')
  }

  if (packCheck && project) {
    throw new Error('--pack-check uses targets from tsrx-typegen.json; do not pass --project.')
  }

  return { project: project ? resolve(project) : undefined, target, check, packCheck }
}

function configuredTargetNames(projectRoot, selectedTarget) {
  const path = join(projectRoot, 'tsrx-typegen.json')
  let config

  try {
    config = JSON.parse(readFileSync(path, 'utf8'))
  } catch (error) {
    throw new Error(`${path}: ${error.message}`)
  }

  const targets: Record<string, any> | undefined = config?.targets

  if (
    !targets ||
    typeof targets !== 'object' ||
    Array.isArray(targets) ||
    !Object.keys(targets).length
  ) {
    throw new Error(`${path}: --pack-check requires at least one configured target`)
  }

  if (selectedTarget && !Object.hasOwn(targets, selectedTarget)) {
    throw new Error(`${path}: unknown target ${selectedTarget}`)
  }

  return { names: selectedTarget ? [selectedTarget] : Object.keys(targets), targets }
}

function readProjectConfig(ts, configPath, projectRoot, target) {
  const configFile = ts.readConfigFile(configPath, ts.sys.readFile)

  if (configFile.error) {
    throw new Error(ts.flattenDiagnosticMessageText(configFile.error.messageText, '\n'))
  }

  const parsed = ts.parseJsonConfigFileContent(
    configFile.config,
    { ...ts.sys },
    dirname(configPath),
    {},
    configPath,
    undefined,
    [{ extension: '.tsrx', isMixedContent: true, scriptKind: ts.ScriptKind.Deferred }],
  )

  if (!parsed) {
    throw new Error(`Could not read ${configPath}`)
  }

  const errors = parsed.errors.map((diagnostic) =>
    ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'),
  )

  if (errors.length) {
    throw new Error(errors.join('\n'))
  }

  const options = parsed.options
  const jsxRenderer =
    options.jsxImportSource ??
    (options.jsx === ts.JsxEmit.ReactJSX || options.jsx === ts.JsxEmit.ReactJSXDev
      ? 'react'
      : undefined)

  if (target?.renderer && jsxRenderer && target.renderer !== jsxRenderer) {
    throw new Error(
      `target ${target.name} renderer ${target.renderer} does not match compilerOptions.jsxImportSource ${jsxRenderer}`,
    )
  }

  // Declaration emit options are supplied by the generated child config that
  // extends this project — the project itself does not declare them.

  const outputDirectory = target?.outDir ?? options.declarationDir ?? options.outDir

  if (!outputDirectory) {
    throw new Error(
      `${configPath} must set target outDir, compilerOptions.outDir, or declarationDir.`,
    )
  }

  return {
    outDir: target?.outDir
      ? resolve(projectRoot, outputDirectory)
      : resolve(dirname(configPath), outputDirectory),
    options,
    rootDir: options.rootDir ? resolve(options.rootDir) : commonDirectory(parsed.fileNames),
    fileNames: parsed.fileNames,
  }
}

function commonDirectory(paths) {
  if (!paths.length) {
    throw new Error('TypeScript project has no root files.')
  }

  const segments = paths.map((path) => resolve(dirname(path)).split(sep))
  const common: any[] = []

  for (let index = 0; segments.every((parts) => parts[index] === segments[0][index]); index += 1) {
    common.push(segments[0][index])
  }

  return common.join(sep) || sep
}

function sourceDeclarationMap(rootDir, fileNames, extensions, overrides) {
  const sourceOutputs = new Map<any, any>()
  const runtimeByDeclaration = new Map<any, any>()

  for (const source of fileNames) {
    const sourceExtension = extname(source).toLowerCase()

    if (!Object.hasOwn(extensions, sourceExtension) || /\.d\.[cm]?ts$/i.test(source)) {
      continue
    }

    const sourcePath = relative(rootDir, source)

    if (!sourcePath || sourcePath.startsWith(`..${sep}`) || isAbsolute(sourcePath)) {
      throw new Error(`Source file is outside compilerOptions.rootDir: ${source}`)
    }

    const declarationExtension =
      sourceExtension === '.mts' ? '.d.mts' : sourceExtension === '.cts' ? '.d.cts' : '.d.ts'

    const declaration = normalize(
      sourcePath.slice(0, -sourceExtension.length) + declarationExtension,
    )

    const prior = sourceOutputs.get(declaration)

    if (prior && !overrides.has(declaration)) {
      throw new Error(
        `source output collision: ${prior} and ${source} both emit ${declaration}; rename one source or declare an override for ${declaration}`,
      )
    }

    if (!prior) {
      sourceOutputs.set(declaration, source)
      runtimeByDeclaration.set(declaration, extensions[sourceExtension])
    }
  }

  return { sourceOutputs, runtimeByDeclaration }
}

function configOptions(projectRoot, projectArgument, targetArgument) {
  const path = join(projectRoot, 'tsrx-typegen.json')
  let config

  try {
    config = JSON.parse(readFileSync(path, 'utf8'))
  } catch (error) {
    if (error.code === 'ENOENT') {
      if (targetArgument) {
        throw new Error(`No tsrx-typegen.json defines target ${targetArgument}.`)
      }

      return {
        project: projectArgument,
        target: null,
        sourceExtensions: defaultExtensions,
        overrides: {},
      }
    }

    throw new Error(`${path}: ${error.message}`)
  }

  if (!config || typeof config !== 'object' || Array.isArray(config)) {
    throw new Error(`${path}: expected a JSON object`)
  }

  const targets: Record<string, any> = config.targets ?? {}

  if (!targets || typeof targets !== 'object' || Array.isArray(targets)) {
    throw new Error(`${path}: targets must be an object`)
  }

  const resolveProject = (value) => resolve(projectRoot, value)
  let selectedName = targetArgument
  let selected = selectedName ? targets[selectedName] : undefined

  if (selectedName && !selected) {
    throw new Error(`${path}: unknown target ${selectedName}`)
  }

  if (!selected && projectArgument) {
    const matches = Object.entries(targets).filter(
      ([, target]) => target?.project && resolveProject(target.project) === projectArgument,
    )

    if (matches.length > 1) {
      throw new Error(`${path}: project matches multiple targets; pass --target <name>`)
    }

    if (matches.length === 1) {
      ;[selectedName, selected] = matches[0]
    } else if (Object.keys(targets).length) {
      throw new Error(`${path}: ${projectArgument} is not declared by a target`)
    }
  }

  if (selected) {
    if (selected.emit === false) {
      throw new Error(
        `${path}: target ${selectedName} has emit: false — it configures --pack-check only`,
      )
    }

    if (typeof selected.project !== 'string' || !selected.project) {
      throw new Error(`${path}: target ${selectedName} must name a project`)
    }

    if (projectArgument && resolveProject(selected.project) !== projectArgument) {
      throw new Error(`${path}: --project does not match target ${selectedName}`)
    }

    if (typeof selected.renderer !== 'string' || !selected.renderer) {
      throw new Error(`${path}: target ${selectedName} must name its renderer`)
    }

    if (
      !selected.entrypoints ||
      typeof selected.entrypoints !== 'object' ||
      Array.isArray(selected.entrypoints) ||
      !Object.keys(selected.entrypoints).length
    ) {
      throw new Error(`${path}: target ${selectedName} must declare entrypoints`)
    }

    const entrypoints: Record<string, { source: string; runtime: string[]; types: string[] }> = {}
    let manifest: ReturnType<typeof readPackageManifest> | undefined

    for (const [subpath, entry] of Object.entries<any>(selected.entrypoints)) {
      if (
        !entry ||
        typeof entry !== 'object' ||
        typeof entry.source !== 'string' ||
        !entry.source
      ) {
        throw new Error(`${path}: target ${selectedName} entrypoint ${subpath} needs a source`)
      }

      if (entry.runtime === undefined || entry.types === undefined) {
        manifest ??= readPackageManifest(projectRoot)
      }
      const mapping = (manifest?.publishConfig?.exports ?? manifest?.exports)?.[subpath]
      const runtime = entry.runtime === undefined ? runtimeTargets(mapping) : stringsIn(entry.runtime)
      const types = entry.types === undefined ? typeTargets(mapping) : stringsIn(entry.types)

      if (!runtime.length || !types.length) {
        throw new Error(`${path}: target ${selectedName} entrypoint ${subpath} needs runtime and types paths in package exports or its entrypoint config`)
      }

      for (const publishedPath of [...runtime, ...types]) {
        if (
          !publishedPath.startsWith('./') ||
          !pathInside(projectRoot, resolve(projectRoot, publishedPath))
        ) {
          throw new Error(`${path}: ${subpath} mapping escapes the package: ${publishedPath}`)
        }
      }

      const source = resolve(projectRoot, entry.source)
      let isFile = false

      try {
        isFile = statSync(source).isFile()
      } catch {}

      if (!pathInside(projectRoot, source) || !isFile) {
        throw new Error(
          `${path}: target ${selectedName} entrypoint source is missing: ${entry.source}`,
        )
      }
      entrypoints[subpath] = { source: entry.source, runtime, types }
    }

    selected = { ...selected, entrypoints }

    if (selected.outDir) {
      if (typeof selected.outDir !== 'string') {
        throw new Error(`${path}: target ${selectedName} outDir must be a package-relative path`)
      }

      const output = resolve(projectRoot, selected.outDir)

      if (!pathInside(projectRoot, output)) {
        throw new Error(`${path}: target ${selectedName} outDir escapes the package`)
      }
    }
  }

  if (!selected && Object.keys(targets).length) {
    throw new Error(`${path}: pass --target <name> or a matching --project`)
  }

  const project = projectArgument ?? resolveProject(selected.project)
  const sourceExtensions = {
    ...defaultExtensions,
    ...config.sourceExtensions,
    ...selected?.sourceExtensions,
  }

  for (const [source, runtime] of Object.entries(sourceExtensions)) {
    if (!source.startsWith('.') || typeof runtime !== 'string' || !runtime.startsWith('.')) {
      throw new Error(
        `${path}: sourceExtensions must map dot-prefixed extensions to dot-prefixed runtime extensions`,
      )
    }
  }

  const globalOverrides = config.overrides ?? {}
  const targetOverrides = selected?.overrides ?? {}

  for (const overrides of [globalOverrides, targetOverrides]) {
    if (!overrides || typeof overrides !== 'object' || Array.isArray(overrides)) {
      throw new Error(`${path}: overrides must map declaration output paths to source files`)
    }
  }

  return {
    project,
    target: selected ? { name: selectedName, ...selected } : null,
    sourceExtensions,
    overrides: { ...globalOverrides, ...targetOverrides },
  }
}

function applyOverrides(ts, projectRoot, outputDir, generated, overrides) {
  const normalized = new Map<any, any>()

  for (const [outputPath, sourcePath] of Object.entries(overrides)) {
    if (typeof sourcePath !== 'string' || !sourcePath) {
      throw new Error(`override for ${outputPath} must name a source declaration file`)
    }

    const outputFile = normalize(outputPath)
    const output = resolve(outputDir, outputFile)

    if (!pathInside(outputDir, output) || !/\.d\.[cm]?ts$/.test(outputFile)) {
      throw new Error(`invalid override output path: ${outputPath}`)
    }

    const source = resolve(projectRoot, sourcePath)

    if (!pathInside(projectRoot, source)) {
      throw new Error(`override source escapes the package: ${sourcePath}`)
    }

    let content

    try {
      content = readFileSync(source, 'utf8')
    } catch (error) {
      throw new Error(`override source ${sourcePath}: ${error.message}`)
    }

    assertNoTsrxModuleReferences(ts, source, content)

    normalized.set(outputFile, content)
  }

  for (const [outputPath, content] of normalized) {
    generated.set(outputPath, content)
  }

  return new Set(normalized.keys())
}

function collectFiles(root, output: any[] = []) {
  if (!statSync(root).isDirectory()) {
    output.push(root)
    return output
  }

  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const path = join(root, entry.name)

    if (entry.isDirectory()) {
      collectFiles(path, output)
    } else if (entry.isFile()) {
      output.push(path)
    }
  }

  return output
}

function moduleSpecifierNodes(ts, sourceFile) {
  const nodes: any[] = []
  const visit = (node) => {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteralLike(node.moduleSpecifier)
    ) {
      nodes.push(node.moduleSpecifier)
    } else if (ts.isImportTypeNode(node)) {
      const argument = node.argument

      if (ts.isLiteralTypeNode(argument) && ts.isStringLiteralLike(argument.literal)) {
        nodes.push(argument.literal)
      }
    } else if (
      ts.isExternalModuleReference(node) &&
      node.expression &&
      ts.isStringLiteral(node.expression)
    ) {
      nodes.push(node.expression)
    }

    ts.forEachChild(node, visit)
  }

  visit(sourceFile)
  return nodes
}

function assertNoTsrxModuleReferences(ts, path, text) {
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const unresolved = moduleSpecifierNodes(ts, source).find((node) =>
    /\.tsrx(?:$|[?#])/.test(node.text),
  )

  if (unresolved) {
    throw new Error(`${path}: unresolved .tsrx module specifier ${unresolved.text}`)
  }
}

function rewriteDeclaration(ts, path, outputDir, extensions, generatedFiles, runtimeByDeclaration) {
  const text = readFileSync(path, 'utf8')
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const edits: any[] = []

  for (const node of moduleSpecifierNodes(ts, source)) {
    const specifier = node.text

    if (!specifier.startsWith('.')) {
      continue
    }

    if (/\.d\.[cm]?ts$/i.test(specifier)) {
      continue
    }

    const extension = Object.keys(extensions).find(
      (candidate) => !candidate.startsWith('.d.') && specifier.endsWith(candidate),
    )

    let replacement

    if (extension) {
      replacement = specifier.slice(0, -extension.length) + extensions[extension]
    } else if (!/\.[cm]?[jt]sx?$/.test(specifier)) {
      const targetStem = resolve(dirname(path), specifier)
      const candidates = [
        `${targetStem}.d.ts`,
        `${targetStem}.d.mts`,
        `${targetStem}.d.cts`,
        join(targetStem, 'index.d.ts'),
        join(targetStem, 'index.d.mts'),
        join(targetStem, 'index.d.cts'),
      ]

      const target = candidates.find((candidate) =>
        generatedFiles.has(relative(outputDir, candidate)),
      )

      if (!target) {
        // Style side-effect imports (`import './table.css'`) carry no type
        // payload and their assets ship next to sources, not generated
        // declarations — drop them so packed declarations stay closed.
        if (
          /\.(?:css|scss|sass|less|styl)$/i.test(specifier) &&
          node.parent &&
          ts.isImportDeclaration(node.parent) &&
          !node.parent.importClause
        ) {
          edits.push({
            start: node.parent.getStart(source),
            end: node.parent.end,
            replacement: '',
          })
        }

        continue
      }

      const declaration = relative(outputDir, target)
      const runtimeExtension = runtimeByDeclaration.get(declaration) ?? '.js'
      const isIndex = dirname(target) === targetStem
      const baseSpecifier = specifier.endsWith('/') ? specifier.slice(0, -1) : specifier

      replacement = isIndex
        ? `${baseSpecifier}/index${runtimeExtension}`
        : `${specifier}${runtimeExtension}`
    } else {
      continue
    }

    edits.push({
      start: node.getStart(source),
      end: node.end,
      replacement: `${text[node.getStart(source)]}${replacement}${text[node.end - 1]}`,
    })
  }

  let result = text

  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    result = result.slice(0, edit.start) + edit.replacement + result.slice(edit.end)
  }

  assertNoTsrxModuleReferences(ts, path, result)

  return result
}

function normalizeOutput(ts, outputDir, extensions, runtimeByDeclaration) {
  const files = collectFiles(outputDir)
    .filter((path) => /\.d\.[cm]?ts$/.test(path))
    .sort()

  if (!files.length) {
    throw new Error('TypeScript emitted no declaration files.')
  }

  const generatedFiles = new Set(files.map((path) => relative(outputDir, path)))

  return new Map(
    files.map((path) => [
      relative(outputDir, path),
      rewriteDeclaration(ts, path, outputDir, extensions, generatedFiles, runtimeByDeclaration),
    ]),
  )
}

function verifySourceDeclarations(generated, sourceOutputs) {
  const missing = [...sourceOutputs.keys()].filter((declaration) => !generated.has(declaration))

  if (missing.length) {
    throw new Error(`TypeScript emitted no declarations for source file(s): ${missing.join(', ')}`)
  }
}

function previousManifest(outputDir) {
  const path = join(outputDir, manifestName)

  try {
    const manifest = JSON.parse(readFileSync(path, 'utf8'))

    if (manifest.version !== 1 || !Array.isArray(manifest.files)) {
      throw new Error('unsupported manifest format')
    }

    return new Set(manifest.files)
  } catch (error) {
    if (error.code === 'ENOENT') {
      return null
    }

    throw new Error(`${path}: ${error.message}`)
  }
}

function pathInside(root, file) {
  const relativePath = relative(root, file)

  return (
    relativePath &&
    !relativePath.startsWith(`..${sep}`) &&
    relativePath !== '..' &&
    !isAbsolute(relativePath)
  )
}

function existingOutputPath(outputDir, file) {
  let current = outputDir
  const actualParts: any[] = []

  for (const part of normalize(file).split(sep)) {
    let entries

    try {
      entries = readdirSync(current)
    } catch (error) {
      if (error.code === 'ENOENT') {
        return null
      }

      throw error
    }

    const actual = entries.includes(part)
      ? part
      : entries.find((entry) => entry.toLowerCase() === part.toLowerCase())

    if (!actual) {
      return null
    }

    actualParts.push(actual)
    current = join(current, actual)
  }

  return actualParts.join(sep)
}

function writeOutput(outputDir, generated, oldFiles, overrideFiles) {
  for (const file of generated.keys()) {
    const existing = existingOutputPath(outputDir, file)

    if (existing && !oldFiles?.has(existing) && !overrideFiles.has(existing)) {
      const recovery = oldFiles
        ? ''
        : ` (no ${manifestName}; output predates ownership tracking — move ${outputDir} aside to preserve it and rerun to regenerate)`

      throw new Error(`refusing to overwrite unmanaged declaration: ${file}${recovery}`)
    }
  }

  for (const file of oldFiles ?? []) {
    const path = resolve(outputDir, file)

    if (!pathInside(outputDir, path)) {
      throw new Error(`Invalid generated path in manifest: ${file}`)
    }

    if (!generated.has(file)) {
      rmSync(path, { force: true })
    }
  }

  for (const [file, content] of generated) {
    const path = join(outputDir, file)

    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, content)
  }

  mkdirSync(outputDir, { recursive: true })
  writeFileSync(
    join(outputDir, manifestName),
    JSON.stringify({ version: 1, files: [...generated.keys()] }, null, 2) + '\n',
  )
}

function compareOutput(outputDir, generated, oldFiles, overrideFiles) {
  const errors: any[] = []

  if (!oldFiles) {
    errors.push(`missing ${manifestName}; run tsrx-typegen --project <tsconfig> first`)
  }

  for (const file of generated.keys()) {
    if (!oldFiles?.has(file) && !overrideFiles.has(file)) {
      try {
        statSync(join(outputDir, file))
        errors.push(`${file} conflicts with unmanaged output`)
      } catch (error) {
        if (error.code !== 'ENOENT') {
          throw error
        }
      }
    }

    try {
      if (readFileSync(join(outputDir, file), 'utf8') !== generated.get(file)) {
        errors.push(`${file} is stale`)
      }
    } catch {
      errors.push(`${file} is missing`)
    }
  }

  for (const file of oldFiles ?? []) {
    if (!generated.has(file)) {
      errors.push(`${file} is stale`)
    }
  }

  return errors
}

function stringsIn(value) {
  if (typeof value === 'string') {
    return [value]
  }

  if (!value || typeof value !== 'object') {
    return []
  }

  return Object.values(value).flatMap(stringsIn)
}

function typeTargets(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return []
  }

  return [
    ...(Object.hasOwn(value, 'types') ? stringsIn(value.types) : []),
    ...Object.entries(value)
      .filter(([key]) => key !== 'types' && key !== 'default')
      .flatMap(([, child]) => typeTargets(child)),
  ]
}

function runtimeTargets(value): string[] {
  if (typeof value === 'string') {
    return !/\.d\.[cm]?ts$/.test(value) &&
      (!extname(value) || /\.(?:[cm]?[jt]sx?|tsrx)$/.test(value))
      ? [value]
      : []
  }

  return value && typeof value === 'object'
    ? Object.entries(value).flatMap(([condition, child]) =>
        condition === 'types' ? [] : runtimeTargets(child),
      )
    : []
}

function readPackageManifest(projectRoot: string) {
  const manifestPath = join(projectRoot, 'package.json')
  try {
    return JSON.parse(readFileSync(manifestPath, 'utf8'))
  } catch (error) {
    throw new Error(`${manifestPath}: ${error.message}`)
  }
}

function verifyPublicTypes(projectRoot, generated, outDir, target, sourceOutputs) {
  const manifest = readPackageManifest(projectRoot)
  const exportsMap = manifest.publishConfig?.exports ?? manifest.exports
  const failures: any[] = []

  if (target && exportsMap && typeof exportsMap === 'object') {
    const configuredSubpaths = new Set(Object.keys(target.entrypoints))

    for (const [subpath, mapping] of Object.entries(exportsMap)) {
      if (runtimeTargets(mapping).length && !configuredSubpaths.has(subpath)) {
        failures.push(`${subpath} has code exports but no ${target.name} entrypoint config`)
      }
    }

    for (const [subpath, entry] of Object.entries<any>(target.entrypoints)) {
      const mapping = exportsMap[subpath]

      if (!mapping) {
        failures.push(
          `${subpath} is configured for ${target.name} but missing from effective package exports`,
        )

        continue
      }

      const source = resolve(projectRoot, entry.source)

      // TypeScript emits forward-slash paths even on Windows; resolve both
      // sides before comparing them with the platform-native entry path.
      if (![...sourceOutputs.values()].some((included) => resolve(included) === source)) {
        failures.push(
          `${subpath} source is not included by its TypeScript project: ${entry.source}`,
        )
      }

      const declaredRuntime = stringsIn(entry.runtime)
      const publishedRuntime = stringsIn(mapping)

      for (const runtime of declaredRuntime) {
        if (!publishedRuntime.includes(runtime)) {
          failures.push(`${subpath} runtime mapping is not present in package exports: ${runtime}`)
        }
      }

      const declaredTypes = stringsIn(entry.types)
      const publishedTypes = typeTargets(mapping)

      for (const typePath of declaredTypes) {
        if (!publishedTypes.includes(typePath)) {
          failures.push(`${subpath} types mapping is not present in package exports: ${typePath}`)
        }
      }
    }
  }

  if (exportsMap && typeof exportsMap === 'object') {
    for (const [subpath, mapping] of Object.entries(exportsMap)) {
      if (!runtimeTargets(mapping).length) {
        continue
      }

      const targets = typeTargets(mapping)

      if (!targets.length) {
        failures.push(`${subpath} has code exports but no types condition`)
        continue
      }

      for (const target of targets) {
        if (!target.startsWith('./') || target.includes('*')) {
          continue
        }

        const absolute = resolve(projectRoot, target)

        if (!pathInside(projectRoot, absolute)) {
          failures.push(`${subpath} types target escapes the package: ${target}`)
          continue
        }

        const generatedPath = relative(outDir, absolute)

        if (pathInside(outDir, absolute) && generated.has(generatedPath)) {
          continue
        }

        try {
          if (!statSync(absolute).isFile()) {
            failures.push(`${subpath} types target is not a file: ${target}`)
          }
        } catch {
          failures.push(`${subpath} types target is missing: ${target}`)
        }
      }
    }
  } else if (manifest.types ?? manifest.typings) {
    const targetPath = manifest.types ?? manifest.typings
    const target = resolve(projectRoot, targetPath)

    if (!pathInside(projectRoot, target)) {
      failures.push(`package types target escapes the package: ${targetPath}`)
    } else if (!(pathInside(outDir, target) && generated.has(relative(outDir, target)))) {
      try {
        if (!statSync(target).isFile()) {
          failures.push(`package types target is not a file: ${targetPath}`)
        }
      } catch {
        failures.push(`package types target is missing: ${targetPath}`)
      }
    }
  }

  if (failures.length) {
    throw new Error(failures.join('\n'))
  }
}

// `contentMappers` is a native TypeScript 7.1 config key the classic API does
// not parse; read each layer's raw JSONC so the generated emit config can
// inherit the nearest declaration. `extends` may be a string or an array,
// relative or a package specifier resolved through the config's own
// node_modules chain.
function projectContentMappers(ts, requireModule, configPath) {
  const seen = new Set<any>()
  const visit = (path) => {
    const canonical = resolve(path)

    if (seen.has(canonical)) {
      return undefined
    }

    seen.add(canonical)

    const configFile = ts.readConfigFile(canonical, ts.sys.readFile)

    if (configFile.error) {
      throw new Error(ts.flattenDiagnosticMessageText(configFile.error.messageText, '\n'))
    }

    const config = configFile.config ?? {}

    if (Array.isArray(config.contentMappers)) {
      return config.contentMappers
    }

    const bases =
      typeof config.extends === 'string'
        ? [config.extends]
        : Array.isArray(config.extends)
          ? config.extends
          : []

    for (const specifier of bases) {
      if (typeof specifier !== 'string' || !specifier) {
        continue
      }

      let parent
      const candidates = [specifier, `${specifier}.json`, join(specifier, 'tsconfig.json')]

      for (const candidate of candidates) {
        try {
          parent = specifier.startsWith('.')
            ? resolve(dirname(canonical), candidate)
            : requireModule.resolve(candidate, { paths: [dirname(canonical)] })

          if (parent && statSync(parent).isFile()) {
            break
          }
        } catch {
          parent = undefined
        }
      }

      if (parent) {
        const found = visit(parent)

        if (found) {
          return found
        }
      }
    }

    return undefined
  }

  return visit(configPath)
}

// Native tsc names emitted declarations by the runtime extension declared in
// `outputExtensions`; map every extension the mapper handles to the runtime
// extension the target publishes (default .tsrx → .js).
function generatedContentMappers(ts, requireModule, configPath, sourceExtensions) {
  const entries = projectContentMappers(ts, requireModule, configPath)

  if (!entries?.length) {
    return undefined
  }

  return entries.map((entry) => {
    const outputExtensions: Record<string, string> = {}

    for (const extension of entry?.extensions ?? []) {
      if (typeof extension === 'string' && extension.startsWith('.')) {
        outputExtensions[extension] = sourceExtensions[extension] ?? '.js'
      }
    }

    return { ...entry, outputExtensions }
  })
}

// The native compiler spawns the mapper declared by the project's tsconfig;
// the generated config lives inside the project so the bare package name
// resolves through its own node_modules.
function emitDeclarations(
  ts,
  requireModule,
  projectRoot,
  project,
  targetName,
  rootSources,
  rootDir,
  sourceExtensions,
  outputDir,
) {
  const tscManifest = requireModule.resolve('typescript/package.json')
  const tscBin = JSON.parse(readFileSync(tscManifest, 'utf8'))?.bin?.tsc

  if (typeof tscBin !== 'string' || !tscBin) {
    throw new Error('tsrx-typegen requires TypeScript 7.1: the package declares no tsc bin')
  }

  const tsc = join(dirname(tscManifest), tscBin)
  const cacheDir = join(projectRoot, 'node_modules', '.cache', 'tsrx-typegen')

  mkdirSync(cacheDir, { recursive: true })

  const generatedPath = join(cacheDir, `${targetName ?? 'project'}.json`)
  const generated: Record<string, any> = {
    extends: project,
    compilerOptions: {
      declaration: true,
      emitDeclarationOnly: true,
      noEmit: false,
      noCheck: true,
      rewriteRelativeImportExtensions: true,
      rootDir,
      outDir: outputDir,
      // declarationDir beats outDir when the project sets it; pin it to the
      // temporary output so project values cannot write into the package.
      declarationDir: outputDir,
    },
    files: rootSources,
    include: [],
  }

  const contentMappers = generatedContentMappers(ts, requireModule, project, sourceExtensions)

  if (contentMappers) {
    generated.contentMappers = contentMappers
  }

  writeFileSync(generatedPath, JSON.stringify(generated, null, 2) + '\n')

  const result = spawnSync(
    process.execPath,
    [tsc, '--runExternalCode', '--listFiles', '-p', generatedPath],
    {
      cwd: projectRoot,
      encoding: 'utf8',
    },
  )

  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`

  if (result.status !== 0) {
    console.error(output)
    console.error(
      'tsrx-typegen: declaration emit failed; generated files were not changed. Add an explicit type annotation to the reported export, or configure an explicit declaration override for an unsupported public signature.',
    )

    return false
  }

  // --listFiles reports the whole program (entrypoints plus their resolved
  // imports); emitted declarations cover every non-declaration source under
  // rootDir.
  const programFiles = output
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => isAbsolute(line) && pathInside(rootDir, line) && existsSyncProgramFile(line))

  return { programFiles }
}

function existsSyncProgramFile(path) {
  try {
    return statSync(path).isFile()
  } catch {
    return false
  }
}

// Wildcard runtime subpaths like `./src/*` publish every source file the
// pattern captures — including modules no entrypoint imports. Expand each
// pattern against shipped sources on disk; platform variants of an
// unsuffixed sibling are implementation files and never emit declarations.
function wildcardEmitSources(projectRoot, runtime, sourceExtensions, moduleSuffixes) {
  const sources: any[] = []

  for (const pattern of stringsIn(runtime)) {
    if (!pattern.includes('*')) {
      continue
    }

    if ((pattern.match(/\*/g) ?? []).length > 1) {
      throw new Error(`wildcard runtime target uses more than one wildcard: ${pattern}`)
    }

    const rel = pattern.replace(/^\.\//, '')
    const marker = rel.indexOf('*')
    const prefix = rel.slice(0, marker)
    const suffix = rel.slice(marker + 1)
    const root = join(projectRoot, prefix || '.')
    let files

    try {
      files = collectFiles(root)
    } catch {
      continue
    }

    for (const file of files) {
      const relativePath = relative(projectRoot, file).replaceAll(sep, '/')

      if (
        !relativePath.startsWith(prefix) ||
        !relativePath.endsWith(suffix) ||
        relativePath.length <= prefix.length + suffix.length ||
        !Object.hasOwn(sourceExtensions, extname(file).toLowerCase()) ||
        /\.d\.[cm]?ts$/i.test(file) ||
        platformVariantOf(file, moduleSuffixes, Object.keys(sourceExtensions))
      ) {
        continue
      }

      sources.push(file)
    }
  }

  return sources
}

function runTarget(projectRoot, args) {
  const { project, target, sourceExtensions, overrides } = configOptions(
    projectRoot,
    args.project,
    args.target,
  )

  const requireModule = createRequire(import.meta.url)
  const ts = requireModule('typescript-classic')
  const { outDir, options, rootDir, fileNames } = readProjectConfig(
    ts,
    project,
    projectRoot,
    target,
  )

  if (target) {
    for (const [subpath, entry] of Object.entries<any>(target.entrypoints)) {
      const source = resolve(projectRoot, entry.source)
      const sibling = platformVariantOf(
        source,
        options.moduleSuffixes,
        Object.keys(sourceExtensions),
      )

      if (sibling) {
        throw new Error(
          `entrypoint ${subpath} source ${entry.source} is a platform variant; generate declarations from the unsuffixed contract ${relative(projectRoot, sibling)}`,
        )
      }
    }
  }

  const rootSources = target
    ? [
        ...new Set([
          ...Object.values<any>(target.entrypoints).map((entry) =>
            resolve(projectRoot, entry.source),
          ),
          ...Object.values<any>(target.entrypoints).flatMap((entry) =>
            wildcardEmitSources(
              projectRoot,
              entry.runtime,
              sourceExtensions,
              options.moduleSuffixes,
            ),
          ),
        ]),
      ]
    : fileNames

  const overrideFiles = new Set(Object.keys(overrides).map(normalize))
  const temporaryRoot = mkdtempSync(join(tmpdir(), 'tsrx-typegen-'))
  const temporaryOut = join(temporaryRoot, 'types')
  const outputDir = temporaryOut

  try {
    const emitted = emitDeclarations(
      ts,
      requireModule,
      projectRoot,
      project,
      target?.name,
      rootSources,
      rootDir,
      sourceExtensions,
      outputDir,
    )

    if (!emitted) {
      return false
    }

    const { programFiles } = emitted
    const { sourceOutputs, runtimeByDeclaration } = sourceDeclarationMap(
      rootDir,
      programFiles,
      sourceExtensions,
      overrideFiles,
    )

    // TypeScript does not emit declaration inputs. Preserve included, local
    // declarations beside emitted modules so their references remain closed.
    for (const source of programFiles) {
      if (!/\.d\.[cm]?ts$/.test(source) || !pathInside(rootDir, source)) {
        continue
      }

      const declaration = relative(rootDir, source)

      if (sourceOutputs.has(declaration)) {
        continue
      }

      const output = join(outputDir, declaration)

      mkdirSync(dirname(output), { recursive: true })
      writeFileSync(output, readFileSync(source))
    }

    const generated = normalizeOutput(ts, outputDir, sourceExtensions, runtimeByDeclaration)
    const managedOverrides = applyOverrides(ts, projectRoot, outDir, generated, overrides)

    verifySourceDeclarations(generated, sourceOutputs)

    const oldFiles = previousManifest(outDir)

    verifyPublicTypes(projectRoot, generated, outDir, target, sourceOutputs)
    if (args.check) {
      const errors = compareOutput(outDir, generated, oldFiles, managedOverrides)

      if (errors.length) {
        for (const error of errors) {
          console.error(`tsrx-typegen: ${error}`)
        }

        return false
      }

      console.log(`tsrx-typegen: ${generated.size} declaration file(s) are current`)
    } else {
      writeOutput(outDir, generated, oldFiles, managedOverrides)
      console.log(
        `tsrx-typegen: wrote ${generated.size} declaration file(s) to ${relative(projectRoot, outDir) || outDir}`,
      )
    }

    return true
  } finally {
    rmSync(temporaryRoot, { recursive: true, force: true })
  }
}

function run() {
  const args = parseArgs(process.argv.slice(2))
  const projectRoot = process.cwd()

  if (!args.packCheck) {
    if (!runTarget(projectRoot, args)) {
      process.exitCode = 1
    }

    return
  }

  const { names, targets } = configuredTargetNames(projectRoot, args.target)

  for (const target of names) {
    if (targets[target]?.emit === false) {
      continue
    }

    if (!runTarget(projectRoot, { ...args, target, check: true })) {
      process.exitCode = 1
      return
    }
  }

  const ts = createRequire(import.meta.url)('typescript-classic')

  checkPackedPackage(projectRoot, ts)
}

try {
  run()
} catch (error) {
  console.error(`tsrx-typegen: ${error.message}`)
  process.exitCode = 1
}
