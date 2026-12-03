import React, { useState } from 'react';
import { ExternalLink, FolderGit2, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { PortfolioProject, UserProfile } from '../types.ts';

interface ShowcaseSectionProps {
  profile: UserProfile | null;
  projects: PortfolioProject[];
  onRefreshWorkspace: () => Promise<void>;
}

const FEATURED_PREVIEW_IMG =
  '/src/assets/images/showcase_architecture_preview_1796215562672.jpg';

export function ShowcaseSection({
  profile,
  projects,
  onRefreshWorkspace,
}: ShowcaseSectionProps) {
  const { firebaseUser, signInWithGoogle, apiFetch } = useAuth();
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [techStackRaw, setTechStackRaw] = useState('TypeScript, React, PostgreSQL');
  const [repoUrl, setRepoUrl] = useState('');
  const [liveUrl, setLiveUrl] = useState('');
  const [impactMetric, setImpactMetric] = useState('');
  const [featured, setFeatured] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      await signInWithGoogle();
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await apiFetch('/api/projects', {
        method: 'POST',
        body: JSON.stringify({
          title,
          tagline,
          description,
          techStack: techStackRaw
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          repoUrl,
          liveUrl,
          impactMetric,
          imageUrl: featured ? FEATURED_PREVIEW_IMG : '',
          featured,
        }),
      });
      setTitle('');
      setTagline('');
      setDescription('');
      setRepoUrl('');
      setLiveUrl('');
      setImpactMetric('');
      setShowForm(false);
      await onRefreshWorkspace();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save project.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!firebaseUser) return;
    await apiFetch(`/api/projects/${id}`, { method: 'DELETE' });
    await onRefreshWorkspace();
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end dark:border-slate-800">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            04. Build & Showcase
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Portfolio proof & public engineering showcase
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
            Document shipped projects with measurable outcomes, repository links, and stack architecture for recruiters and mentors.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (!firebaseUser) {
              signInWithGoogle();
              return;
            }
            setShowForm((prev) => !prev);
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          {showForm ? 'Cancel' : 'Add Project Build'}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="space-y-4 rounded-xl border border-slate-200/80 bg-white/86 backdrop-blur-md p-6 dark:border-slate-800/80 dark:bg-slate-900/74"
        >
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Publish New Portfolio Project
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Project Title
              </label>
              <input
                required
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Distributed Vector Query Cache"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                One-line Tagline
              </label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="Sub-15ms semantic retrieval over 100k docs"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Architecture & Problem Solved
            </label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain what you built, engineering tradeoffs, and verification..."
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Tech Stack (comma-separated)
              </label>
              <input
                type="text"
                value={techStackRaw}
                onChange={(e) => setTechStackRaw(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                GitHub Repository URL
              </label>
              <input
                type="url"
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
                placeholder="https://github.com/username/repo"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Live Demo URL
              </label>
              <input
                type="url"
                value={liveUrl}
                onChange={(e) => setLiveUrl(e.target.value)}
                placeholder="https://project.example.com"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex-1 min-w-[240px]">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Measurable Outcome / Impact
              </label>
              <input
                type="text"
                value={impactMetric}
                onChange={(e) => setImpactMetric(e.target.value)}
                placeholder="e.g. Reduced p95 query latency by 42% across 12k requests"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <label className="mt-5 flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600"
              />
              Feature on Professional Identity
            </label>
          </div>

          {error && <p className="text-xs text-red-600">{error}</p>}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? 'Publishing...' : 'Publish Project'}
            </button>
          </div>
        </form>
      )}

      {/* Professional Identity Preview Strip */}
      <section className="grid items-stretch gap-6 rounded-xl border border-slate-200/80 bg-white/86 backdrop-blur-md p-6 lg:grid-cols-[1.3fr_1fr] dark:border-slate-800/80 dark:bg-slate-900/74">
        <div className="flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Public Portfolio Identity Preview
            </p>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              {profile?.name || 'Student Builder'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {profile?.headline || 'Computer Science & Systems Builder'} ·{' '}
              {profile?.university || 'University'} ({profile?.graduationYear || '2027'})
            </p>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {profile?.bio ||
                'Add your university, target role, and engineering bio in Professional Identity to personalize your showcase card.'}
            </p>
          </div>

          <div className="space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Core Stack
            </p>
            <p className="text-xs text-slate-700 dark:text-slate-300">
              {(profile?.skills || []).length > 0
                ? profile!.skills.map((s) => s.name).join(' · ')
                : 'TypeScript · React · PostgreSQL · pgvector'}
            </p>
          </div>
        </div>

        <div className="relative min-h-[210px] overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-950">
          <img
            src={FEATURED_PREVIEW_IMG}
            alt="Engineering workstation hardware and software prototype"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/40 to-transparent p-4">
            <p className="text-xs font-medium text-slate-200">
              Featured Capstone Visual · {projects.length} Published Builds
            </p>
          </div>
        </div>
      </section>

      {/* Projects List */}
      {projects.length === 0 ? (
        <div className="rounded-xl border border-slate-200/80 bg-white/86 backdrop-blur-md p-8 text-center dark:border-slate-800/80 dark:bg-slate-900/74">
          <FolderGit2 className="mx-auto h-8 w-8 text-slate-400" />
          <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
            No portfolio builds published yet
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-600 dark:text-slate-400">
            Add your class capstones, hackathon prototypes, or open-source libraries to prove your skills to hiring teams.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {projects.map((proj) => (
            <article
              key={proj.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-white/86 backdrop-blur-md p-6 dark:border-slate-800/80 dark:bg-slate-900/74"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {proj.featured ? 'Featured Build' : 'Portfolio Build'} ·{' '}
                      {proj.tagline}
                    </p>
                    <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">
                      {proj.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(proj.id)}
                    className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-600 dark:hover:bg-slate-800"
                    aria-label={`Delete ${proj.title}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {proj.description}
                </p>

                {proj.impactMetric && (
                  <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    Outcome: {proj.impactMetric}
                  </p>
                )}

                {proj.techStack && proj.techStack.length > 0 && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Stack: {proj.techStack.join(' · ')}
                  </p>
                )}
              </div>

              {(proj.repoUrl || proj.liveUrl) && (
                <div className="mt-4 flex items-center gap-4 border-t border-slate-100 pt-3.5 text-xs dark:border-slate-800">
                  {proj.repoUrl && (
                    <a
                      href={proj.repoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-blue-600 hover:underline dark:text-blue-400"
                    >
                      Repository <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  {proj.liveUrl && (
                    <a
                      href={proj.liveUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-blue-600 hover:underline dark:text-blue-400"
                    >
                      Live Demo <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
