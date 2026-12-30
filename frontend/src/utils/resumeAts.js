// Real-time ATS Score Analyzer & Job Description Keyword Matcher

const STRONG_ACTION_VERBS = [
  'achieved', 'architected', 'automated', 'built', 'collaborated', 'configured',
  'created', 'decreased', 'delivered', 'deployed', 'designed', 'developed',
  'drove', 'engineered', 'enhanced', 'established', 'executed', 'expanded',
  'generated', 'implemented', 'improved', 'increased', 'integrated', 'launched',
  'led', 'managed', 'migrated', 'modeled', 'optimized', 'orchestrated',
  'pioneered', 'published', 'reduced', 'refactored', 'resolved', 'scaled',
  'secured', 'shipped', 'simplified', 'spearheaded', 'streamlined', 'tested',
  'trained', 'transformed', 'upgraded', 'validated'
];

const STOP_WORDS = new Set([
  'a', 'about', 'above', 'across', 'after', 'all', 'also', 'am', 'an', 'and',
  'any', 'are', 'as', 'at', 'be', 'been', 'being', 'between', 'both', 'but',
  'by', 'can', 'could', 'day', 'did', 'do', 'does', 'during', 'each', 'either',
  'etc', 'for', 'from', 'full', 'get', 'good', 'great', 'had', 'has', 'have',
  'help', 'here', 'high', 'highly', 'how', 'if', 'in', 'including', 'into',
  'is', 'it', 'its', 'job', 'join', 'just', 'like', 'look', 'looking', 'make',
  'may', 'more', 'most', 'must', 'need', 'new', 'next', 'not', 'now', 'of',
  'off', 'on', 'one', 'only', 'or', 'other', 'our', 'out', 'over', 'own',
  'part', 'per', 'please', 'plus', 'preferred', 'qualifications', 'required',
  'requirements', 'responsibilities', 'role', 'same', 'see', 'seeking', 'should',
  'skills', 'so', 'some', 'strong', 'such', 'team', 'than', 'that', 'the',
  'their', 'them', 'then', 'there', 'these', 'they', 'this', 'those', 'through',
  'time', 'to', 'too', 'understanding', 'up', 'use', 'using', 'very', 'want',
  'we', 'well', 'were', 'what', 'when', 'where', 'which', 'while', 'who', 'will',
  'with', 'within', 'without', 'work', 'working', 'would', 'year', 'years', 'you',
  'your', 'ability', 'experience', 'knowledge', 'familiarity', 'bonus', 'nice',
  'company', 'candidate', 'candidates', 'position', 'opportunity', 'build', 'design',
  'develop', 'ensure', 'maintain', 'write', 'contribute', 'hands'
]);

const KNOWN_TECH_TOKENS = [
  'java', 'python', 'javascript', 'typescript', 'c++', 'c#', 'golang', 'go', 'rust',
  'kotlin', 'swift', 'ruby', 'php', 'scala', 'sql', 'nosql', 'bash', 'shell', 'r',
  'html', 'html5', 'css', 'css3', 'sass', 'react', 'reactjs', 'react.js', 'next.js',
  'nextjs', 'angular', 'vue', 'vuejs', 'redux', 'tailwind', 'tailwindcss', 'bootstrap',
  'node', 'nodejs', 'node.js', 'express', 'expressjs', 'spring', 'spring boot',
  'springboot', 'hibernate', 'django', 'flask', 'fastapi', 'graphql', 'rest', 'restful',
  'grpc', 'microservices', 'docker', 'kubernetes', 'k8s', 'aws', 'azure', 'gcp',
  'terraform', 'ansible', 'jenkins', 'ci/cd', 'github actions', 'git', 'github', 'gitlab',
  'linux', 'mongodb', 'postgresql', 'postgres', 'mysql', 'redis', 'elasticsearch',
  'dynamodb', 'firebase', 'supabase', 'sqlite', 'oracle', 'kafka', 'rabbitmq',
  'machine learning', 'deep learning', 'nlp', 'tensorflow', 'pytorch', 'scikit-learn',
  'pandas', 'numpy', 'opencv', 'llm', 'langchain', 'rag', 'data structures', 'algorithms',
  'dsa', 'oop', 'system design', 'distributed systems', 'operating systems', 'dbms',
  'computer networks', 'agile', 'scrum', 'jira', 'postman', 'pytest', 'junit', 'jest',
  'cypress', 'selenium', 'figma', 'power bi', 'tableau', 'excel', 'spark', 'hadoop',
  'airflow', 'snowflake', 'bigquery', 'prometheus', 'grafana', 'nginx', 'oauth', 'jwt',
  'websockets', 'webassembly', 'flutter', 'react native', 'android', 'ios'
];

export function splitSkillItems(str = '') {
  return String(str)
    .split(/[,|;\n•]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function getAllResumeText(resumeData) {
  const parts = [
    resumeData.fullName,
    resumeData.email,
    resumeData.phone,
    resumeData.location,
    resumeData.linkedin,
    resumeData.github,
    resumeData.portfolio,
    resumeData.summary,
    resumeData.skills?.languages,
    resumeData.skills?.frameworks,
    resumeData.skills?.tools,
    resumeData.skills?.core,
    ...(resumeData.education || []).flatMap((e) => [e.institution, e.degree, e.score, e.year]),
    ...(resumeData.experience || []).flatMap((e) => [e.role, e.company, e.duration, e.location, ...(e.points || [])]),
    ...(resumeData.projects || []).flatMap((p) => [p.title, p.tech, p.date, ...(p.points || [])]),
    ...(resumeData.certifications || [])
  ];
  return parts.filter(Boolean).join(' ');
}

function extractJdKeywords(jobDescription) {
  if (!jobDescription || !jobDescription.trim()) return [];
  const lower = jobDescription.toLowerCase();
  const found = new Set();

  // First extract known multi-word and single-word tech terms
  for (const term of KNOWN_TECH_TOKENS) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = term.length <= 2
      ? new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i')
      : new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
    if (regex.test(lower)) {
      found.add(term);
    }
  }

  // Also grab frequent meaningful capitalized/technical tokens from JD
  const words = lower.match(/[a-z][a-z0-9+#./-]{2,}/g) || [];
  const freq = {};
  for (const w of words) {
    const clean = w.replace(/^[./-]+|[./-]+$/g, '');
    if (!clean || STOP_WORDS.has(clean) || clean.length < 3 || /^\d+$/.test(clean)) continue;
    freq[clean] = (freq[clean] || 0) + 1;
  }

  Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .filter(([, count]) => count >= 2)
    .slice(0, 18)
    .forEach(([word]) => {
      if (found.size < 25) found.add(word);
    });

  return Array.from(found).slice(0, 25);
}

export function analyzeResumeATS(resumeData, jobDescription = '') {
  const fullText = getAllResumeText(resumeData);
  const lowerText = fullText.toLowerCase();
  const wordCount = fullText.trim() ? fullText.trim().split(/\s+/).length : 0;

  // 1. Contact Info (15 pts)
  const hasName = Boolean(resumeData.fullName?.trim() && resumeData.fullName.trim().split(/\s+/).length >= 2);
  const hasEmail = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/.test(resumeData.email || '');
  const hasPhone = (resumeData.phone || '').replace(/\D/g, '').length >= 10;
  const hasLocation = Boolean(resumeData.location?.trim());
  const hasProfileLink = Boolean(resumeData.linkedin?.trim() || resumeData.github?.trim() || resumeData.portfolio?.trim());
  const contactScore =
    (hasName ? 4 : 0) +
    (hasEmail ? 3 : 0) +
    (hasPhone ? 3 : 0) +
    (hasLocation ? 2 : 0) +
    (hasProfileLink ? 3 : 0);

  // 2. Structure & Standard Sections (15 pts)
  const hasSummary = Boolean(resumeData.summary?.trim());
  const hasEducation = (resumeData.education || []).some((e) => e.institution?.trim() || e.degree?.trim());
  const allSkills = [
    ...splitSkillItems(resumeData.skills?.languages),
    ...splitSkillItems(resumeData.skills?.frameworks),
    ...splitSkillItems(resumeData.skills?.tools),
    ...splitSkillItems(resumeData.skills?.core)
  ];
  const hasSkills = allSkills.length > 0;
  const hasProjects = (resumeData.projects || []).some((p) => p.title?.trim());
  const hasExperience = (resumeData.experience || []).some((e) => e.role?.trim() || e.company?.trim());
  const hasCerts = (resumeData.certifications || []).some((c) => c?.trim());
  const sectionScore =
    (hasSummary ? 3 : 0) +
    (hasEducation ? 4 : 0) +
    (hasSkills ? 3 : 0) +
    (hasProjects || hasExperience ? 3 : 0) +
    (hasCerts ? 2 : 0);

  // 3. Skills Coverage & Categorization (15 pts)
  const uniqueSkills = new Set(allSkills.map((s) => s.toLowerCase()));
  const populatedCategories = [
    resumeData.skills?.languages,
    resumeData.skills?.frameworks,
    resumeData.skills?.tools,
    resumeData.skills?.core
  ].filter((c) => splitSkillItems(c).length > 0).length;
  const skillsScore = Math.min(
    15,
    Math.min(10, Math.round((uniqueSkills.size / 12) * 10)) + (populatedCategories >= 3 ? 5 : populatedCategories >= 2 ? 3 : 1)
  );

  // Collect all bullets from experience + projects
  const bullets = [
    ...(resumeData.experience || []).flatMap((e) => e.points || []),
    ...(resumeData.projects || []).flatMap((p) => p.points || [])
  ]
    .map((b) => (b || '').trim())
    .filter(Boolean);

  // 4. Strong Action Verbs (15 pts)
  const actionVerbBullets = bullets.filter((b) => {
    const firstWord = b.replace(/^[^a-zA-Z]+/, '').split(/\s+/)[0]?.toLowerCase() || '';
    return STRONG_ACTION_VERBS.includes(firstWord);
  });
  const verbRatio = bullets.length > 0 ? actionVerbBullets.length / bullets.length : 0;
  const verbScore = bullets.length === 0 ? 0 : Math.min(15, Math.round(verbRatio * 15));

  // 5. Quantifiable Metrics & Impact (15 pts)
  const metricBullets = bullets.filter((b) => /\d+\s*(%|\+|x|k|m|ms|sec|s|hrs|hours|users|requests|req|lpa|days|projects|students|applications|gb|mb|tb|million|thousand)|\$\d|₹\d/i.test(b));
  const metricScore = bullets.length === 0
    ? 0
    : Math.min(15, metricBullets.length >= 3 ? 15 : metricBullets.length === 2 ? 12 : metricBullets.length === 1 ? 7 : 2);

  // 6. Summary Quality (10 pts)
  const summaryWords = (resumeData.summary || '').trim().split(/\s+/).filter(Boolean).length;
  const summaryScore =
    summaryWords >= 22 && summaryWords <= 65
      ? 10
      : summaryWords >= 12 && summaryWords <= 85
      ? 7
      : summaryWords > 0
      ? 4
      : 0;

  // 7. Job Description Keyword Match (15 pts) or Core Readiness Check
  const jdKeywords = extractJdKeywords(jobDescription);
  let matchedKeywords = [];
  let missingKeywords = [];
  let keywordScore = 0;

  if (jdKeywords.length > 0) {
    for (const kw of jdKeywords) {
      const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const rx = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
      if (rx.test(lowerText)) {
        matchedKeywords.push(kw);
      } else {
        missingKeywords.push(kw);
      }
    }
    keywordScore = Math.min(15, Math.round((matchedKeywords.length / jdKeywords.length) * 15));
  } else {
    // Check baseline ATS readiness: length, bullets depth, dates, no special clutter
    const lengthOk = wordCount >= 220 && wordCount <= 850;
    const bulletCountOk = bullets.length >= 4;
    const hasDates = (resumeData.education || []).some((e) => /\d{4}/.test(e.year || ''));
    const hasProfileUrl = Boolean(resumeData.linkedin?.trim() && resumeData.github?.trim());
    keywordScore = (lengthOk ? 6 : wordCount >= 120 ? 3 : 0) + (bulletCountOk ? 4 : bullets.length >= 2 ? 2 : 0) + (hasDates ? 3 : 0) + (hasProfileUrl ? 2 : 0);
  }

  const totalScore = Math.min(
    100,
    contactScore + sectionScore + skillsScore + verbScore + metricScore + summaryScore + keywordScore
  );

  const grade =
    totalScore >= 90
      ? 'Excellent (ATS Ready)'
      : totalScore >= 75
      ? 'Strong Match'
      : totalScore >= 60
      ? 'Good — Can Improve'
      : 'Needs Optimization';

  const checks = [
    {
      id: 'contact',
      label: 'Contact & Links',
      score: contactScore,
      max: 15,
      passed: contactScore >= 13,
      tip: contactScore < 13 ? 'Include full name, valid email, phone, location, LinkedIn & GitHub.' : 'All essential contact fields present.'
    },
    {
      id: 'sections',
      label: 'ATS Section Headings',
      score: sectionScore,
      max: 15,
      passed: sectionScore >= 13,
      tip: sectionScore < 13 ? 'Ensure Summary, Education, Skills, Experience/Projects, and Certifications are filled.' : 'Standard single-column ATS headings detected.'
    },
    {
      id: 'skills',
      label: 'Skills Depth',
      score: skillsScore,
      max: 15,
      passed: skillsScore >= 12,
      tip: skillsScore < 12 ? `Add more role-relevant skills (${uniqueSkills.size} found; aim for 12+ across 3+ categories).` : `${uniqueSkills.size} categorized technical skills listed.`
    },
    {
      id: 'verbs',
      label: 'Action Verbs',
      score: verbScore,
      max: 15,
      passed: verbScore >= 10,
      tip: verbScore < 10 ? 'Start bullets with strong verbs (Engineered, Built, Optimized, Deployed, Led).' : `${actionVerbBullets.length}/${bullets.length} bullets start with strong action verbs.`
    },
    {
      id: 'metrics',
      label: 'Quantified Impact',
      score: metricScore,
      max: 15,
      passed: metricScore >= 12,
      tip: metricScore < 12 ? 'Add measurable metrics (%, +, ms, users, revenue) in at least 3 bullet points.' : `${metricBullets.length} bullet points include measurable impact.`
    },
    {
      id: 'summary',
      label: 'Summary Length',
      score: summaryScore,
      max: 10,
      passed: summaryScore >= 7,
      tip: summaryScore < 7 ? `Keep summary concise at 22–65 words (currently ${summaryWords} words).` : `Concise and scannable (${summaryWords} words).`
    },
    {
      id: 'keywords',
      label: jdKeywords.length > 0 ? 'JD Keyword Match' : 'Format & Length',
      score: keywordScore,
      max: 15,
      passed: keywordScore >= 11,
      tip: jdKeywords.length > 0
        ? `${matchedKeywords.length}/${jdKeywords.length} job description keywords matched.`
        : wordCount < 220
        ? `Resume is slightly short (${wordCount} words). Target 300–650 words.`
        : wordCount > 850
        ? `Resume is long (${wordCount} words). Trim to stay concise (1–2 pages).`
        : `Ideal ATS word count (${wordCount} words) with structured dates.`
    }
  ];

  const suggestions = checks.filter((c) => !c.passed).map((c) => c.tip);

  return {
    score: totalScore,
    grade,
    checks,
    matchedKeywords,
    missingKeywords,
    suggestions,
    wordCount,
    hasJd: jdKeywords.length > 0
  };
}

export function formatKeywordLabel(kw) {
  const upperMap = {
    sql: 'SQL', nosql: 'NoSQL', aws: 'AWS', gcp: 'GCP', html: 'HTML', html5: 'HTML5',
    css: 'CSS', css3: 'CSS3', dsa: 'DSA', oop: 'OOP', dbms: 'DBMS', nlp: 'NLP',
    llm: 'LLM', rag: 'RAG', jwt: 'JWT', api: 'API', apis: 'APIs', grpc: 'gRPC',
    'ci/cd': 'CI/CD', rest: 'REST', restful: 'RESTful', ios: 'iOS', r: 'R',
    k8s: 'Kubernetes', 'power bi': 'Power BI', 'next.js': 'Next.js', 'node.js': 'Node.js',
    'react.js': 'React.js', 'spring boot': 'Spring Boot', 'c++': 'C++', 'c#': 'C#',
    'javascript': 'JavaScript', 'typescript': 'TypeScript', 'postgresql': 'PostgreSQL',
    'mongodb': 'MongoDB', 'mysql': 'MySQL', 'github': 'GitHub', 'gitlab': 'GitLab',
    'graphql': 'GraphQL', 'tailwindcss': 'TailwindCSS', 'fastapi': 'FastAPI',
    'pytorch': 'PyTorch', 'tensorflow': 'TensorFlow', 'opencv': 'OpenCV', 'bigquery': 'BigQuery',
    'devops': 'DevOps', 'oauth': 'OAuth'
  };
  return upperMap[kw.toLowerCase()] || kw.replace(/\b\w/g, (ch) => ch.toUpperCase());
}
