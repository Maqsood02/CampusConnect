import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  FileText,
  Download,
  Printer,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  Plus,
  Trash2,
  User,
  GraduationCap,
  Briefcase,
  Code,
  Award,
  FolderGit2,
  ShieldCheck,
  Sparkles,
  FileDown,
  Save,
  Eye,
  X,
  Loader2,
  FileType2
} from 'lucide-react';
import { parseResumeFile } from '../utils/resumeParser';
import { analyzeResumeATS, formatKeywordLabel } from '../utils/resumeAts';
import {
  downloadResumePdf,
  downloadResumeDoc,
  downloadResumeTxt,
  printResume,
  buildPlainTextResume
} from '../utils/resumeExport';

const TIMES_FONT = "'Times New Roman', Times, Georgia, serif";
const SAVED_RESUMES_KEY = 'cpms_saved_resumes_v2';

function createDefaultResume(currentUser) {
  const fullName = currentUser?.fullName || 'Student Scholar';
  const slug = fullName.toLowerCase().replace(/[^a-z0-9]+/g, '');
  const dashSlug = fullName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return {
    fullName,
    email: currentUser?.email || 'scholar@university.edu',
    phone: currentUser?.phone || '+91 98765 43210',
    location: 'Bengaluru, India',
    linkedin: `linkedin.com/in/${dashSlug || 'scholar'}`,
    github: `github.com/${slug || 'scholar'}`,
    portfolio: '',
    summary:
      'Detail-oriented Computer Science undergraduate with hands-on experience in Java, React.js, Spring Boot, and cloud-native distributed systems. Delivered full-stack web applications serving 1,000+ users with measurable improvements in latency and reliability.',
    education: [
      {
        institution: 'CampusConnect Institute of Technology',
        degree: `B.Tech in ${currentUser?.department || currentUser?.branch || 'Computer Science and Engineering'}`,
        score: `CGPA: ${currentUser?.cgpa || 8.5}/10.0`,
        year: `2022 - ${currentUser?.graduationYear || 2026}`
      },
      {
        institution: 'Apex Senior Secondary School',
        degree: 'Class XII (CBSE) - PCM & Computer Science',
        score: 'Percentage: 94.2%',
        year: '2022'
      }
    ],
    skills: {
      languages: 'Java, Python, C++, JavaScript, TypeScript, SQL',
      frameworks: 'React.js, Spring Boot, Node.js, Express.js, TailwindCSS',
      tools: 'Docker, Git, GitHub, AWS (S3, EC2), MongoDB, PostgreSQL, Postman',
      core: 'Data Structures & Algorithms, REST APIs, System Design, OOP, Agile'
    },
    experience: [
      {
        role: 'Software Engineering Intern',
        company: 'TechCorp Solutions',
        location: 'Bengaluru, India',
        duration: 'May 2025 - Jul 2025',
        points: [
          'Engineered RESTful microservices using Spring Boot and PostgreSQL, reducing average API response time by 35%.',
          'Automated CI/CD deployment workflows with Docker and GitHub Actions across 3 staging environments.'
        ]
      }
    ],
    projects: [
      {
        title: 'Smart Campus Placement Management System (CPMS)',
        tech: 'React.js, Spring Boot, MongoDB Atlas, JWT',
        date: '2025',
        points: [
          'Engineered a real-time placement portal handling 1,000+ concurrent student applications with automated eligibility checks.',
          'Implemented JWT-secured role-based dashboards for students, officers, and administrators, reducing screening effort by 60%.'
        ]
      },
      {
        title: 'Distributed In-Memory Key-Value Store',
        tech: 'Go, gRPC, Protocol Buffers, Raft',
        date: '2024',
        points: [
          'Architected fault-tolerant state machine replication ensuring 99.9% availability during simulated network partitions.',
          'Achieved 12,000+ requests/second throughput with sub-5ms median write latency under load testing.'
        ]
      }
    ],
    certifications: [
      'AWS Certified Cloud Practitioner (2025)',
      'LeetCode: 300+ Algorithmic Problems Solved (Top 12% in Biweekly Contests)',
      'HackerRank 5-Star Badge in Problem Solving & SQL'
    ]
  };
}

function normalizeResumeShape(raw) {
  return {
    fullName: raw?.fullName || '',
    email: raw?.email || '',
    phone: raw?.phone || '',
    location: raw?.location || '',
    linkedin: raw?.linkedin || '',
    github: raw?.github || '',
    portfolio: raw?.portfolio || '',
    summary: raw?.summary || '',
    education: Array.isArray(raw?.education) ? raw.education : [],
    skills: {
      languages: raw?.skills?.languages || '',
      frameworks: raw?.skills?.frameworks || '',
      tools: raw?.skills?.tools || '',
      core: raw?.skills?.core || ''
    },
    experience: Array.isArray(raw?.experience) ? raw.experience : [],
    projects: Array.isArray(raw?.projects) ? raw.projects : [],
    certifications: Array.isArray(raw?.certifications) ? raw.certifications : []
  };
}

const EDITOR_TABS = [
  { id: 'personal', label: 'Personal', icon: User },
  { id: 'education', label: 'Education', icon: GraduationCap },
  { id: 'skills', label: 'Skills', icon: Code },
  { id: 'experience', label: 'Experience', icon: Briefcase },
  { id: 'projects', label: 'Projects', icon: FolderGit2 },
  { id: 'certs', label: 'Certs', icon: Award },
  { id: 'ats', label: 'ATS Audit', icon: ShieldCheck }
];

export default function ResumeBuilderView({ currentUser }) {
  const fileInputRef = useRef(null);

  const [resumeData, setResumeData] = useState(() => createDefaultResume(currentUser));
  const [resumeLabel, setResumeLabel] = useState('Primary ATS Resume');
  const [savedResumes, setSavedResumes] = useState(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(SAVED_RESUMES_KEY) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [activeSavedId, setActiveSavedId] = useState(null);

  const [editorTab, setEditorTab] = useState('personal');
  const [previewMode, setPreviewMode] = useState('formatted'); // 'formatted' | 'plaintext'
  const [jobDescription, setJobDescription] = useState('');

  // Upload & extraction state
  const [isDragging, setIsDragging] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractError, setExtractError] = useState('');
  const [extractStats, setExtractStats] = useState(null);
  const [rawExtractedText, setRawExtractedText] = useState('');
  const [showRawText, setShowRawText] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3500);
  };

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_RESUMES_KEY, JSON.stringify(savedResumes));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedResumes]);

  // Real-time ATS evaluation
  const atsReport = useMemo(
    () => analyzeResumeATS(resumeData, jobDescription),
    [resumeData, jobDescription]
  );

  const plainTextPreview = useMemo(
    () => buildPlainTextResume(resumeData),
    [resumeData]
  );

  const contactParts = [
    resumeData.email?.trim(),
    resumeData.phone?.trim(),
    resumeData.location?.trim(),
    resumeData.linkedin?.trim(),
    resumeData.github?.trim(),
    resumeData.portfolio?.trim()
  ].filter(Boolean);

  const skillRows = [
    resumeData.skills?.languages?.trim() && { label: 'Languages', value: resumeData.skills.languages.trim() },
    resumeData.skills?.frameworks?.trim() && { label: 'Frameworks & Libraries', value: resumeData.skills.frameworks.trim() },
    resumeData.skills?.tools?.trim() && { label: 'Tools, Cloud & Databases', value: resumeData.skills.tools.trim() },
    resumeData.skills?.core?.trim() && { label: 'Core Competencies', value: resumeData.skills.core.trim() }
  ].filter(Boolean);

  // --- Upload & Extract Handler ---
  const processUploadedResume = async (file) => {
    if (!file) return;
    setExtractError('');
    setExtractStats(null);
    setIsExtracting(true);
    try {
      const { resumeData: extracted, stats, rawText } = await parseResumeFile(file);
      const merged = normalizeResumeShape({
        fullName: extracted.fullName || resumeData.fullName,
        email: extracted.email || resumeData.email,
        phone: extracted.phone || resumeData.phone,
        location: extracted.location || resumeData.location,
        linkedin: extracted.linkedin || resumeData.linkedin,
        github: extracted.github || resumeData.github,
        portfolio: extracted.portfolio || '',
        summary: extracted.summary || '',
        education: extracted.education.length ? extracted.education : [],
        skills: extracted.skills,
        experience: extracted.experience.length ? extracted.experience : [],
        projects: extracted.projects.length ? extracted.projects : [],
        certifications: extracted.certifications.length ? extracted.certifications : []
      });

      setResumeData(merged);
      setResumeLabel(file.name.replace(/\.[^.]+$/, '') + ' (ATS)');
      setActiveSavedId(null);
      setExtractStats(stats);
      setRawExtractedText(rawText);
      showToast(`Extracted ${stats.skillsCount} skills & all resume details from ${file.name}`);
    } catch (err) {
      setExtractError(err?.message || 'Failed to parse the uploaded resume file.');
    } finally {
      setIsExtracting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) processUploadedResume(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processUploadedResume(file);
  };

  // --- Save / Switch Multiple Resumes ---
  const handleSaveVersion = () => {
    const title = (resumeLabel || `${resumeData.fullName || 'My'} Resume`).trim();
    const id = activeSavedId || `res_${Date.now()}`;
    const entry = {
      id,
      label: title,
      updatedAt: new Date().toISOString(),
      data: normalizeResumeShape(resumeData)
    };
    setSavedResumes((prev) => {
      const exists = prev.some((r) => r.id === id);
      return exists ? prev.map((r) => (r.id === id ? entry : r)) : [entry, ...prev];
    });
    setActiveSavedId(id);
    showToast(`Saved "${title}" locally`);
  };

  const handleLoadSaved = (entry) => {
    setResumeData(normalizeResumeShape(entry.data));
    setResumeLabel(entry.label);
    setActiveSavedId(entry.id);
    showToast(`Loaded "${entry.label}"`);
  };

  const handleDeleteSaved = (id) => {
    setSavedResumes((prev) => prev.filter((r) => r.id !== id));
    if (activeSavedId === id) setActiveSavedId(null);
    showToast('Removed saved resume version');
  };

  // --- Export Handlers ---
  const handleDownloadPdf = () => {
    try {
      const fileName = downloadResumePdf(resumeData);
      showToast(`Downloaded ${fileName} (Times New Roman • ATS PDF)`);
    } catch (err) {
      setExtractError(err?.message || 'PDF generation failed. Try Print / Save as PDF.');
    }
  };

  const handleDownloadDoc = () => {
    const fileName = downloadResumeDoc(resumeData);
    showToast(`Downloaded ${fileName} (Word • Times New Roman)`);
  };

  const handleDownloadTxt = () => {
    const fileName = downloadResumeTxt(resumeData);
    showToast(`Downloaded ${fileName} (Plain-Text ATS)`);
  };

  const handlePrint = () => {
    printResume(resumeData);
  };

  // --- One-Click Add Missing JD Keyword ---
  const addKeywordToSkills = (kw) => {
    const formatted = formatKeywordLabel(kw);
    const current = resumeData.skills.core || '';
    const updated = current.trim() ? `${current.trim()}, ${formatted}` : formatted;
    setResumeData({
      ...resumeData,
      skills: { ...resumeData.skills, core: updated }
    });
    showToast(`Added "${formatted}" to Core Competencies`);
  };

  // --- Array Mutators ---
  const updateEducation = (idx, field, val) => {
    const next = resumeData.education.map((e, i) => (i === idx ? { ...e, [field]: val } : e));
    setResumeData({ ...resumeData, education: next });
  };
  const addEducation = () => {
    setResumeData({
      ...resumeData,
      education: [...resumeData.education, { institution: '', degree: '', score: '', year: '' }]
    });
  };
  const removeEducation = (idx) => {
    setResumeData({ ...resumeData, education: resumeData.education.filter((_, i) => i !== idx) });
  };

  const updateExperience = (idx, field, val) => {
    const next = resumeData.experience.map((e, i) => (i === idx ? { ...e, [field]: val } : e));
    setResumeData({ ...resumeData, experience: next });
  };
  const addExperience = () => {
    setResumeData({
      ...resumeData,
      experience: [
        ...resumeData.experience,
        { role: '', company: '', location: '', duration: '', points: [''] }
      ]
    });
  };
  const removeExperience = (idx) => {
    setResumeData({ ...resumeData, experience: resumeData.experience.filter((_, i) => i !== idx) });
  };

  const updateProject = (idx, field, val) => {
    const next = resumeData.projects.map((p, i) => (i === idx ? { ...p, [field]: val } : p));
    setResumeData({ ...resumeData, projects: next });
  };
  const addProject = () => {
    setResumeData({
      ...resumeData,
      projects: [...resumeData.projects, { title: '', tech: '', date: '', points: [''] }]
    });
  };
  const removeProject = (idx) => {
    setResumeData({ ...resumeData, projects: resumeData.projects.filter((_, i) => i !== idx) });
  };

  const updateCert = (idx, val) => {
    const next = resumeData.certifications.map((c, i) => (i === idx ? val : c));
    setResumeData({ ...resumeData, certifications: next });
  };
  const addCert = () => {
    setResumeData({ ...resumeData, certifications: [...resumeData.certifications, ''] });
  };
  const removeCert = (idx) => {
    setResumeData({
      ...resumeData,
      certifications: resumeData.certifications.filter((_, i) => i !== idx)
    });
  };

  const scoreTone =
    atsReport.score >= 88
      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
      : atsReport.score >= 70
      ? 'bg-amber-500/20 text-amber-300 border-amber-400/40'
      : 'bg-rose-500/20 text-rose-300 border-rose-400/40';

  return (
    <div className="space-y-5 animate-in fade-in duration-300">
      {/* Hidden File Input for Resume Upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Toast Feedback */}
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-[120] px-4 py-3 rounded-2xl bg-slate-900/95 border border-emerald-400/40 text-emerald-300 text-xs font-semibold shadow-2xl flex items-center gap-2 backdrop-blur-xl">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="p-5 sm:p-6 rounded-[28px] glass-inner-card border border-white/15 bg-gradient-to-r from-orange-500/15 via-amber-500/10 to-transparent backdrop-blur-2xl shadow-xl flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-orange-500/20 border border-orange-500/40 flex items-center justify-center text-orange-300 shadow-lg shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black font-heading text-white tracking-wide">
                ATS-Optimized Resume Builder
              </h1>
              <button
                type="button"
                onClick={() => setEditorTab('ats')}
                className={`text-[10px] px-2.5 py-0.5 rounded-full border font-bold uppercase cursor-pointer transition-transform hover:scale-105 ${scoreTone}`}
                title="Open ATS Audit & Keyword Matcher"
              >
                ATS Score: {atsReport.score}/100
              </button>
              <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-white/10 text-slate-200 border border-white/15 font-semibold">
                Times New Roman
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-0.5">
              Upload any PDF/DOCX resume to auto-extract every detail &amp; skill, optimize for ATS, and download vector text-selectable PDF/DOC files.
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isExtracting}
            className="px-4 py-2.5 rounded-2xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 text-xs font-bold flex items-center gap-2 cursor-pointer transition-all disabled:opacity-60"
          >
            {isExtracting ? <Loader2 className="w-4 h-4 animate-spin" /> : <UploadCloud className="w-4 h-4" />}
            <span>{isExtracting ? 'Extracting...' : 'Upload Resume'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            className="px-4 py-2.5 rounded-2xl btn-orange-glow text-white text-xs font-bold flex items-center gap-2 cursor-pointer shadow-lg hover:scale-[1.02] transition-transform"
          >
            <Download className="w-4 h-4" />
            <span>Download PDF</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadDoc}
            className="px-3.5 py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-slate-100 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
            title="Download editable Word (.doc) in Times New Roman"
          >
            <FileDown className="w-4 h-4 text-blue-300" />
            <span>DOC</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="px-3.5 py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-slate-100 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
            title="Print clean resume only"
          >
            <Printer className="w-4 h-4 text-slate-300" />
            <span>Print</span>
          </button>
        </div>
      </div>

      {/* Upload & Auto-Extract Dropzone + Saved Resumes Bar */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Drag-and-Drop Resume Extractor */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`xl:col-span-7 p-4 rounded-[24px] border border-dashed transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            isDragging
              ? 'bg-cyan-500/20 border-cyan-400 shadow-lg shadow-cyan-500/20'
              : 'glass-inner-card border-white/20 hover:border-cyan-400/50'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 flex items-center justify-center shrink-0">
              {isExtracting ? <Loader2 className="w-5 h-5 animate-spin" /> : <UploadCloud className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <span>Upload Existing Resume to Auto-Extract Everything</span>
                <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              </div>
              <p className="text-[11px] text-slate-400">
                Drop a <strong className="text-slate-200">.pdf</strong>, <strong className="text-slate-200">.docx</strong>, or <strong className="text-slate-200">.txt</strong> file — extracts contact info, summary, education, all skills, experience, projects &amp; certifications instantly.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isExtracting}
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white text-xs font-semibold shrink-0 cursor-pointer transition-colors disabled:opacity-60"
          >
            Choose File
          </button>
        </div>

        {/* Saved Resume Versions Switcher */}
        <div className="xl:col-span-5 p-4 rounded-[24px] glass-inner-card border border-white/15 flex flex-col justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={resumeLabel}
              onChange={(e) => setResumeLabel(e.target.value)}
              placeholder="Resume title (e.g. Full-Stack Resume)"
              className="flex-1 min-w-0 glass-input px-3 py-1.5 rounded-xl text-xs text-white"
            />
            <button
              type="button"
              onClick={handleSaveVersion}
              className="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-emerald-300 text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save</span>
            </button>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 text-[11px]">
            {savedResumes.length === 0 ? (
              <span className="text-slate-400">
                Save tailored versions here to switch &amp; download any specific resume.
              </span>
            ) : (
              savedResumes.map((entry) => (
                <div
                  key={entry.id}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border shrink-0 transition-colors ${
                    activeSavedId === entry.id
                      ? 'bg-orange-500/20 border-orange-400/50 text-orange-200'
                      : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleLoadSaved(entry)}
                    className="font-semibold cursor-pointer max-w-[130px] truncate"
                    title={`Load ${entry.label}`}
                  >
                    {entry.label}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSaved(entry.id)}
                    className="text-slate-400 hover:text-rose-400 cursor-pointer"
                    title="Delete saved version"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Extraction Error Banner */}
      {extractError && (
        <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/35 text-rose-200 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{extractError}</span>
          </div>
          <button
            type="button"
            onClick={() => setExtractError('')}
            className="text-rose-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Extraction Success Summary Banner */}
      {extractStats && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-xs space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-emerald-300 font-bold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Successfully extracted from &ldquo;{extractStats.fileName}&rdquo;</span>
            </div>
            <div className="flex items-center gap-2">
              {rawExtractedText && (
                <button
                  type="button"
                  onClick={() => setShowRawText((v) => !v)}
                  className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{showRawText ? 'Hide Raw Text' : 'Inspect Extracted Text'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setExtractStats(null);
                  setShowRawText(false);
                }}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 text-[11px] text-slate-200">
            {extractStats.extractedFields.length > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15">
                Fields: <strong>{extractStats.extractedFields.join(', ')}</strong>
              </span>
            )}
            <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-cyan-200">
              Skills: <strong>{extractStats.skillsCount}</strong>
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15">
              Education: <strong>{extractStats.educationCount}</strong>
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15">
              Experience: <strong>{extractStats.experienceCount}</strong>
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15">
              Projects: <strong>{extractStats.projectsCount}</strong>
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15">
              Certifications: <strong>{extractStats.certificationsCount}</strong>
            </span>
          </div>

          {showRawText && rawExtractedText && (
            <pre className="mt-2 p-3 rounded-xl bg-slate-950/90 border border-white/10 text-[11px] text-slate-300 max-h-48 overflow-y-auto whitespace-pre-wrap font-mono">
              {rawExtractedText}
            </pre>
          )}
        </div>
      )}

      {/* Main Split Editor & Live Preview Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (5 Cols): Complete Section Editor + ATS Audit */}
        <div className="lg:col-span-5 space-y-4">
          <div className="p-4 sm:p-5 rounded-[28px] glass-inner-card border border-white/10 space-y-4 text-xs">
            {/* Section Navigation Pills */}
            <div className="flex flex-wrap gap-1.5 pb-3 border-b border-white/10">
              {EDITOR_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = editorTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setEditorTab(tab.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold transition-all cursor-pointer ${
                      active
                        ? 'bg-gradient-to-r from-[#ff7849] to-[#f97316] text-white shadow-md shadow-orange-500/25'
                        : 'bg-white/5 text-slate-300 hover:text-white hover:bg-white/10 border border-white/10'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* PERSONAL TAB */}
            {editorTab === 'personal' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-slate-400 text-[10px] font-semibold block mb-1">Full Name *</label>
                    <input
                      type="text"
                      value={resumeData.fullName}
                      onChange={(e) => setResumeData({ ...resumeData, fullName: e.target.value })}
                      className="w-full glass-input px-3 py-2 rounded-xl text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 text-[10px] font-semibold block mb-1">Email *</label>
                    <input
                      type="email"
                      value={resumeData.email}
                      onChange={(e) => setResumeData({ ...resumeData, email: e.target.value })}
                      className="w-full glass-input px-3 py-2 rounded-xl text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-slate-400 text-[10px] font-semibold block mb-1">Phone *</label>
                    <input
                      type="text"
                      value={resumeData.phone}
                      onChange={(e) => setResumeData({ ...resumeData, phone: e.target.value })}
                      className="w-full glass-input px-3 py-2 rounded-xl text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 text-[10px] font-semibold block mb-1">Location *</label>
                    <input
                      type="text"
                      value={resumeData.location}
                      onChange={(e) => setResumeData({ ...resumeData, location: e.target.value })}
                      className="w-full glass-input px-3 py-2 rounded-xl text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-slate-400 text-[10px] font-semibold block mb-1">LinkedIn URL</label>
                    <input
                      type="text"
                      placeholder="linkedin.com/in/username"
                      value={resumeData.linkedin}
                      onChange={(e) => setResumeData({ ...resumeData, linkedin: e.target.value })}
                      className="w-full glass-input px-3 py-2 rounded-xl text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 text-[10px] font-semibold block mb-1">GitHub URL</label>
                    <input
                      type="text"
                      placeholder="github.com/username"
                      value={resumeData.github}
                      onChange={(e) => setResumeData({ ...resumeData, github: e.target.value })}
                      className="w-full glass-input px-3 py-2 rounded-xl text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-slate-400 text-[10px] font-semibold block mb-1">Portfolio / Website (optional)</label>
                  <input
                    type="text"
                    placeholder="yourportfolio.dev"
                    value={resumeData.portfolio}
                    onChange={(e) => setResumeData({ ...resumeData, portfolio: e.target.value })}
                    className="w-full glass-input px-3 py-2 rounded-xl text-xs"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-slate-400 text-[10px] font-semibold">Professional Summary (22–65 words recommended)</label>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {(resumeData.summary || '').trim().split(/\s+/).filter(Boolean).length} words
                    </span>
                  </div>
                  <textarea
                    rows={4}
                    value={resumeData.summary}
                    onChange={(e) => setResumeData({ ...resumeData, summary: e.target.value })}
                    className="w-full glass-input p-3 rounded-xl text-xs leading-relaxed"
                  />
                </div>
              </div>
            )}

            {/* EDUCATION TAB */}
            {editorTab === 'education' && (
              <div className="space-y-3">
                {resumeData.education.map((edu, idx) => (
                  <div key={idx} className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-orange-300">Education #{idx + 1}</span>
                      <button
                        type="button"
                        onClick={() => removeEducation(idx)}
                        className="text-slate-400 hover:text-rose-400 cursor-pointer"
                        title="Remove"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <input
                      type="text"
                      placeholder="Institution / University Name"
                      value={edu.institution}
                      onChange={(e) => updateEducation(idx, 'institution', e.target.value)}
                      className="w-full glass-input px-3 py-2 rounded-xl text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Degree / Program (e.g. B.Tech in CSE)"
                      value={edu.degree}
                      onChange={(e) => updateEducation(idx, 'degree', e.target.value)}
                      className="w-full glass-input px-3 py-2 rounded-xl text-xs"
                    />
                    <div className="grid grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        placeholder="CGPA / Percentage"
                        value={edu.score}
                        onChange={(e) => updateEducation(idx, 'score', e.target.value)}
                        className="w-full glass-input px-3 py-2 rounded-xl text-xs"
                      />
                      <input
                        type="text"
                        placeholder="Year (e.g. 2022 - 2026)"
                        value={edu.year}
                        onChange={(e) => updateEducation(idx, 'year', e.target.value)}
                        className="w-full glass-input px-3 py-2 rounded-xl text-xs"
                      />
                    </div>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={addEducation}
                  className="w-full py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-dashed border-white/20 text-slate-200 font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Education</span>
                </button>
              </div>
            )}

            {/* SKILLS TAB */}
            {editorTab === 'skills' && (
              <div className="space-y-3">
                <p className="text-[11px] text-slate-400">
                  Separate skills with commas. ATS parsers favor cleanly categorized skill lists matching job descriptions.
                </p>
                <div>
                  <label className="text-slate-300 text-[10px] font-semibold block mb-1">Languages</label>
                  <textarea
                    rows={2}
                    placeholder="Java, Python, C++, JavaScript, TypeScript, SQL"
                    value={resumeData.skills.languages}
                    onChange={(e) =>
                      setResumeData({
                        ...resumeData,
                        skills: { ...resumeData.skills, languages: e.target.value }
                      })
                    }
                    className="w-full glass-input px-3 py-2 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="text-slate-300 text-[10px] font-semibold block mb-1">Frameworks &amp; Libraries</label>
                  <textarea
                    rows={2}
                    placeholder="React.js, Spring Boot, Node.js, Express.js, TailwindCSS"
                    value={resumeData.skills.frameworks}
                    onChange={(e) =>
                      setResumeData({
                        ...resumeData,
                        skills: { ...resumeData.skills, frameworks: e.target.value }
                      })
                    }
                    className="w-full glass-input px-3 py-2 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="text-slate-300 text-[10px] font-semibold block mb-1">Tools, Cloud &amp; Databases</label>
                  <textarea
                    rows={2}
                    placeholder="Docker, Git, AWS, MongoDB, PostgreSQL, Postman"
                    value={resumeData.skills.tools}
                    onChange={(e) =>
                      setResumeData({
                        ...resumeData,
                        skills: { ...resumeData.skills, tools: e.target.value }
                      })
                    }
                    className="w-full glass-input px-3 py-2 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="text-slate-300 text-[10px] font-semibold block mb-1">Core Competencies / Domain Skills</label>
                  <textarea
                    rows={2}
                    placeholder="Data Structures & Algorithms, REST APIs, System Design, OOP, Agile"
                    value={resumeData.skills.core}
                    onChange={(e) =>
                      setResumeData({
                        ...resumeData,
                        skills: { ...resumeData.skills, core: e.target.value }
                      })
                    }
                    className="w-full glass-input px-3 py-2 rounded-xl text-xs"
                  />
                </div>
              </div>
            )}

            {/* EXPERIENCE TAB */}
            {editorTab === 'experience' && (
              <div className="space-y-3">
                {resumeData.experience.length === 0 && (
                  <p className="text-[11px] text-slate-400">
                    No internships or work experience added yet. Click below to add one.
                  </p>
                )}
                {resumeData.experience.map((exp, idx) => (
                  <div key={idx} className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-orange-300">Experience #{idx + 1}</span>
                      <button
                        type="button"
                        onClick={() => removeExperience(idx)}
                        className="text-slate-400 hover:text-rose-400 cursor-pointer"
                        title="Remove"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        placeholder="Role / Job Title"
                        value={exp.role}
                        onChange={(e) => updateExperience(idx, 'role', e.target.value)}
                        className="w-full glass-input px-3 py-2 rounded-xl text-xs"
                      />
                      <input
                        type="text"
                        placeholder="Company Name"
                        value={exp.company}
                        onChange={(e) => updateExperience(idx, 'company', e.target.value)}
                        className="w-full glass-input px-3 py-2 rounded-xl text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        placeholder="Location"
                        value={exp.location}
                        onChange={(e) => updateExperience(idx, 'location', e.target.value)}
                        className="w-full glass-input px-3 py-2 rounded-xl text-xs"
                      />
                      <input
                        type="text"
                        placeholder="Duration (e.g. May 2025 - Jul 2025)"
                        value={exp.duration}
                        onChange={(e) => updateExperience(idx, 'duration', e.target.value)}
                        className="w-full glass-input px-3 py-2 rounded-xl text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-slate-400 text-[10px] font-semibold block mb-1">
                        Bullet Points (one per line — start with action verbs &amp; metrics)
                      </label>
                      <textarea
                        rows={4}
                        value={(exp.points || []).join('\n')}
                        onChange={(e) => updateExperience(idx, 'points', e.target.value.split('\n'))}
                        placeholder="Engineered REST APIs reducing latency by 35%..."
                        className="w-full glass-input p-2.5 rounded-xl text-xs leading-relaxed"
                      />
                    </div>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={addExperience}
                  className="w-full py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-dashed border-white/20 text-slate-200 font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Experience / Internship</span>
                </button>
              </div>
            )}

            {/* PROJECTS TAB */}
            {editorTab === 'projects' && (
              <div className="space-y-3">
                {resumeData.projects.map((proj, idx) => (
                  <div key={idx} className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-orange-300">Project #{idx + 1}</span>
                      <button
                        type="button"
                        onClick={() => removeProject(idx)}
                        className="text-slate-400 hover:text-rose-400 cursor-pointer"
                        title="Remove"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <input
                      type="text"
                      placeholder="Project Title"
                      value={proj.title}
                      onChange={(e) => updateProject(idx, 'title', e.target.value)}
                      className="w-full glass-input px-3 py-2 rounded-xl text-xs"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        placeholder="Tech Stack (e.g. React, Spring Boot)"
                        value={proj.tech}
                        onChange={(e) => updateProject(idx, 'tech', e.target.value)}
                        className="sm:col-span-2 w-full glass-input px-3 py-2 rounded-xl text-xs"
                      />
                      <input
                        type="text"
                        placeholder="Year"
                        value={proj.date || ''}
                        onChange={(e) => updateProject(idx, 'date', e.target.value)}
                        className="w-full glass-input px-3 py-2 rounded-xl text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-slate-400 text-[10px] font-semibold block mb-1">
                        Bullet Points (one per line)
                      </label>
                      <textarea
                        rows={4}
                        value={(proj.points || []).join('\n')}
                        onChange={(e) => updateProject(idx, 'points', e.target.value.split('\n'))}
                        className="w-full glass-input p-2.5 rounded-xl text-xs leading-relaxed"
                      />
                    </div>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={addProject}
                  className="w-full py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-dashed border-white/20 text-slate-200 font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Project</span>
                </button>
              </div>
            )}

            {/* CERTIFICATIONS TAB */}
            {editorTab === 'certs' && (
              <div className="space-y-2.5">
                {resumeData.certifications.map((cert, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Certification, honor, or achievement"
                      value={cert}
                      onChange={(e) => updateCert(idx, e.target.value)}
                      className="flex-1 glass-input px-3 py-2 rounded-xl text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => removeCert(idx)}
                      className="p-2 rounded-xl bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"
                      title="Remove"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={addCert}
                  className="w-full py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-dashed border-white/20 text-slate-200 font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Certification / Achievement</span>
                </button>
              </div>
            )}

            {/* ATS AUDIT & KEYWORD MATCHER TAB */}
            {editorTab === 'ats' && (
              <div className="space-y-4">
                {/* Score Summary */}
                <div className="p-4 rounded-2xl bg-slate-900/70 border border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">
                        Live ATS Compatibility Score
                      </div>
                      <div className="text-sm font-bold text-white mt-0.5">{atsReport.grade}</div>
                    </div>
                    <div className={`px-3 py-1.5 rounded-xl border text-lg font-black font-mono ${scoreTone}`}>
                      {atsReport.score}%
                    </div>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        atsReport.score >= 88
                          ? 'bg-emerald-400'
                          : atsReport.score >= 70
                          ? 'bg-amber-400'
                          : 'bg-rose-400'
                      }`}
                      style={{ width: `${atsReport.score}%` }}
                    />
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Word count: <strong className="text-slate-200">{atsReport.wordCount}</strong> • Font: <strong className="text-slate-200">Times New Roman</strong> • Single-column vector PDF
                  </div>
                </div>

                {/* Job Description Keyword Matcher */}
                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-white block">
                    Target Job Description Keyword Matcher (Optional)
                  </label>
                  <textarea
                    rows={4}
                    value={jobDescription}
                    onChange={(e) => setJobDescription(e.target.value)}
                    placeholder="Paste the job description here to detect matched & missing ATS keywords..."
                    className="w-full glass-input p-3 rounded-xl text-xs leading-relaxed"
                  />
                  {atsReport.hasJd && (
                    <div className="space-y-2 pt-1">
                      {atsReport.matchedKeywords.length > 0 && (
                        <div>
                          <div className="text-[10px] font-bold text-emerald-300 uppercase mb-1">
                            Matched Keywords ({atsReport.matchedKeywords.length})
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {atsReport.matchedKeywords.map((kw) => (
                              <span
                                key={kw}
                                className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-[10px] font-semibold"
                              >
                                ✓ {formatKeywordLabel(kw)}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                      {atsReport.missingKeywords.length > 0 && (
                        <div>
                          <div className="text-[10px] font-bold text-amber-300 uppercase mb-1">
                            Missing Keywords — Click to Add ({atsReport.missingKeywords.length})
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {atsReport.missingKeywords.map((kw) => (
                              <button
                                key={kw}
                                type="button"
                                onClick={() => addKeywordToSkills(kw)}
                                className="px-2 py-0.5 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-amber-200 text-[10px] font-semibold cursor-pointer transition-colors"
                              >
                                + {formatKeywordLabel(kw)}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Detailed Checklist */}
                <div className="space-y-2">
                  <div className="text-[11px] font-bold text-white">ATS Criteria Breakdown</div>
                  {atsReport.checks.map((check) => (
                    <div
                      key={check.id}
                      className="p-2.5 rounded-xl bg-white/5 border border-white/10 space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-white flex items-center gap-1.5">
                          {check.passed ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          ) : (
                            <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          )}
                          {check.label}
                        </span>
                        <span className="font-mono text-slate-300">
                          {check.score}/{check.max}
                        </span>
                      </div>
                      <p className="text-[10.5px] text-slate-400 pl-5">{check.tip}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN (7 Cols): Times New Roman ATS Resume Preview */}
        <div className="lg:col-span-7 space-y-3">
          {/* Preview Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl glass-inner-card border border-white/10 text-[11px]">
            <div className="flex items-center gap-2 text-slate-300">
              <FileType2 className="w-4 h-4 text-orange-400 shrink-0" />
              <span className="font-semibold text-white">Times New Roman</span>
              <span className="text-slate-500">•</span>
              <span>Single-Column ATS Standard</span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPreviewMode('formatted')}
                className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors ${
                  previewMode === 'formatted'
                    ? 'bg-orange-500/25 text-orange-200 border border-orange-400/40'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                Formatted Sheet
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode('plaintext')}
                className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors ${
                  previewMode === 'plaintext'
                    ? 'bg-orange-500/25 text-orange-200 border border-orange-400/40'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                ATS Plain Text
              </button>
              <button
                type="button"
                onClick={handleDownloadTxt}
                className="px-2.5 py-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 border border-white/10 font-semibold cursor-pointer"
                title="Download plain-text ATS verification file"
              >
                .TXT
              </button>
            </div>
          </div>

          {previewMode === 'plaintext' ? (
            <div className="bg-slate-950 text-slate-200 rounded-[24px] p-6 border border-white/15 shadow-2xl">
              <div className="text-[11px] text-emerald-300 font-semibold mb-3 pb-2 border-b border-white/10">
                Exact linear text stream that Applicant Tracking Systems (Workday, Greenhouse, Lever, Taleo) parse:
              </div>
              <pre className="whitespace-pre-wrap text-[12px] leading-relaxed font-mono text-slate-200">
                {plainTextPreview}
              </pre>
            </div>
          ) : (
            /* Pure Times New Roman ATS Resume Paper Sheet */
            <div
              className="bg-white text-black rounded-[12px] shadow-2xl mx-auto overflow-hidden border border-slate-300"
              style={{
                fontFamily: TIMES_FONT,
                padding: '44px 48px',
                lineHeight: 1.42,
                color: '#000000'
              }}
            >
              {/* Header */}
              <header
                className="text-center pb-3 mb-4"
                style={{ borderBottom: '1.5px solid #000000' }}
              >
                <h1
                  style={{
                    fontFamily: TIMES_FONT,
                    fontSize: '24px',
                    fontWeight: 700,
                    letterSpacing: '0.04em',
                    textTransform: 'uppercase',
                    color: '#000000',
                    marginBottom: '5px',
                    lineHeight: 1.15
                  }}
                >
                  {resumeData.fullName || 'YOUR FULL NAME'}
                </h1>
                <div
                  style={{
                    fontFamily: TIMES_FONT,
                    fontSize: '12.5px',
                    color: '#111111',
                    lineHeight: 1.45
                  }}
                >
                  {contactParts.join('  |  ')}
                </div>
              </header>

              {/* Professional Summary */}
              {resumeData.summary?.trim() && (
                <section className="mb-4">
                  <h2
                    style={{
                      fontFamily: TIMES_FONT,
                      fontSize: '13.5px',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                      borderBottom: '1px solid #000000',
                      paddingBottom: '2px',
                      marginBottom: '7px',
                      color: '#000000'
                    }}
                  >
                    Professional Summary
                  </h2>
                  <p
                    style={{
                      fontFamily: TIMES_FONT,
                      fontSize: '12.8px',
                      lineHeight: 1.45,
                      color: '#111111',
                      textAlign: 'justify'
                    }}
                  >
                    {resumeData.summary.trim()}
                  </p>
                </section>
              )}

              {/* Education */}
              {resumeData.education.some((e) => e.institution?.trim() || e.degree?.trim()) && (
                <section className="mb-4">
                  <h2
                    style={{
                      fontFamily: TIMES_FONT,
                      fontSize: '13.5px',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                      borderBottom: '1px solid #000000',
                      paddingBottom: '2px',
                      marginBottom: '7px',
                      color: '#000000'
                    }}
                  >
                    Education
                  </h2>
                  <div className="space-y-2.5">
                    {resumeData.education
                      .filter((e) => e.institution?.trim() || e.degree?.trim())
                      .map((edu, i) => (
                        <div key={i}>
                          <div className="flex justify-between items-baseline gap-4">
                            <span style={{ fontWeight: 700, fontSize: '13px', color: '#000000' }}>
                              {edu.institution}
                            </span>
                            <span style={{ fontSize: '12.2px', color: '#111111', whiteSpace: 'nowrap' }}>
                              {edu.year}
                            </span>
                          </div>
                          <div style={{ fontSize: '12.5px', fontStyle: 'italic', color: '#111111', marginTop: '1px' }}>
                            {[edu.degree?.trim(), edu.score?.trim()].filter(Boolean).join('  |  ')}
                          </div>
                        </div>
                      ))}
                  </div>
                </section>
              )}

              {/* Technical Skills */}
              {skillRows.length > 0 && (
                <section className="mb-4">
                  <h2
                    style={{
                      fontFamily: TIMES_FONT,
                      fontSize: '13.5px',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                      borderBottom: '1px solid #000000',
                      paddingBottom: '2px',
                      marginBottom: '7px',
                      color: '#000000'
                    }}
                  >
                    Technical Skills
                  </h2>
                  <div className="space-y-1">
                    {skillRows.map((row) => (
                      <div key={row.label} style={{ fontSize: '12.6px', lineHeight: 1.44, color: '#111111' }}>
                        <strong style={{ color: '#000000' }}>{row.label}:</strong> {row.value}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Experience */}
              {resumeData.experience.some((e) => e.role?.trim() || e.company?.trim()) && (
                <section className="mb-4">
                  <h2
                    style={{
                      fontFamily: TIMES_FONT,
                      fontSize: '13.5px',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                      borderBottom: '1px solid #000000',
                      paddingBottom: '2px',
                      marginBottom: '7px',
                      color: '#000000'
                    }}
                  >
                    Experience
                  </h2>
                  <div className="space-y-3">
                    {resumeData.experience
                      .filter((e) => e.role?.trim() || e.company?.trim())
                      .map((exp, idx) => (
                        <div key={idx}>
                          <div className="flex justify-between items-baseline gap-4">
                            <span style={{ fontWeight: 700, fontSize: '13px', color: '#000000' }}>
                              {[exp.role?.trim(), exp.company?.trim()].filter(Boolean).join(' — ')}
                            </span>
                            <span style={{ fontSize: '12.2px', fontStyle: 'italic', color: '#111111', whiteSpace: 'nowrap' }}>
                              {[exp.location?.trim(), exp.duration?.trim()].filter(Boolean).join(' | ')}
                            </span>
                          </div>
                          {(exp.points || []).some((pt) => pt?.trim()) && (
                            <ul
                              className="list-disc"
                              style={{
                                marginLeft: '18px',
                                marginTop: '3px',
                                paddingLeft: '2px',
                                fontSize: '12.5px',
                                lineHeight: 1.42,
                                color: '#111111'
                              }}
                            >
                              {exp.points
                                .filter((pt) => pt?.trim())
                                .map((pt, ptIdx) => (
                                  <li key={ptIdx} style={{ marginBottom: '2.5px' }}>
                                    {pt.trim()}
                                  </li>
                                ))}
                            </ul>
                          )}
                        </div>
                      ))}
                  </div>
                </section>
              )}

              {/* Projects */}
              {resumeData.projects.some((p) => p.title?.trim()) && (
                <section className="mb-4">
                  <h2
                    style={{
                      fontFamily: TIMES_FONT,
                      fontSize: '13.5px',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                      borderBottom: '1px solid #000000',
                      paddingBottom: '2px',
                      marginBottom: '7px',
                      color: '#000000'
                    }}
                  >
                    Projects
                  </h2>
                  <div className="space-y-3">
                    {resumeData.projects
                      .filter((p) => p.title?.trim())
                      .map((proj, pIdx) => (
                        <div key={pIdx}>
                          <div className="flex justify-between items-baseline gap-4">
                            <span style={{ fontWeight: 700, fontSize: '13px', color: '#000000' }}>
                              {proj.title}
                            </span>
                            <span style={{ fontSize: '12px', fontStyle: 'italic', color: '#222222', textAlign: 'right' }}>
                              {[proj.tech?.trim(), proj.date?.trim()].filter(Boolean).join(' | ')}
                            </span>
                          </div>
                          {(proj.points || []).some((pt) => pt?.trim()) && (
                            <ul
                              className="list-disc"
                              style={{
                                marginLeft: '18px',
                                marginTop: '3px',
                                paddingLeft: '2px',
                                fontSize: '12.5px',
                                lineHeight: 1.42,
                                color: '#111111'
                              }}
                            >
                              {proj.points
                                .filter((pt) => pt?.trim())
                                .map((pt, ptIdx) => (
                                  <li key={ptIdx} style={{ marginBottom: '2.5px' }}>
                                    {pt.trim()}
                                  </li>
                                ))}
                            </ul>
                          )}
                        </div>
                      ))}
                  </div>
                </section>
              )}

              {/* Certifications & Achievements */}
              {resumeData.certifications.some((c) => c?.trim()) && (
                <section>
                  <h2
                    style={{
                      fontFamily: TIMES_FONT,
                      fontSize: '13.5px',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                      borderBottom: '1px solid #000000',
                      paddingBottom: '2px',
                      marginBottom: '7px',
                      color: '#000000'
                    }}
                  >
                    Certifications &amp; Achievements
                  </h2>
                  <ul
                    className="list-disc"
                    style={{
                      marginLeft: '18px',
                      paddingLeft: '2px',
                      fontSize: '12.5px',
                      lineHeight: 1.42,
                      color: '#111111'
                    }}
                  >
                    {resumeData.certifications
                      .filter((c) => c?.trim())
                      .map((c, i) => (
                        <li key={i} style={{ marginBottom: '2.5px' }}>
                          {c.trim()}
                        </li>
                      ))}
                  </ul>
                </section>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
