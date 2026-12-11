import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

type TrafficLight = '🟢 VERDE' | '🟡 AMARILLO' | '🔴 ROJO'

interface AuditCheck {
  readonly section: 'React y TypeScript' | 'Arquitectura Hexagonal' | 'Calidad y Entregables'
  readonly criterion: string
  readonly status: TrafficLight
  readonly detail: string
  readonly fixHint?: string
}

const ROOT: string = process.cwd()

function exists(relPath: string): boolean {
  return fs.existsSync(path.join(ROOT, relPath))
}

function readText(relPath: string): string {
  const fullPath = path.join(ROOT, relPath)
  return fs.existsSync(fullPath) ? fs.readFileSync(fullPath, 'utf8') : ''
}

function collectFiles(dir: string, extList: readonly string[] = ['.ts', '.tsx']): string[] {
  const fullDir = path.join(ROOT, dir)
  if (!fs.existsSync(fullDir)) {
    return []
  }

  const results: string[] = []
  for (const entry of fs.readdirSync(fullDir, { withFileTypes: true })) {
    const res = path.join(fullDir, entry.name)
    if (entry.isDirectory()) {
      results.push(...collectFiles(path.relative(ROOT, res), extList))
    } else if (extList.some((ext) => entry.name.endsWith(ext))) {
      results.push(res)
    }
  }
  return results
}

function scanFiles(files: readonly string[], regex: RegExp): string[] {
  const matches: string[] = []
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8')
    if (regex.test(content)) {
      matches.push(path.relative(ROOT, file))
    }
  }
  return matches
}

function runCommand(cmd: string): boolean {
  try {
    execSync(cmd, { stdio: 'pipe' })
    return true
  } catch {
    return false
  }
}

const domainFiles = collectFiles('src/domain')
const appFiles = collectFiles('src/application')
const infraFiles = collectFiles('src/infrastructure')
const presFiles = collectFiles('src/presentation')
const sharedFiles = collectFiles('src/shared')

const componentFiles = collectFiles('src/presentation/components')
const pageFiles = collectFiles('src/presentation/pages')
const uiFiles = [...componentFiles, ...pageFiles]
const hookFiles = collectFiles('src/presentation/hooks')
const allSrcFiles = [...domainFiles, ...appFiles, ...infraFiles, ...presFiles, ...sharedFiles]
const jsFilesInSrc = collectFiles('src', ['.js', '.jsx', '.mjs', '.cjs'])

const tsConfigContent = `${readText('tsconfig.json')}\n${readText('tsconfig.app.json')}`
const hasStrictTs = /"strict"\s*:\s*true/.test(tsConfigContent)
const hasStrictExtras =
  /"noUncheckedIndexedAccess"\s*:\s*true/.test(tsConfigContent) ||
  /"exactOptionalPropertyTypes"\s*:\s*true/.test(tsConfigContent)

const classComponents = scanFiles(presFiles, /extends\s+(React\.)?(Pure)?Component\b/)
const anyUsages = scanFiles(
  [...allSrcFiles, ...collectFiles('tests')],
  /:\s*any\b|as\s+any\b|<any>|\bany\[\]|@ts-ignore|@ts-nocheck|as\s+unknown\s+as/,
)
const directNetworkInUi = scanFiles(
  presFiles,
  /\bfetch\s*\(|from\s+['"]axios['"]|new\s+XMLHttpRequest|localStorage\.|sessionStorage\./,
)
const renderOptimizations = scanFiles(presFiles, /\b(useMemo|useCallback|React\.memo|memo)\b/)
const abortSupport = scanFiles(allSrcFiles, /\b(AbortController|AbortSignal)\b/)
const typedErrorsAndStates = scanFiles(
  allSrcFiles,
  /\b(DomainError|PaginatedResult|isLoading|isSubmitting|statusCode|fieldErrors)\b/,
)

const requiredFolders = [
  'src/domain',
  'src/application',
  'src/infrastructure',
  'src/presentation',
  'src/shared',
]
const missingFolders = requiredFolders.filter((folder) => !exists(folder))

const domainLeaks = scanFiles(
  domainFiles,
  /from\s+['"](react|react-dom|axios|@application|@infrastructure|@presentation|\.\.\/(application|infrastructure|presentation))/,
)
const appLeaks = scanFiles(
  appFiles,
  /from\s+['"](react|react-dom|axios|@infrastructure|@presentation|\.\.\/(infrastructure|presentation))/,
)
const presInfraLeaks = scanFiles(
  presFiles.filter((file) => !file.includes(`${path.sep}context${path.sep}`)),
  /from\s+['"](@infrastructure|\.\.\/\.\.\/infrastructure)/,
)

const hasDomainEntity = scanFiles(domainFiles, /export\s+interface\s+SupportRequest\b/).length > 0
const hasPortContract = scanFiles(appFiles, /export\s+interface\s+\w*(Port|Repository)\b/).length > 0
const hasListUseCase = scanFiles(appFiles, /class\s+List\w*UseCase\b|function\s+list\w*/i).length > 0
const hasUpdateUseCase =
  scanFiles(appFiles, /class\s+Update\w*UseCase\b|function\s+update\w*/i).length > 0
const hasConcreteRepo = scanFiles(infraFiles, /implements\s+\w*(Port|Repository)\b/).length > 0
const hasMockStrategy = scanFiles(infraFiles, /InMemory\w*Adapter|Mock\w*Adapter|VITE_USE_MOCK/).length >= 2

const checks: readonly AuditCheck[] = [
  {
    section: 'React y TypeScript',
    criterion: 'Componentes funcionales (0 componentes de clase) y stack 100% TypeScript',
    status: classComponents.length === 0 && jsFilesInSrc.length === 0 ? '🟢 VERDE' : '🔴 ROJO',
    detail:
      classComponents.length === 0 && jsFilesInSrc.length === 0
        ? `${String(uiFiles.length)} componentes/páginas funcionales en .tsx y 0 archivos .js`
        : `Clases o JS detectados: ${[...classComponents, ...jsFilesInSrc].join(', ')}`,
    fixHint: 'Convierte componentes de clase a funciones y renombra archivos .js/.jsx a .ts/.tsx.',
  },
  {
    section: 'React y TypeScript',
    criterion: 'TypeScript estricto activo ("strict": true) y compilación limpia (tsc -b)',
    status: hasStrictTs && runCommand('npx tsc -b') ? (hasStrictExtras ? '🟢 VERDE' : '🟡 AMARILLO') : '🔴 ROJO',
    detail: hasStrictTs
      ? hasStrictExtras
        ? 'tsconfig con strict + noUncheckedIndexedAccess/exactOptionalPropertyTypes y tsc -b sin errores'
        : 'strict activo y tsc -b pasa; puedes reforzar con noUncheckedIndexedAccess'
      : 'Falta "strict": true o tsc -b reporta errores de tipos',
    fixHint: 'Activa "strict": true en tsconfig.app.json y corrige los errores reportados por npx tsc -b.',
  },
  {
    section: 'React y TypeScript',
    criterion: 'Evitar uso de "any" en todo el código fuente',
    status: anyUsages.length === 0 ? '🟢 VERDE' : '🔴 ROJO',
    detail:
      anyUsages.length === 0
        ? '0 ocurrencias de tipo any detectadas'
        : `Uso de any detectado en: ${anyUsages.join(', ')}`,
    fixHint: 'Reemplaza any por tipos explícitos, genéricos o unknown con type guards.',
  },
  {
    section: 'React y TypeScript',
    criterion: 'Separación de presentación (UI) y lógica (custom hooks + casos de uso)',
    status:
      uiFiles.length === 0
        ? '🟡 AMARILLO'
        : hookFiles.length >= 2 && directNetworkInUi.length === 0
          ? '🟢 VERDE'
          : '🟡 AMARILLO',
    detail:
      uiFiles.length === 0
        ? 'Aún no se han creado componentes/páginas en src/presentation/ (pendiente Etapa 2)'
        : `${String(hookFiles.length)} custom hooks extraídos y ${String(uiFiles.length)} componentes visuales limpios`,
    fixHint: 'Mueve estados complejos, efectos y mutaciones de componentes hacia src/presentation/hooks/.',
  },
  {
    section: 'React y TypeScript',
    criterion: 'Prevención de renders innecesarios (useMemo, useCallback, React.memo)',
    status: presFiles.length === 0 ? '🟡 AMARILLO' : renderOptimizations.length >= 2 ? '🟢 VERDE' : '🟡 AMARILLO',
    detail:
      renderOptimizations.length > 0
        ? `Memorización detectada en: ${renderOptimizations.join(', ')}`
        : 'Pendiente aplicar useCallback/useMemo en callbacks de filtros, tablas y Context',
    fixHint: 'Memoriza el valor del Context provider y handlers pasados a filas de tabla/filtros.',
  },
  {
    section: 'React y TypeScript',
    criterion: 'Cancelación de solicitudes en vuelo (AbortController / AbortSignal)',
    status: abortSupport.length >= 3 ? '🟢 VERDE' : abortSupport.length >= 1 ? '🟡 AMARILLO' : '🔴 ROJO',
    detail: `Soporte de AbortController/AbortSignal presente en ${String(abortSupport.length)} archivos`,
    fixHint: 'Crea un AbortController dentro del useEffect de useSupportRequests y abórtalo en el cleanup.',
  },
  {
    section: 'React y TypeScript',
    criterion: 'Tipado estricto de respuestas, errores y estados de carga/mutación',
    status: typedErrorsAndStates.length >= 3 ? '🟢 VERDE' : '🟡 AMARILLO',
    detail: `Contratos de respuesta/error/estado detectados en ${String(typedErrorsAndStates.length)} archivos`,
    fixHint: 'Usa PaginatedResult<T>, DomainError con statusCode/fieldErrors y estados explícitos.',
  },
  {
    section: 'Arquitectura Hexagonal',
    criterion: 'Separación mínima en 5 capas (domain, application, infrastructure, presentation, shared)',
    status: missingFolders.length === 0 ? '🟢 VERDE' : '🔴 ROJO',
    detail:
      missingFolders.length === 0
        ? 'Las 5 capas existen en src/'
        : `Faltan carpetas: ${missingFolders.join(', ')}`,
    fixHint: 'Crea las carpetas faltantes dentro de src/.',
  },
  {
    section: 'Arquitectura Hexagonal',
    criterion: 'UI desacoplada: presentation/ no usa fetch/Axios ni detalles de infraestructura',
    status: directNetworkInUi.length === 0 && presInfraLeaks.length === 0 ? '🟢 VERDE' : '🔴 ROJO',
    detail:
      directNetworkInUi.length === 0 && presInfraLeaks.length === 0
        ? '0 llamadas directas a fetch/Axios/storage ni imports de adaptadores en UI'
        : `Fugas detectadas en: ${[...directNetworkInUi, ...presInfraLeaks].join(', ')}`,
    fixHint: 'Consume únicamente los casos de uso inyectados desde UseCasesContext.',
  },
  {
    section: 'Arquitectura Hexagonal',
    criterion: 'Regla de dependencia: domain/ y application/ libres de React e infraestructura',
    status:
      domainFiles.length > 0 && appFiles.length > 0 && domainLeaks.length === 0 && appLeaks.length === 0
        ? '🟢 VERDE'
        : '🔴 ROJO',
    detail:
      domainLeaks.length === 0 && appLeaks.length === 0
        ? `Núcleo aislado (${String(domainFiles.length)} archivos en domain, ${String(appFiles.length)} en application)`
        : `Dependencias prohibidas en: ${[...domainLeaks, ...appLeaks].join(', ')}`,
    fixHint: 'Elimina cualquier import de react, axios o infrastructure dentro de domain/ y application/.',
  },
  {
    section: 'Arquitectura Hexagonal',
    criterion: 'Piezas mínimas del núcleo: Entidad de dominio + Puerto/Contrato',
    status: hasDomainEntity && hasPortContract ? '🟢 VERDE' : '🔴 ROJO',
    detail: `Entidad SupportRequest: ${hasDomainEntity ? 'OK' : 'Falta'} | Puerto SupportRequestPort: ${hasPortContract ? 'OK' : 'Falta'}`,
    fixHint: 'Define SupportRequest en src/domain/models/ y SupportRequestPort en src/application/ports/.',
  },
  {
    section: 'Arquitectura Hexagonal',
    criterion: 'Casos de uso requeridos: Listar (list) y Actualizar (update)',
    status: hasListUseCase && hasUpdateUseCase ? '🟢 VERDE' : '🔴 ROJO',
    detail: `ListUseCase: ${hasListUseCase ? 'OK' : 'Falta'} | UpdateUseCase: ${hasUpdateUseCase ? 'OK' : 'Falta'}`,
    fixHint:
      'Implementa ListSupportRequestsUseCase y UpdateSupportRequestUseCase en src/application/use-cases/.',
  },
  {
    section: 'Arquitectura Hexagonal',
    criterion: 'Implementación concreta de repositorio + estrategia de intercambio API / Mock',
    status:
      hasConcreteRepo && hasMockStrategy
        ? exists('src/infrastructure/di/container.ts') ||
          exists('src/infrastructure/http/http-support-request.adapter.ts')
          ? '🟢 VERDE'
          : '🟡 AMARILLO'
        : '🔴 ROJO',
    detail: `Implementación de Puerto: ${hasConcreteRepo ? 'OK' : 'Falta'} | Estrategia Mock/Env: ${hasMockStrategy ? 'OK' : 'Falta'}`,
    fixHint: 'Crea HttpSupportRequestAdapter, InMemorySupportRequestAdapter y el selector en container.ts.',
  },
  {
    section: 'Calidad y Entregables',
    criterion: 'Pruebas automatizadas (Vitest) + entregables SQL y AWS',
    status:
      runCommand('npx vitest run') &&
      exists('database/schema.sql') &&
      exists('database/queries.sql') &&
      exists('docs/architecture.md')
        ? '🟢 VERDE'
        : '🟡 AMARILLO',
    detail: 'Verifica tests en verde y archivos database/ + docs/ antes de la entrega final',
    fixHint: 'Completa las Etapas 2, 3 y 4 para llevar este indicador a verde.',
  },
]

console.log('\n====================================================================')
console.log('  SEMÁFORO DE AUDITORÍA TÉCNICA — REACT/TS + ARQUITECTURA HEXAGONAL')
console.log('====================================================================')

const sections: ReadonlyArray<AuditCheck['section']> = [
  'React y TypeScript',
  'Arquitectura Hexagonal',
  'Calidad y Entregables',
]

for (const section of sections) {
  console.log(`\n📌 ${section.toUpperCase()}`)
  console.log('--------------------------------------------------------------------')
  for (const item of checks.filter((check) => check.section === section)) {
    console.log(`${item.status}  ${item.criterion}`)
    console.log(`         Detalle: ${item.detail}`)
    if (item.status !== '🟢 VERDE' && item.fixHint !== undefined) {
      console.log(`         Acción:  ${item.fixHint}`)
    }
  }
}

const redCount = checks.filter((check) => check.status === '🔴 ROJO').length
const yellowCount = checks.filter((check) => check.status === '🟡 AMARILLO').length
const greenCount = checks.filter((check) => check.status === '🟢 VERDE').length

console.log('\n====================================================================')
console.log(
  `  RESUMEN: 🟢 ${String(greenCount)} Verdes | 🟡 ${String(yellowCount)} Amarillos | 🔴 ${String(redCount)} Rojos`,
)
console.log(
  `  ESTADO:  ${redCount > 0 ? '🔴 BLOQUEADO — Corrige los criterios en rojo' : '🟢 ARQUITECTURA Y TIPADO VALIDADO'}`,
)
console.log('====================================================================\n')

process.exit(redCount > 0 ? 1 : 0)
