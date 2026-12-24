// Matches a pasted job description against the proof already on the homepage, entirely in the browser.
// Each term points at page elements (refs) instead of carrying copy, so the dialog quotes the page itself:
// every locale for free, and one fact keeps one wording. Pure, with no imports, so tests load it directly.
//
// Ref grammar, resolved against the DOM by FitDialog:
//   xp:<role>:<n> | xp:<role>:scope | xp:<role>:tech   an Experience bullet, scope line or tech line
//   case:<key>:d<n> | case:<key>:o<n>                  a case file decision or outcome
//   stack:<n>                                         a "What I build with" row
//   pm:<name>                                         a smaller project's proof line

export interface FitTerm {
  id: string
  /** Shown as is in every locale unless FitWords.terms overrides it. */
  label: string
  /** Phrases in EN and VI, written already normalized (lowercase, no diacritics). */
  phrases: string[]
  /** Strongest proof first. Empty: a skill job descriptions ask for that the site has no proof of. */
  refs: string[]
}

export const FIT_TERMS: FitTerm[] = [
  // Leading people and delivery
  { id: 'leadership', label: 'Team leadership', phrases: ['tech lead', 'team lead', 'technical lead', 'lead engineer', 'leadership', 'lead a team', 'leading a team', 'lead the team', 'people management', 'engineering manager', 'manage a team', 'managing a team', 'head of engineering', 'truong nhom', 'quan ly team', 'quan ly doi', 'quan ly nhom', 'dan dat', 'lanh dao'], refs: ['xp:ndsvn:scope', 'xp:zaloLead:scope', 'xp:primedata:4', 'case:logiup:ctx'] },
  { id: 'hiring', label: 'Hiring and interviews', phrases: ['hiring', 'recruiting', 'recruitment', 'interview', 'interviews', 'interviewing', 'tuyen dung', 'phong van'], refs: ['xp:ndsvn:0'] },
  { id: 'mentoring', label: 'Mentoring and growing engineers', phrases: ['mentor', 'mentoring', 'coaching', 'coach', 'grow engineers', 'competency', 'kem cap', 'dao tao', 'huong dan'], refs: ['xp:ndsvn:0', 'pm:Vietnam Australia Center', 'xp:zaloSenior:0'] },
  { id: 'process', label: 'Engineering process', phrases: ['agile', 'scrum', 'kanban', 'engineering process', 'development process', 'release management', 'rfc', 'runbook', 'playbook', 'sdlc', 'quy trinh'], refs: ['xp:ndsvn:0'] },
  { id: 'crossTeam', label: 'Working across teams', phrases: ['cross functional', 'cross team', 'stakeholder', 'stakeholders', 'collaborate with product', 'work closely with', 'phoi hop', 'lam viec voi cac team', 'lam viec voi nhieu team'], refs: ['xp:zaloLead:0', 'case:bonbon:ctx'] },
  { id: 'ownership', label: 'Ownership end to end', phrases: ['ownership', 'end to end', 'end-to-end', 'take ownership', 'own the', 'chiu trach nhiem', 'lam chu'], refs: ['xp:zaloLead:scope', 'xp:ndsvn:4', 'case:logiup:ctx'] },
  { id: 'startup', label: 'Zero to one, startups', phrases: ['startup', 'start up', '0 to 1', 'zero to one', 'from scratch', 'greenfield', 'mvp', 'founder', 'founding engineer', 'khoi nghiep', 'tu dau'], refs: ['case:bonbon:o2', 'xp:primedata:0', 'case:bonbon:o1'] },
  { id: 'product', label: 'Product sense and metrics', phrases: ['product mindset', 'product sense', 'product thinking', 'data driven', 'data-driven', 'a/b test', 'ab test', 'experiment', 'product analytics', 'kpi', 'okr', 'tu duy san pham'], refs: ['xp:zaloLead:3', 'xp:ndsvn:5', 'xp:primedata:3'] },

  // Reliability and operations
  { id: 'reliability', label: 'Reliability', phrases: ['reliability', 'reliable', 'high availability', 'resilien', 'incident', 'on call', 'on-call', 'sre', 'uptime', 'fault tolerant', 'do on dinh', 'on dinh'], refs: ['xp:zaloLead:0', 'xp:zaloLead:1', 'xp:ndsvn:4'] },
  { id: 'observability', label: 'Observability and logging', phrases: ['observability', 'monitoring', 'logging', 'tracing', 'telemetry', 'metrics', 'grafana', 'prometheus', 'datadog', 'sentry', 'giam sat'], refs: ['xp:zaloLead:4', 'xp:ndsvn:5', 'xp:zaloSenior:4'] },
  { id: 'performance', label: 'Performance', phrases: ['performance', 'optimization', 'optimisation', 'optimize', 'latency', 'hieu nang', 'toi uu'], refs: ['xp:zaloLead:1', 'xp:primedata:1', 'xp:zaloSenior:2'] },
  { id: 'scale', label: 'Products at scale', phrases: ['scale', 'scalable', 'scalability', 'high traffic', 'large scale', 'millions of users', 'high load', 'he thong lon', 'luong truy cap lon', 'trieu nguoi dung'], refs: ['xp:zaloLead:scope', 'xp:zaloSenior:scope', 'case:bonbon:ctx'] },
  { id: 'testing', label: 'Automated testing', phrases: ['testing', 'test automation', 'automated test', 'unit test', 'integration test', 'e2e', 'end to end test', 'tdd', 'bdd', 'playwright', 'cypress', 'jest', 'kiem thu'], refs: ['xp:zaloLead:2', 'xp:primedata:3', 'stack:5'] },
  { id: 'cicd', label: 'CI/CD and releases', phrases: ['ci/cd', 'ci cd', 'cicd', 'continuous integration', 'continuous delivery', 'continuous deployment', 'devops', 'pipeline', 'github actions', 'gitlab ci', 'jenkins'], refs: ['xp:ndsvn:4', 'xp:ndsvn:0'] },
  { id: 'featureFlags', label: 'Feature flags and safe rollouts', phrases: ['feature flag', 'feature toggle', 'progressive rollout', 'progressive delivery', 'canary', 'kill switch', 'rollout', 'roll out', 'rollback'], refs: ['xp:ndsvn:1', 'case:bonbon:d2', 'xp:primedata:3'] },

  // Platform and cloud
  { id: 'kubernetes', label: 'Kubernetes', phrases: ['kubernetes', 'k8s', 'aks', 'eks', 'gke', 'helm', 'argocd', 'argo cd', 'container orchestration'], refs: ['xp:ndsvn:4', 'stack:3'] },
  { id: 'docker', label: 'Docker', phrases: ['docker', 'container', 'containers', 'containerization'], refs: ['stack:3'] },
  { id: 'aws', label: 'AWS', phrases: ['aws', 'amazon web services'], refs: ['xp:ndsvn:4'] },
  { id: 'azure', label: 'Azure', phrases: ['azure'], refs: ['xp:ndsvn:4'] },
  { id: 'gcp', label: 'Google Cloud', phrases: ['gcp', 'google cloud'], refs: [] },
  { id: 'terraform', label: 'Terraform', phrases: ['terraform', 'infrastructure as code', 'pulumi', 'cloudformation'], refs: [] },

  // Architecture
  { id: 'architecture', label: 'System architecture', phrases: ['architecture', 'architect', 'system design', 'software design', 'technical design', 'kien truc', 'thiet ke he thong'], refs: ['case:logiup:ctx', 'xp:ndsvn:3', 'case:logiup:s0'] },
  { id: 'multiTenant', label: 'Multi-tenant SaaS', phrases: ['multi tenant', 'multi-tenant', 'multitenant', 'multi-tenancy', 'saas', 'tenant'], refs: ['case:logiup:ctx', 'xp:ndsvn:1', 'xp:primedata:0'] },
  { id: 'microservices', label: 'Microservices and micro-frontends', phrases: ['microservice', 'microservices', 'micro service', 'micro-frontend', 'micro frontend', 'microfrontend', 'module federation', 'service oriented'], refs: ['xp:ndsvn:3'] },
  { id: 'distributed', label: 'Distributed systems and queues', phrases: ['distributed system', 'distributed systems', 'message queue', 'event driven', 'event-driven', 'idempotent', 'idempotency', 'retry', 'queue', 'bullmq', 'rabbitmq', 'eventual consistency'], refs: ['xp:ndsvn:2', 'xp:zaloLead:0', 'stack:2'] },
  { id: 'kafka', label: 'Kafka', phrases: ['kafka'], refs: [] },
  { id: 'sync', label: 'Data sync and offline', phrases: ['sync', 'synchronization', 'synchronisation', 'offline first', 'offline-first', 'real time', 'realtime', 'real-time', 'dong bo'], refs: ['xp:zaloLead:0', 'xp:zaloLead:2'] },
  { id: 'storage', label: 'Storage and backup', phrases: ['backup', 'storage', 'file system', 'restore', 'sao luu', 'luu tru'], refs: ['xp:zaloLead:1', 'xp:zaloLead:2'] },
  { id: 'api', label: 'APIs and integrations', phrases: ['api design', 'rest api', 'restful', 'rest', 'api', 'apis', 'integration', 'integrations', 'third party', 'third-party', 'webhook', 'grpc', 'tich hop'], refs: ['xp:ndsvn:2'] },
  { id: 'graphql', label: 'GraphQL', phrases: ['graphql'], refs: [] },

  // Security and money
  { id: 'security', label: 'Security', phrases: ['security', 'secure', 'owasp', 'pentest', 'penetration test', 'encryption', 'mtls', 'bao mat'], refs: ['xp:ndsvn:2', 'case:bonbon:ctx', 'xp:zaloLead:scope'] },
  { id: 'auth', label: 'Authentication, OAuth and OIDC', phrases: ['authentication', 'authorization', 'oauth', 'oidc', 'openid', 'sso', 'single sign on', 'identity', 'iam', 'rbac', 'jwt', 'login', 'xac thuc', 'dang nhap', 'phan quyen'], refs: ['case:logiup:ctx', 'case:bonbon:d0', 'stack:4'] },
  { id: 'payments', label: 'Payments and banking', phrases: ['payment', 'payments', 'fintech', 'banking', 'bank', 'napas', 'wallet', 'thanh toan', 'ngan hang', 'vi dien tu'], refs: [] },

  // Front-end, desktop, mobile
  { id: 'frontend', label: 'Front-end', phrases: ['frontend', 'front end', 'front-end', 'web app', 'web application', 'ui engineering', 'giao dien'], refs: ['xp:zaloSenior:1', 'xp:primedata:0', 'stack:0'] },
  { id: 'react', label: 'React', phrases: ['react', 'reactjs', 'react.js', 'redux', 'hooks'], refs: ['xp:ndsvn:3', 'xp:zaloLead:tech', 'pm:Vietnam Australia Center'] },
  { id: 'typescript', label: 'TypeScript', phrases: ['typescript', 'ts'], refs: ['xp:zaloLead:tech', 'stack:0'] },
  { id: 'javascript', label: 'JavaScript', phrases: ['javascript', 'js', 'es6', 'ecmascript'], refs: ['xp:primedata:1', 'xp:propman:scope'] },
  { id: 'nextjs', label: 'Next.js', phrases: ['next.js', 'nextjs', 'next js', 'ssr', 'server side rendering'], refs: ['xp:primedata:tech'] },
  { id: 'angular', label: 'Angular', phrases: ['angular'], refs: ['xp:ndsvn:3'] },
  { id: 'vue', label: 'Vue', phrases: ['vue', 'vue.js', 'vuejs', 'nuxt'], refs: [] },
  { id: 'designSystem', label: 'Design systems', phrases: ['design system', 'component library', 'storybook', 'ui kit', 'ui library'], refs: ['xp:zaloSenior:0'] },
  { id: 'desktop', label: 'Desktop apps (Electron)', phrases: ['electron', 'desktop app', 'desktop application', 'desktop client', 'cross platform desktop', 'ung dung desktop'], refs: ['xp:zaloLead:scope', 'case:logiup:ctx'] },
  { id: 'mobile', label: 'Mobile', phrases: ['mobile', 'react native', 'android', 'ios', 'mini app', 'kotlin', 'di dong'], refs: ['case:bonbon:ctx', 'xp:zaloSenior:2', 'xp:primedata:1'] },
  { id: 'flutter', label: 'Flutter', phrases: ['flutter', 'dart'], refs: [] },
  { id: 'swift', label: 'Swift', phrases: ['swift', 'swiftui', 'objective-c'], refs: [] },

  // Back-end languages and data
  { id: 'node', label: 'Node.js', phrases: ['node.js', 'nodejs', 'node js', 'express', 'nestjs', 'nest.js'], refs: ['xp:zaloLead:tech', 'stack:1'] },
  { id: 'python', label: 'Python', phrases: ['python', 'fastapi', 'django', 'flask'], refs: ['stack:1'] },
  { id: 'dotnet', label: '.NET and C#', phrases: ['.net', 'dotnet', 'c#', 'asp.net', 'csharp'], refs: ['xp:ndsvn:1', 'xp:ndsvn:tech'] },
  { id: 'java', label: 'Java and Spring', phrases: ['java', 'spring', 'spring boot', 'springboot'], refs: ['xp:splus:scope', 'stack:1'] },
  { id: 'go', label: 'Go', phrases: ['golang', 'go lang', 'go language'], refs: ['stack:1', 'stack:5'] },
  { id: 'rust', label: 'Rust', phrases: ['rust'], refs: [] },
  { id: 'php', label: 'PHP', phrases: ['php', 'laravel'], refs: [] },
  { id: 'sql', label: 'SQL databases', phrases: ['sql', 'postgresql', 'postgres', 'mysql', 'relational database', 'rdbms', 'co so du lieu'], refs: ['stack:2'] },
  { id: 'redis', label: 'Redis', phrases: ['redis', 'caching', 'cache'], refs: ['stack:2'] },
  { id: 'nosql', label: 'MongoDB / NoSQL', phrases: ['mongodb', 'mongo', 'nosql', 'dynamodb', 'cassandra'], refs: [] },
  { id: 'search', label: 'Elasticsearch', phrases: ['elasticsearch', 'elastic search', 'opensearch', 'solr'], refs: [] },
  { id: 'dataPlatform', label: 'Data platforms and tracking SDKs', phrases: ['cdp', 'customer data', 'data platform', 'sdk', 'tracking', 'analytics platform', 'event tracking'], refs: ['xp:primedata:1', 'xp:primedata:0'] },
  { id: 'bigData', label: 'Big data (Spark, Hadoop)', phrases: ['spark', 'hadoop', 'big data', 'data lake', 'airflow', 'flink'], refs: [] },

  // AI
  { id: 'ai', label: 'AI and LLM features', phrases: ['llm', 'genai', 'gen ai', 'generative ai', 'artificial intelligence', 'machine learning', 'ai agent', 'ai agents', 'ai-assisted', 'ai assisted', 'openai', 'rag', 'tri tue nhan tao', 'ai/ml', 'ai engineer', 'ai features', 'ai product', 'ai products', 'ai tools', 'ai powered', 'ai-powered', 'ung dung ai'], refs: ['case:logiup:s1', 'case:logiup:s2', 'xp:ndsvn:6'] },
]

/** Typical asks per role, for visitors who pick a role instead of pasting a description. */
export const FIT_PRESETS: Record<string, string[]> = {
  techLead: ['leadership', 'architecture', 'process', 'reliability', 'testing', 'cicd', 'featureFlags', 'mentoring', 'react', 'typescript', 'node', 'kafka'],
  staff: ['architecture', 'multiTenant', 'distributed', 'reliability', 'security', 'auth', 'observability', 'kubernetes', 'aws', 'api', 'kafka', 'terraform'],
  fullstack: ['frontend', 'react', 'typescript', 'nextjs', 'node', 'api', 'sql', 'product', 'testing', 'cicd', 'graphql', 'nosql'],
  manager: ['leadership', 'hiring', 'mentoring', 'process', 'crossTeam', 'ownership', 'product', 'reliability', 'observability', 'terraform'],
}

interface FitResult {
  /** Terms with proof on the page, in the order the description first mentions them. */
  matched: FitTerm[]
  /** Terms the description asks for that the page has no proof of. */
  gaps: FitTerm[]
}

/** Lowercase, Vietnamese diacritics removed, punctuation other than + # . / - turned into spaces. */
function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9+#./-]+/g, ' ')
    .replace(/\s+/g, ' ')
}

// Wording nearly every job ad has, in which a skill's name means something else. Removed before matching,
// so nobody reads "React" out of "react quickly" or "Hiring" out of the ad's own interview steps.
const NOT_SKILLS = new RegExp(
  `(?<![a-z0-9])(?:${[
    'react (?:quickly|fast|calmly|well|to (?:changes?|changing|new|feedback|incidents?|issues|customers?|users?|market))',
    'express (?:yourself|themselves|your|their|an?|ideas?|thoughts|opinions?|interest|complex|clearly|written)',
    '(?:the )?rest of|take a rest',
    '(?:in |start |this |next )?spring (?:19|20)\\d\\d',
    'swift (?:delivery|decisions?|actions?|response|resolution)',
    '(?:gender|sexual|racial|cultural|brand) identity',
    'performance (?:review|reviews|bonus|bonuses|appraisal|based|related|management)',
    '(?:social|job|financial) security',
    'bank (?:holidays?|transfer)|your bank account',
    'at the helm',
    'scale (?:the|our|your|their) (?:business|company|team|organi[sz]ation)',
    '(?:paid|free|on the job|onboarding) training',
    'mobile (?:phone|allowance)',
    'time zones?',
    'container of',
    'we (?:design|improve|build|run|keep) our interview process|(?<!(?:lead|leading|run|running|own|owning|design|improve|build|shape) (?:the |our |an? )?)interview (?:process|steps?|stages?|rounds?)|our (?:hiring|recruitment|recruiting) (?:process|team)',
    '(?:first|second|final|phone|online|onsite) interview',
    'interviews? (?:is|are|will|takes?)|(?<!(?:(?:run|runn|conduct|lead|own|support)(?:ing)?|part in|participat(?:e|ing) in|help(?:ing)?(?: with)?) (?:[a-z]+ ){0,2})interviews? (?:via|on|at)',
    '(?:quy trinh|dia diem|lich|vong|hinh thuc|thoi gian|buoi) phong van',
    'phong van (?:online|truc tiep|vong|tai)',
    '(?:duoc|chuong trinh|co) (?:dao tao|huong dan)(?: va huong dan)?(?! (?:(?:cho|cac|ban) )*(?:junior|fresher|intern|thanh vien|team|dev))',
    '(?:qua|tai khoan) ngan hang',
    '(?:thuong|danh gia) hieu (?:suat|nang)',
    '(?:moi truong|cong viec|thu nhap|luong) (?:lam viec )?on dinh',
  ].join('|')})(?![a-z0-9])`,
  'g',
)

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, String.raw`\$&`)

// A phrase counts only as a whole word: "ts" must not fire inside "results", "js" not inside "node.js".
const PATTERNS = new Map(
  FIT_TERMS.map((term) => [
    term.id,
    new RegExp(`(?:^|[^a-z0-9.])(?:${term.phrases.map(escape).join('|')})(?=$|[^a-z0-9#+])`),
  ]),
)

const firstIndex = (text: string, term: FitTerm): number => {
  const hit = PATTERNS.get(term.id)!.exec(text)
  return hit ? hit.index : -1
}

export function matchJob(description: string): FitResult {
  const text = ` ${normalizeText(description)} `.replace(NOT_SKILLS, ' , ')
  const hits = FIT_TERMS.map((term) => ({ term, at: firstIndex(text, term) }))
    .filter((hit) => hit.at >= 0)
    .sort((a, b) => a.at - b.at)
    .map((hit) => hit.term)
  return {
    matched: hits.filter((term) => term.refs.length > 0),
    gaps: hits.filter((term) => term.refs.length === 0),
  }
}

export function matchPreset(preset: string): FitResult {
  const terms = (FIT_PRESETS[preset] ?? [])
    .map((id) => FIT_TERMS.find((term) => term.id === id))
    .filter((term): term is FitTerm => Boolean(term))
  return {
    matched: terms.filter((term) => term.refs.length > 0),
    gaps: terms.filter((term) => term.refs.length === 0),
  }
}
