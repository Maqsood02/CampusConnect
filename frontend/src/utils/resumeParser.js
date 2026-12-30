// Client-side Resume Upload & Comprehensive Details Extractor (PDF, DOCX, TXT, MD)
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import mammoth from 'mammoth';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

// Comprehensive curated skill taxonomy for automatic extraction & categorization
const SKILL_TAXONOMY = {
  languages: [
    'Java', 'Python', 'C++', 'C#', 'C', 'JavaScript', 'TypeScript', 'Go', 'Golang',
    'Rust', 'Kotlin', 'Swift', 'Ruby', 'PHP', 'Scala', 'SQL', 'PL/SQL', 'R', 'MATLAB',
    'Perl', 'Dart', 'Solidity', 'Assembly', 'Bash', 'Shell', 'PowerShell', 'HTML',
    'HTML5', 'CSS', 'CSS3', 'XML', 'YAML', 'JSON', 'GraphQL'
  ],
  frameworks: [
    'React.js', 'React', 'Next.js', 'Angular', 'Vue.js', 'Vue', 'Svelte', 'Redux',
    'Recoil', 'Zustand', 'TailwindCSS', 'Tailwind CSS', 'Bootstrap', 'Material UI',
    'MUI', 'Chakra UI', 'Sass', 'SCSS', 'Node.js', 'Express.js', 'Express', 'NestJS',
    'Spring Boot', 'Spring MVC', 'Spring', 'Hibernate', 'JPA', 'Django', 'Flask',
    'FastAPI', 'ASP.NET', '.NET Core', '.NET', 'Laravel', 'Ruby on Rails', 'Flutter',
    'React Native', 'Electron', 'Socket.io', 'gRPC', 'TensorFlow', 'PyTorch', 'Keras',
    'Scikit-learn', 'Pandas', 'NumPy', 'OpenCV', 'Hugging Face', 'LangChain', 'Spark',
    'Apache Spark', 'JUnit', 'PyTest', 'Jest', 'Mocha', 'Cypress', 'Selenium', 'Playwright'
  ],
  tools: [
    'Git', 'GitHub', 'GitLab', 'Bitbucket', 'Docker', 'Kubernetes', 'AWS', 'Amazon Web Services',
    'AWS S3', 'EC2', 'Lambda', 'Azure', 'Google Cloud', 'GCP', 'Firebase', 'Supabase',
    'Vercel', 'Netlify', 'Heroku', 'Terraform', 'Ansible', 'Jenkins', 'GitHub Actions',
    'CircleCI', 'CI/CD', 'Linux', 'Unix', 'Nginx', 'Apache', 'MongoDB', 'MongoDB Atlas',
    'PostgreSQL', 'MySQL', 'SQLite', 'Oracle', 'SQL Server', 'Redis', 'Elasticsearch',
    'DynamoDB', 'Cassandra', 'Neo4j', 'Prisma', 'Mongoose', 'Kafka', 'RabbitMQ',
    'Postman', 'Swagger', 'OpenAPI', 'Jira', 'Confluence', 'Figma', 'VS Code',
    'IntelliJ IDEA', 'Eclipse', 'Android Studio', 'Xcode', 'Tableau', 'Power BI',
    'Excel', 'Hadoop', 'Airflow', 'Snowflake', 'BigQuery', 'Databricks', 'Prometheus',
    'Grafana', 'ELK Stack', 'Jupyter', 'Google Colab', 'Notion', 'Trello', 'Slack'
  ],
  core: [
    'Data Structures', 'Algorithms', 'DSA', 'Object-Oriented Programming', 'OOP',
    'System Design', 'Distributed Systems', 'Microservices', 'REST APIs', 'RESTful APIs',
    'Database Management', 'DBMS', 'Operating Systems', 'Computer Networks', 'Software Engineering',
    'Agile', 'Scrum', 'DevOps', 'Machine Learning', 'Deep Learning', 'Natural Language Processing',
    'NLP', 'Computer Vision', 'Generative AI', 'LLM', 'RAG', 'Artificial Intelligence',
    'Data Science', 'Data Analysis', 'Cloud Computing', 'Cybersecurity', 'Authentication',
    'JWT', 'OAuth', 'WebSockets', 'Responsive Design', 'Unit Testing', 'TDD', 'CI/CD Pipelines',
    'Problem Solving', 'Competitive Programming', 'Leadership', 'Team Collaboration',
    'Communication', 'Project Management', 'Time Management'
  ]
};

const SECTION_PATTERNS = {
  summary: /^(professional\s+summary|executive\s+summary|career\s+summary|summary|profile|career\s+objective|objective|about\s+me|professional\s+profile)\b/i,
  education: /^(education|academic\s+background|academic\s+qualifications|academics|qualifications|educational\s+qualifications|scholastic\s+achievements)\b/i,
  skills: /^(technical\s+skills|technical\s+proficiencies|skills\s*&\s*technologies|skills\s*&\s*tools|key\s+skills|core\s+competencies|core\s+skills|skills|technologies|skill\s+set|areas\s+of\s+expertise|proficiencies)\b/i,
  experience: /^(work\s+experience|professional\s+experience|employment\s+history|employment|experience|internship\s+experience|internships|industrial\s+training|relevant\s+experience|career\s+history)\b/i,
  projects: /^(selected\s+key\s+projects|selected\s+projects|key\s+projects|academic\s+projects|personal\s+projects|technical\s+projects|major\s+projects|projects|notable\s+projects)\b/i,
  certifications: /^(certifications?\s*(&|and)\s*(achievements?|badges?|awards?|honors?|courses?)|licenses?\s*(&|and)\s*certifications?|certifications?|certificates?|achievements?|awards?(\s*(&|and)\s*honors?)?|honors?|accomplishments?|publications?|extracurricular(\s+activities)?|co-curricular(\s+activities)?|activities)\b/i,
  ignore: /^(references?|declaration|personal\s+details|personal\s+information)\b/i
};

const BULLET_PREFIX_RE = /^[•●▪◦‣⁃*\-–—]\s+|^\d+[.)]\s+/;
const DATE_RANGE_RE = /((?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s*\d{4}|\b(?:19|20)\d{2}\b)\s*(?:[-–—to]+\s*(?:present|current|ongoing|now|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s*\d{4}|\b(?:19|20)\d{2}\b))?/i;
const SCORE_RE = /(cgpa|gpa|sgpa|percentage|aggregate|marks|score)\s*[:\-]?\s*\d+(?:\.\d+)?(?:\s*\/\s*\d+(?:\.\d+)?)?%?|\b\d{1,2}(?:\.\d{1,2})?\s*\/\s*(?:10(?:\.0)?|4(?:\.0)?)\b|\b\d{2,3}(?:\.\d{1,2})?\s*%/i;
const DEGREE_RE = /\b(b\.?\s*tech|b\.?\s*e\.?|m\.?\s*tech|m\.?\s*e\.?|b\.?\s*sc|m\.?\s*sc|bca|mca|bba|mba|b\.?\s*com|m\.?\s*com|ph\.?\s*d|bachelor(?:'s)?|master(?:'s)?|diploma|class\s*x(?:ii|i|v)?|12th|10th|hsc|ssc|cbse|icse|higher\s+secondary|secondary\s+school|intermediate)\b/i;

function normalizeSpaces(str = '') {
  return str.replace(/\u00a0/g, ' ').replace(/\t+/g, ' ').replace(/\s{2,}/g, ' ').trim();
}

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function uniquePush(list, value) {
  const clean = value.trim();
  if (!clean) return;
  const lower = clean.toLowerCase();
  if (!list.some((item) => item.toLowerCase() === lower)) {
    list.push(clean);
  }
}

/**
 * Extracts text from a PDF preserving visual lines via Y-coordinate grouping.
 */
async function extractTextFromPdf(arrayBuffer) {
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;
  const allLines = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const lines = [];

    for (const item of content.items) {
      if (!('str' in item) || !item.str.trim()) continue;
      const x = item.transform[4];
      const y = item.transform[5];
      let matchedLine = lines.find((l) => Math.abs(l.y - y) < 3.5);
      if (!matchedLine) {
        matchedLine = { y, items: [] };
        lines.push(matchedLine);
      }
      matchedLine.items.push({ x, str: item.str, width: item.width || 0 });
    }

    // Sort top-to-bottom (higher Y first in PDF coordinate space)
    lines.sort((a, b) => b.y - a.y);

    for (const line of lines) {
      line.items.sort((a, b) => a.x - b.x);
      let text = '';
      let prevEnd = null;
      for (const piece of line.items) {
        if (prevEnd !== null) {
          const gap = piece.x - prevEnd;
          if (gap > 18) {
            text += '   ';
          } else if (gap > 1.5 && !text.endsWith(' ') && !piece.str.startsWith(' ')) {
            text += ' ';
          }
        }
        text += piece.str;
        prevEnd = piece.x + piece.width;
      }
      const cleaned = text.trim();
      if (cleaned) allLines.push(cleaned);
    }
  }

  return allLines.join('\n');
}

/**
 * Extracts text from DOCX using mammoth.
 */
async function extractTextFromDocx(arrayBuffer) {
  const result = await mammoth.extractRawText({ arrayBuffer });
  return (result.value || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l, i, arr) => l || (i > 0 && arr[i - 1]))
    .join('\n');
}

/**
 * Detects if a line is a known ATS section header.
 */
function detectSectionHeader(line) {
  const clean = line.replace(/^[\s•\-–—:#*_]+|[\s:#*_]+$/g, '').trim();
  if (!clean || clean.length > 48) return null;
  // Headers rarely end with periods or contain emails/URLs
  if (/[.@]/.test(clean) && !/^[A-Z\s&]+$/.test(clean)) return null;
  const wordCount = clean.split(/\s+/).length;
  if (wordCount > 6) return null;

  for (const [key, pattern] of Object.entries(SECTION_PATTERNS)) {
    if (pattern.test(clean)) {
      return key;
    }
  }
  return null;
}

/**
 * Extracts skills from explicit Skills section AND full resume taxonomy scan.
 */
function extractSkills(skillLines, fullText) {
  const buckets = { languages: [], frameworks: [], tools: [], core: [] };
  const unassigned = [];

  // Step 1: Parse labeled lines in the Skills section
  for (const rawLine of skillLines) {
    const line = rawLine.replace(BULLET_PREFIX_RE, '').trim();
    if (!line) continue;

    const colonIdx = line.indexOf(':');
    if (colonIdx > 0 && colonIdx < 36) {
      const label = line.slice(0, colonIdx).toLowerCase();
      const values = line
        .slice(colonIdx + 1)
        .split(/[,;|•/]+/)
        .map((s) => s.trim())
        .filter((s) => s && s.length < 40);

      if (/lang|program/.test(label)) {
        values.forEach((v) => uniquePush(buckets.languages, v));
      } else if (/frame|lib|web|front|back|ml|ai\s*lib/.test(label)) {
        values.forEach((v) => uniquePush(buckets.frameworks, v));
      } else if (/tool|cloud|devops|data\s*base|db|plat|soft\s*ware|infra|ide/.test(label)) {
        values.forEach((v) => uniquePush(buckets.tools, v));
      } else if (/core|concept|soft|other|competenc|domain|method|course/.test(label)) {
        values.forEach((v) => uniquePush(buckets.core, v));
      } else {
        unassigned.push(...values);
      }
    } else {
      line
        .split(/[,;|•]+/)
        .map((s) => s.trim())
        .filter((s) => s && s.length < 40)
        .forEach((v) => unassigned.push(v));
    }
  }

  // Step 2: Classify unassigned skill tokens
  for (const token of unassigned) {
    const lower = token.toLowerCase();
    let placed = false;
    for (const [cat, list] of Object.entries(SKILL_TAXONOMY)) {
      if (list.some((known) => known.toLowerCase() === lower)) {
        uniquePush(buckets[cat], token);
        placed = true;
        break;
      }
    }
    if (!placed) {
      uniquePush(buckets.core, token);
    }
  }

  // Step 3: Full-text taxonomy scan (captures skills mentioned in projects/experience/summary)
  const lowerFull = fullText.toLowerCase();
  for (const [cat, list] of Object.entries(SKILL_TAXONOMY)) {
    for (const skill of list) {
      // Avoid noisy single-letter false positives unless explicitly in Languages
      if (skill.length === 1) continue;
      if (skill.toLowerCase() === 'go' && !/\b(golang|go\s*,\s*|go\s*\/|go\s+programming|with\s+go\b)/i.test(fullText)) {
        continue;
      }
      if (skill.toLowerCase() === 'spring' && buckets.frameworks.some((s) => s.toLowerCase() === 'spring boot')) {
        continue;
      }
      const rx = new RegExp(`(^|[^a-zA-Z0-9])${escapeRegex(skill.toLowerCase())}([^a-zA-Z0-9+#]|$)`, 'i');
      if (rx.test(lowerFull)) {
        uniquePush(buckets[cat], skill);
      }
    }
  }

  return {
    languages: buckets.languages.join(', '),
    frameworks: buckets.frameworks.join(', '),
    tools: buckets.tools.join(', '),
    core: buckets.core.join(', ')
  };
}

/**
 * Parses Education entries cleanly.
 */
function parseEducation(lines) {
  if (!lines.length) return [];
  const entries = [];
  let current = null;

  const pushCurrent = () => {
    if (current && (current.institution || current.degree)) {
      entries.push(current);
    }
  };

  for (const rawLine of lines) {
    const line = normalizeSpaces(rawLine.replace(BULLET_PREFIX_RE, ''));
    if (!line) continue;

    const dateMatch = line.match(DATE_RANGE_RE);
    const scoreMatch = line.match(SCORE_RE);
    const hasDegree = DEGREE_RE.test(line);
    const hasInstitutionWord = /\b(university|institute|college|school|academy|iit|nit|iiit|bits|polytechnic|vidyalaya|high\s+school|convent)\b/i.test(line);

    if (hasInstitutionWord || (!current && line.length > 3)) {
      // Start a new education record if current already has degree or institution
      if (current && current.institution && current.degree) {
        pushCurrent();
        current = null;
      }
      if (!current) {
        current = { institution: '', degree: '', score: '', year: '' };
      }

      if (dateMatch && !current.year) {
        current.year = dateMatch[0].trim();
      }
      if (scoreMatch && !current.score) {
        current.score = scoreMatch[0].trim();
      }

      let stripped = line;
      if (dateMatch) stripped = stripped.replace(dateMatch[0], '');
      if (scoreMatch) stripped = stripped.replace(scoreMatch[0], '');
      stripped = stripped.replace(/[|•,–—-]+$/g, '').replace(/^[|•,–—-]+/g, '').trim();

      if (hasInstitutionWord && !current.institution) {
        // Sometimes degree & institution appear on one line separated by | or -
        const segs = stripped.split(/\s*[|]\s*/).filter(Boolean);
        if (segs.length >= 2 && DEGREE_RE.test(segs[0])) {
          current.degree = current.degree || segs[0];
          current.institution = segs.slice(1).join(', ');
        } else if (segs.length >= 2 && DEGREE_RE.test(segs[1])) {
          current.institution = segs[0];
          current.degree = current.degree || segs.slice(1).join(', ');
        } else {
          current.institution = stripped;
        }
      } else if (hasDegree && !current.degree) {
        current.degree = stripped;
      } else if (!current.institution) {
        current.institution = stripped;
      } else if (!current.degree) {
        current.degree = stripped;
      }
    } else if (current) {
      if (dateMatch && !current.year) current.year = dateMatch[0].trim();
      if (scoreMatch && !current.score) current.score = scoreMatch[0].trim();
      let stripped = line;
      if (dateMatch) stripped = stripped.replace(dateMatch[0], '');
      if (scoreMatch) stripped = stripped.replace(scoreMatch[0], '');
      stripped = stripped.replace(/^[|•,–—\s-]+|[|•,–—\s-]+$/g, '').trim();
      if (stripped) {
        if (!current.degree) {
          current.degree = stripped;
        } else if (!current.institution) {
          current.institution = stripped;
        } else if (hasDegree && current.degree.length < stripped.length) {
          current.degree = `${current.degree} — ${stripped}`;
        }
      }
    }
  }
  pushCurrent();
  return entries.slice(0, 6);
}

/**
 * Parses Experience / Internship entries.
 */
function parseExperience(lines) {
  if (!lines.length) return [];
  const entries = [];
  let current = null;

  const pushCurrent = () => {
    if (current && (current.role || current.company || current.points.length)) {
      entries.push(current);
    }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const isBullet = BULLET_PREFIX_RE.test(trimmed);
    const dateMatch = trimmed.match(DATE_RANGE_RE);

    if (isBullet) {
      const point = normalizeSpaces(trimmed.replace(BULLET_PREFIX_RE, ''));
      if (!current) {
        current = { role: 'Experience', company: '', location: '', duration: '', points: [] };
      }
      if (point) current.points.push(point);
      continue;
    }

    // Non-bullet line: likely a new role/company header or continuation line
    const looksLikeNewHeader =
      Boolean(dateMatch) ||
      !current ||
      current.points.length > 0 ||
      (/\b(intern|engineer|developer|analyst|consultant|lead|manager|architect|specialist|associate|researcher|designer|scientist|trainee)\b/i.test(trimmed) && trimmed.length < 100);

    if (looksLikeNewHeader && (!current || current.points.length > 0 || (dateMatch && current.duration))) {
      pushCurrent();
      current = { role: '', company: '', location: '', duration: '', points: [] };
    }

    if (!current) {
      current = { role: '', company: '', location: '', duration: '', points: [] };
    }

    let line = trimmed;
    if (dateMatch && !current.duration) {
      current.duration = dateMatch[0].trim();
      line = line.replace(dateMatch[0], '').trim();
    }
    line = normalizeSpaces(line.replace(/^[|•,–—-]+|[|•,–—-]+$/g, ''));
    if (!line) continue;

    if (!current.role) {
      const parts = line.split(/\s*(?:\||—|–|\s+at\s+|\s+-\s+)\s*/i).filter(Boolean);
      if (parts.length >= 2) {
        current.role = parts[0].trim();
        current.company = parts[1].trim();
        if (parts[2]) current.location = parts[2].trim();
      } else {
        current.role = line;
      }
    } else if (!current.company) {
      const parts = line.split(/\s*(?:\||•)\s*/).filter(Boolean);
      current.company = parts[0].trim();
      if (parts[1]) current.location = parts[1].trim();
    } else {
      // Continuation sentence
      if (current.points.length > 0) {
        current.points[current.points.length - 1] += ' ' + line;
      } else {
        current.points.push(line);
      }
    }
  }
  pushCurrent();
  return entries.slice(0, 8);
}

/**
 * Parses Project entries (title, tech stack, date, bullet points).
 */
function parseProjects(lines) {
  if (!lines.length) return [];
  const entries = [];
  let current = null;

  const pushCurrent = () => {
    if (current && (current.title || current.points.length)) {
      entries.push(current);
    }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const isBullet = BULLET_PREFIX_RE.test(trimmed);
    if (isBullet) {
      const point = normalizeSpaces(trimmed.replace(BULLET_PREFIX_RE, ''));
      if (!current) {
        current = { title: 'Project', tech: '', date: '', points: [] };
      }
      if (point) current.points.push(point);
      continue;
    }

    // Separate tech stack metadata line like "Technologies: React, Node.js"
    if (/^(tech(\s+stack)?|technologies|tools|built\s+with|stack)\s*:/i.test(trimmed) && current) {
      current.tech = trimmed.replace(/^[^:]+:\s*/, '').trim();
      continue;
    }

    const dateMatch = trimmed.match(DATE_RANGE_RE);
    const endsWithPeriod = /\.$/.test(trimmed) && trimmed.length > 70;

    if (current && current.points.length > 0 && endsWithPeriod) {
      current.points[current.points.length - 1] += ' ' + normalizeSpaces(trimmed);
      continue;
    }

    // Start new project entry
    pushCurrent();
    current = { title: '', tech: '', date: '', points: [] };

    let line = trimmed;
    if (dateMatch) {
      current.date = dateMatch[0].trim();
      line = line.replace(dateMatch[0], '').trim();
    }

    // Split title | tech stack or title — tech stack
    const parts = line.split(/\s*(?:\||—|\s{3,})\s*/).filter(Boolean);
    if (parts.length >= 2) {
      current.title = normalizeSpaces(parts[0]);
      current.tech = normalizeSpaces(parts.slice(1).join(', '));
    } else {
      current.title = normalizeSpaces(line.replace(/^[|•,–—-]+|[|•,–—-]+$/g, ''));
    }
  }
  pushCurrent();
  return entries.slice(0, 8);
}

/**
 * Parses Certification / Achievement lines.
 */
function parseCertifications(lines) {
  const certs = [];
  for (const raw of lines) {
    const clean = normalizeSpaces(raw.replace(BULLET_PREFIX_RE, ''));
    if (clean && clean.length >= 3) {
      uniquePush(certs, clean);
    }
  }
  return certs.slice(0, 12);
}

/**
 * Main entry point: uploads & parses a PDF, DOCX, TXT, or MD resume file.
 */
export async function parseResumeFile(file) {
  if (!file) throw new Error('Please choose a resume file.');

  const nameLower = file.name.toLowerCase();
  let rawText = '';

  if (nameLower.endsWith('.pdf') || file.type === 'application/pdf') {
    const buffer = await file.arrayBuffer();
    rawText = await extractTextFromPdf(buffer);
  } else if (
    nameLower.endsWith('.docx') ||
    file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    const buffer = await file.arrayBuffer();
    rawText = await extractTextFromDocx(buffer);
  } else if (nameLower.endsWith('.txt') || nameLower.endsWith('.md') || file.type.startsWith('text/')) {
    rawText = await file.text();
  } else {
    throw new Error('Unsupported file type. Please upload a PDF (.pdf), Word (.docx), or Text (.txt/.md) resume.');
  }

  if (!rawText || rawText.trim().length < 20) {
    throw new Error('Could not extract readable text from this file. If it is a scanned image PDF, please upload a text-based PDF or DOCX.');
  }

  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.replace(/\u00a0/g, ' ').trim())
    .filter(Boolean);

  // Extract contact details globally from raw text (most reliable across templates)
  const emailMatch = rawText.match(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/);
  const email = emailMatch ? emailMatch[0] : '';

  const phoneMatch = rawText.match(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4,5}/);
  let phone = '';
  if (phoneMatch) {
    const digits = phoneMatch[0].replace(/\D/g, '');
    if (digits.length >= 10 && digits.length <= 13) {
      phone = phoneMatch[0].trim();
    }
  }

  const linkedinMatch = rawText.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[A-Za-z0-9_-]+\/?/i);
  const linkedin = linkedinMatch ? linkedinMatch[0].replace(/^https?:\/\/(www\.)?/i, '') : '';

  const githubMatch = rawText.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[A-Za-z0-9_-]+\/?/i);
  const github = githubMatch ? githubMatch[0].replace(/^https?:\/\/(www\.)?/i, '') : '';

  // Find portfolio URL (excluding email, linkedin, github)
  let portfolio = '';
  const urlMatches = rawText.match(/(?:https?:\/\/)?(?:www\.)?[a-zA-Z0-9-]+\.(?:dev|io|me|app|tech|xyz|site|portfolio|pages\.dev|vercel\.app|netlify\.app|com|in)(?:\/[^\s|,)]*)?/gi) || [];
  for (const u of urlMatches) {
    const lower = u.toLowerCase();
    if (
      lower.includes('linkedin.com') ||
      lower.includes('github.com') ||
      lower.includes('gmail.com') ||
      lower.includes('yahoo.com') ||
      lower.includes('outlook.com') ||
      lower.includes('hotmail.com') ||
      lower.includes('university.edu') ||
      (email && email.toLowerCase().includes(lower))
    ) {
      continue;
    }
    portfolio = u.replace(/^https?:\/\/(www\.)?/i, '').replace(/[.,;)]+$/, '');
    break;
  }

  // Split lines into sections
  const headerLines = [];
  const sectionBuckets = {
    summary: [],
    education: [],
    skills: [],
    experience: [],
    projects: [],
    certifications: [],
    ignore: []
  };

  let currentSection = null;
  for (const line of lines) {
    const detected = detectSectionHeader(line);
    if (detected) {
      currentSection = detected;
      continue;
    }
    if (!currentSection) {
      headerLines.push(line);
    } else {
      sectionBuckets[currentSection].push(line);
    }
  }

  // Extract Full Name from header lines
  let fullName = '';
  for (const hl of headerLines.slice(0, 6)) {
    const candidate = hl.trim();
    if (
      !candidate ||
      /^(resume|curriculum\s+vitae|cv)$/i.test(candidate) ||
      /@|linkedin|github|http|\+?\d{7,}/i.test(candidate) ||
      candidate.length > 48
    ) {
      continue;
    }
    if (/^[A-Za-z][A-Za-z.\s'-]{2,}$/.test(candidate)) {
      fullName = candidate.replace(/\s{2,}/g, ' ').trim();
      // Convert ALL CAPS names neatly to Title Case if desired
      if (fullName === fullName.toUpperCase() && fullName.length > 3) {
        fullName = fullName
          .toLowerCase()
          .replace(/\b\w/g, (ch) => ch.toUpperCase());
      }
      break;
    }
  }

  // Extract Location heuristic from header lines
  let location = '';
  const headerBlob = headerLines.join(' | ');
  const locationParts = headerBlob.split(/[|•·]/).map((p) => p.trim());
  for (const part of locationParts) {
    if (
      part.length >= 4 &&
      part.length <= 42 &&
      !/[@\d]|linkedin|github|http/i.test(part) &&
      part.toLowerCase() !== fullName.toLowerCase() &&
      (/,/.test(part) || /\b(india|usa|uk|canada|bengaluru|bangalore|hyderabad|chennai|mumbai|pune|delhi|noida|gurgaon|kolkata|mysuru|kochi)\b/i.test(part))
    ) {
      location = part;
      break;
    }
  }

  const summary = sectionBuckets.summary.map((l) => normalizeSpaces(l.replace(BULLET_PREFIX_RE, ''))).join(' ').trim();
  const education = parseEducation(sectionBuckets.education);
  const skills = extractSkills(sectionBuckets.skills, rawText);
  const experience = parseExperience(sectionBuckets.experience);
  const projects = parseProjects(sectionBuckets.projects);
  const certifications = parseCertifications(sectionBuckets.certifications);

  const totalSkillsCount = [skills.languages, skills.frameworks, skills.tools, skills.core]
    .join(',')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean).length;

  const resumeData = {
    fullName,
    email,
    phone,
    location,
    github,
    linkedin,
    portfolio,
    summary,
    education,
    skills,
    experience,
    projects,
    certifications
  };

  const stats = {
    fileName: file.name,
    extractedFields: [
      fullName && 'Name',
      email && 'Email',
      phone && 'Phone',
      location && 'Location',
      linkedin && 'LinkedIn',
      github && 'GitHub',
      portfolio && 'Portfolio',
      summary && 'Summary'
    ].filter(Boolean),
    educationCount: education.length,
    skillsCount: totalSkillsCount,
    experienceCount: experience.length,
    projectsCount: projects.length,
    certificationsCount: certifications.length,
    wordCount: rawText.trim().split(/\s+/).length
  };

  return { resumeData, stats, rawText };
}
