// Words of the fit dialog and the forwarded brief. They ship with the dialog's lazy chunk, so the homepage
// HTML and its first JS carry none of them. Term labels that are product names (React, AWS) stay as is.

export interface FitWords {
  title: string
  intro: string
  placeholder: string
  orPick: string
  presets: Record<'techLead' | 'staff' | 'fullstack' | 'manager', string>
  /** {matched} and {total} are replaced. */
  summaryJob: string
  summaryRole: string
  empty: string
  none: string
  show: string
  listed: string
  gapsTitle: string
  gapsNote: string
  emailMe: string
  copyBrief: string
  copied: string
  share: string
  copyFailed: string
  close: string
  brief: {
    /** {matched} and {total} are replaced. */
    fit: string
    proof: string
    resume: string
  }
  terms: Record<string, string>
}

const EN: FitWords = {
  title: 'Does this profile fit your role?',
  intro: 'Paste the job description. It is read in this browser only: nothing is sent or saved.',
  placeholder: 'Paste the job description here',
  orPick: 'Or pick a role',
  presets: { techLead: 'Tech Lead', staff: 'Staff / Principal', fullstack: 'Lead Fullstack', manager: 'Engineering Manager' },
  summaryJob: '{matched} of the {total} skills this description asks for have proof on this page.',
  summaryRole: '{matched} of the {total} skills this role usually asks for have proof on this page.',
  empty: 'Matches show up here as you paste, each with the line on this page that proves it.',
  none: 'No skill I track came up. Paste the full description, or pick a role.',
  show: 'Show on page',
  listed: 'Listed in my stack, no write-up yet',
  gapsTitle: 'Not shown on this page',
  gapsNote: 'Ask me about these directly.',
  emailMe: 'Email me',
  copyBrief: 'Copy a brief for your team',
  copied: 'Brief copied',
  share: 'Share',
  copyFailed: 'Your browser blocked copying.',
  close: 'Close',
  brief: {
    fit: 'Fit: {matched} of {total} skills in the job description have proof on the profile.',
    proof: 'Proof, highlighted on the profile',
    resume: 'Résumé (PDF)',
  },
  terms: {},
}

const VI: FitWords = {
  title: 'Hồ sơ này có hợp với vị trí bạn đang tuyển?',
  intro: 'Dán mô tả công việc vào đây. Nội dung chỉ được đọc trong trình duyệt này, không gửi đi và không lưu lại.',
  placeholder: 'Dán mô tả công việc (JD) vào đây',
  orPick: 'Hoặc chọn nhanh một vị trí',
  presets: { techLead: 'Tech Lead', staff: 'Staff / Principal', fullstack: 'Lead Fullstack', manager: 'Engineering Manager' },
  summaryJob: '{matched}/{total} kỹ năng JD yêu cầu có bằng chứng ngay trên trang này.',
  summaryRole: '{matched}/{total} kỹ năng vị trí này thường cần có bằng chứng ngay trên trang này.',
  empty: 'Dán JD vào là kết quả hiện ngay, mỗi kỹ năng kèm đúng dòng trên trang chứng minh nó.',
  none: 'Chưa thấy kỹ năng nào trong danh sách. Thử dán cả JD, hoặc chọn nhanh một vị trí.',
  show: 'Xem trên trang',
  listed: 'Có trong stack, chưa viết chi tiết',
  gapsTitle: 'Trang này chưa có bằng chứng',
  gapsNote: 'Những phần này bạn hỏi trực tiếp mình nhé.',
  emailMe: 'Gửi email',
  copyBrief: 'Copy tóm tắt gửi team',
  copied: 'Đã copy tóm tắt',
  share: 'Chia sẻ',
  copyFailed: 'Trình duyệt chặn copy.',
  close: 'Đóng',
  brief: {
    fit: 'Độ khớp: {matched}/{total} kỹ năng trong JD có bằng chứng trên hồ sơ.',
    proof: 'Bằng chứng, tô sáng trên hồ sơ',
    resume: 'CV (PDF)',
  },
  terms: {
    leadership: 'Dẫn dắt team',
    hiring: 'Tuyển dụng, phỏng vấn',
    mentoring: 'Kèm cặp kỹ sư',
    process: 'Quy trình kỹ thuật',
    crossTeam: 'Phối hợp nhiều team',
    ownership: 'Làm chủ từ đầu tới cuối',
    startup: 'Làm từ con số 0, startup',
    product: 'Tư duy sản phẩm, số liệu',
    reliability: 'Độ ổn định hệ thống',
    observability: 'Giám sát và log',
    performance: 'Hiệu năng',
    scale: 'Sản phẩm quy mô lớn',
    testing: 'Test tự động',
    featureFlags: 'Feature flag, rollout an toàn',
    architecture: 'Kiến trúc hệ thống',
    microservices: 'Microservices, micro-frontends',
    distributed: 'Hệ phân tán, hàng đợi',
    sync: 'Đồng bộ dữ liệu, offline',
    storage: 'Lưu trữ và sao lưu',
    api: 'API và tích hợp',
    security: 'Bảo mật',
    auth: 'Xác thực, OAuth, OIDC',
    payments: 'Thanh toán, ngân hàng',
    designSystem: 'Design system',
    desktop: 'Ứng dụng desktop (Electron)',
    sql: 'Cơ sở dữ liệu SQL',
    dataPlatform: 'Nền tảng dữ liệu, tracking SDK',
    ai: 'Tính năng AI, LLM',
  },
}

const FR: FitWords = {
  title: 'Ce profil correspond-il à votre poste ?',
  intro: "Collez l'offre d'emploi. Elle est lue dans ce navigateur uniquement : rien n'est envoyé ni enregistré.",
  placeholder: "Collez l'offre d'emploi ici",
  orPick: 'Ou choisissez un poste',
  presets: { techLead: 'Tech Lead', staff: 'Staff / Principal', fullstack: 'Lead Fullstack', manager: 'Engineering Manager' },
  summaryJob: "{matched} des {total} compétences demandées par l'offre ont une preuve sur cette page.",
  summaryRole: '{matched} des {total} compétences habituelles de ce poste ont une preuve sur cette page.',
  empty: 'Les correspondances apparaissent dès que vous collez, chacune avec la ligne de cette page qui la prouve.',
  none: "Aucune compétence suivie n'a été trouvée. Collez l'offre complète, ou choisissez un poste.",
  show: 'Voir sur la page',
  listed: 'Dans ma stack, pas encore détaillé',
  gapsTitle: 'Pas de preuve sur cette page',
  gapsNote: 'Posez-moi directement la question.',
  emailMe: "M'écrire",
  copyBrief: 'Copier un résumé pour votre équipe',
  copied: 'Résumé copié',
  share: 'Partager',
  copyFailed: 'Votre navigateur a bloqué la copie.',
  close: 'Fermer',
  brief: {
    fit: "Adéquation : {matched} des {total} compétences de l'offre ont une preuve sur le profil.",
    proof: 'Preuves, surlignées sur le profil',
    resume: 'CV (PDF)',
  },
  terms: {
    leadership: "Direction d'équipe",
    hiring: 'Recrutement et entretiens',
    mentoring: 'Mentorat',
    process: "Processus d'ingénierie",
    crossTeam: 'Travail entre équipes',
    ownership: 'Responsabilité de bout en bout',
    startup: 'De zéro à un, startups',
    product: 'Sens produit et métriques',
    reliability: 'Fiabilité',
    observability: 'Observabilité et logs',
    performance: 'Performance',
    scale: 'Produits à grande échelle',
    testing: 'Tests automatisés',
    featureFlags: 'Feature flags, déploiements sûrs',
    architecture: 'Architecture système',
    distributed: "Systèmes distribués, files d'attente",
    sync: 'Synchronisation, hors ligne',
    storage: 'Stockage et sauvegarde',
    api: 'API et intégrations',
    security: 'Sécurité',
    auth: 'Authentification, OAuth, OIDC',
    payments: 'Paiements et banque',
    desktop: 'Applications desktop (Electron)',
    sql: 'Bases de données SQL',
    dataPlatform: 'Plateformes de données, SDK de suivi',
    ai: 'Fonctionnalités IA et LLM',
  },
}

const JA: FitWords = {
  title: 'このプロフィールは募集ポジションに合っていますか?',
  intro: '求人票を貼り付けてください。内容はこのブラウザ内でのみ読み取られ、送信も保存もされません。',
  placeholder: 'ここに求人票を貼り付け',
  orPick: 'またはポジションを選択',
  presets: { techLead: 'テックリード', staff: 'Staff / Principal', fullstack: 'リード・フルスタック', manager: 'エンジニアリングマネージャー' },
  summaryJob: '求人票が求める {total} スキルのうち {matched} 件に、このページ上の裏付けがあります。',
  summaryRole: 'このポジションでよく求められる {total} スキルのうち {matched} 件に、このページ上の裏付けがあります。',
  empty: '貼り付けるとすぐに結果が表示され、各スキルを裏付けるこのページの一文も示します。',
  none: '該当するスキルが見つかりませんでした。求人票全体を貼り付けるか、ポジションを選んでください。',
  show: 'ページで見る',
  listed: '技術スタックに記載、詳細はまだ',
  gapsTitle: 'このページに裏付けがないもの',
  gapsNote: 'これらは直接お尋ねください。',
  emailMe: 'メールする',
  copyBrief: 'チーム向けの要約をコピー',
  copied: '要約をコピーしました',
  share: '共有',
  copyFailed: 'ブラウザがコピーをブロックしました。',
  close: '閉じる',
  brief: {
    fit: '適合度: 求人票の {total} スキルのうち {matched} 件にプロフィール上の裏付けあり。',
    proof: '裏付け(プロフィール上でハイライト)',
    resume: '履歴書 (PDF)',
  },
  terms: {
    leadership: 'チームリード',
    hiring: '採用・面接',
    mentoring: 'メンタリング',
    process: '開発プロセス',
    crossTeam: 'チーム横断の協働',
    ownership: 'エンドツーエンドのオーナーシップ',
    startup: 'ゼロからの立ち上げ',
    product: 'プロダクト視点と指標',
    reliability: '信頼性',
    observability: 'オブザーバビリティとログ',
    performance: 'パフォーマンス',
    scale: '大規模プロダクト',
    testing: 'テスト自動化',
    featureFlags: 'フィーチャーフラグと安全なロールアウト',
    architecture: 'システムアーキテクチャ',
    distributed: '分散システムとキュー',
    sync: 'データ同期・オフライン',
    storage: 'ストレージとバックアップ',
    api: 'API と外部連携',
    security: 'セキュリティ',
    auth: '認証 (OAuth, OIDC)',
    payments: '決済・銀行',
    desktop: 'デスクトップアプリ (Electron)',
    sql: 'SQL データベース',
    dataPlatform: 'データ基盤・トラッキング SDK',
    ai: 'AI・LLM 機能',
  },
}

const KO: FitWords = {
  title: '이 프로필이 채용 중인 포지션에 맞을까요?',
  intro: '채용 공고를 붙여 넣으세요. 내용은 이 브라우저 안에서만 읽히며 전송되거나 저장되지 않습니다.',
  placeholder: '여기에 채용 공고를 붙여 넣으세요',
  orPick: '또는 포지션 선택',
  presets: { techLead: '테크 리드', staff: 'Staff / Principal', fullstack: '리드 풀스택', manager: '엔지니어링 매니저' },
  summaryJob: '공고가 요구하는 기술 {total}개 중 {matched}개에 이 페이지의 근거가 있습니다.',
  summaryRole: '이 포지션에서 흔히 요구하는 기술 {total}개 중 {matched}개에 이 페이지의 근거가 있습니다.',
  empty: '붙여 넣는 즉시 결과가 표시되며, 각 기술을 뒷받침하는 이 페이지의 문장도 함께 보여 줍니다.',
  none: '해당하는 기술을 찾지 못했습니다. 공고 전체를 붙여 넣거나 포지션을 선택하세요.',
  show: '페이지에서 보기',
  listed: '기술 스택에 있음, 상세 설명은 아직',
  gapsTitle: '이 페이지에 근거가 없는 항목',
  gapsNote: '이 부분은 직접 물어봐 주세요.',
  emailMe: '이메일 보내기',
  copyBrief: '팀에 보낼 요약 복사',
  copied: '요약을 복사했습니다',
  share: '공유',
  copyFailed: '브라우저가 복사를 막았습니다.',
  close: '닫기',
  brief: {
    fit: '적합도: 공고의 기술 {total}개 중 {matched}개가 프로필에서 확인됩니다.',
    proof: '근거 (프로필에서 강조 표시)',
    resume: '이력서 (PDF)',
  },
  terms: {
    leadership: '팀 리딩',
    hiring: '채용과 면접',
    mentoring: '멘토링',
    process: '개발 프로세스',
    crossTeam: '팀 간 협업',
    ownership: '엔드투엔드 오너십',
    startup: '0에서 1, 스타트업',
    product: '제품 감각과 지표',
    reliability: '안정성',
    observability: '관측성과 로그',
    performance: '성능',
    scale: '대규모 제품',
    testing: '테스트 자동화',
    featureFlags: '피처 플래그, 안전한 배포',
    architecture: '시스템 아키텍처',
    distributed: '분산 시스템과 큐',
    sync: '데이터 동기화, 오프라인',
    storage: '스토리지와 백업',
    api: 'API와 연동',
    security: '보안',
    auth: '인증 (OAuth, OIDC)',
    payments: '결제와 뱅킹',
    desktop: '데스크톱 앱 (Electron)',
    sql: 'SQL 데이터베이스',
    dataPlatform: '데이터 플랫폼, 트래킹 SDK',
    ai: 'AI·LLM 기능',
  },
}

const ZH: FitWords = {
  title: '这份履历适合你在招的职位吗?',
  intro: '粘贴职位描述。内容只在这个浏览器里读取,不会发送,也不会保存。',
  placeholder: '在这里粘贴职位描述',
  orPick: '或选择一个职位',
  presets: { techLead: '技术负责人', staff: 'Staff / Principal', fullstack: '全栈负责人', manager: '工程经理' },
  summaryJob: '职位描述要求的 {total} 项技能中,有 {matched} 项在本页有佐证。',
  summaryRole: '这个职位常见的 {total} 项技能中,有 {matched} 项在本页有佐证。',
  empty: '粘贴后立即显示结果,每项技能都附上本页中证明它的那一句。',
  none: '没有找到对应的技能。请粘贴完整的职位描述,或选择一个职位。',
  show: '在页面中查看',
  listed: '列在技术栈中,尚无详细说明',
  gapsTitle: '本页暂无佐证',
  gapsNote: '这些可以直接问我。',
  emailMe: '发邮件',
  copyBrief: '复制给团队的简介',
  copied: '简介已复制',
  share: '分享',
  copyFailed: '浏览器阻止了复制。',
  close: '关闭',
  brief: {
    fit: '匹配度:职位描述中的 {total} 项技能有 {matched} 项在履历中有佐证。',
    proof: '佐证(在履历页中高亮)',
    resume: '简历 (PDF)',
  },
  terms: {
    leadership: '团队带领',
    hiring: '招聘与面试',
    mentoring: '指导工程师',
    process: '工程流程',
    crossTeam: '跨团队协作',
    ownership: '端到端负责',
    startup: '从零到一,创业',
    product: '产品意识与指标',
    reliability: '可靠性',
    observability: '可观测性与日志',
    performance: '性能',
    scale: '大规模产品',
    testing: '自动化测试',
    featureFlags: '功能开关与安全发布',
    architecture: '系统架构',
    distributed: '分布式系统与队列',
    sync: '数据同步与离线',
    storage: '存储与备份',
    api: 'API 与集成',
    security: '安全',
    auth: '认证 (OAuth, OIDC)',
    payments: '支付与银行',
    desktop: '桌面应用 (Electron)',
    sql: 'SQL 数据库',
    dataPlatform: '数据平台与埋点 SDK',
    ai: 'AI 与大模型功能',
  },
}

const WORDS: Record<string, FitWords> = { en: EN, vi: VI, fr: FR, ja: JA, ko: KO, zh: ZH }

export function fitWords(locale: string): FitWords {
  return WORDS[locale] ?? EN
}

export const fill = (template: string, values: Record<string, string | number>): string =>
  template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ''))
