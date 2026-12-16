import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Search, Upload } from 'lucide-react';
import { hrApi, submitPublicCareerApply } from '../../../core/api/hr';
import { Button } from '../../../core/components/ui/button';
import { Card } from '../../../core/components/ui/card';
import TextField from '../../../core/components/TextField';
import { TintChip } from '../../../core/components/TintChip';
import { navigate } from '../../../core/router';
import {
  EMPLOYMENT_TYPE_LABELS,
  formatSalaryRange,
  formatVnDate,
  SOURCE_LABELS,
} from '../hr-format';
import { CANDIDATE_SOURCES } from 'backend/contract';

export function PublicCareersListScreen({ slug }: { slug: string }) {
  const [company, setCompany] = useState<{ name: string; slug: string; intro: string; contactEmail: string | null } | null>(null);
  const [jobs, setJobs] = useState<Record<string, unknown>[]>([]);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');

  useEffect(() => {
    hrApi
      .getPublicCareers(slug)
      .then((res) => {
        setCompany(res.company);
        setJobs(res.items);
      })
      .catch(() => setError('Không tìm thấy trang tuyển dụng này.'));
  }, [slug]);

  if (error) {
    return (
      <div className="grid min-h-dvh place-items-center bg-page p-4">
        <Card className="p-8 text-center">
          <p className="text-lg font-semibold">{error}</p>
        </Card>
      </div>
    );
  }

  if (!company) return <div className="p-8 text-center text-sm text-muted-foreground">Đang tải…</div>;

  const filtered = jobs.filter((j) => !q.trim() || String(j.title).toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div className="min-h-dvh bg-page">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-16 max-w-[960px] items-center justify-between px-4">
          <span className="text-lg font-semibold text-[var(--color-primary)]">{company.name}</span>
          {company.contactEmail && <span className="text-xs text-muted-foreground">{company.contactEmail}</span>}
        </div>
      </header>
      <main className="mx-auto max-w-[960px] space-y-6 px-4 py-8">
        <div>
          <h1 data-test="careers-title" className="text-[28px] font-semibold">Cơ hội việc làm tại {company.name}</h1>
          {company.intro && <p className="mt-2 text-muted-foreground">{company.intro}</p>}
          <p className="mt-2 text-sm font-medium">{filtered.length} vị trí đang tuyển</p>
        </div>

        <div className="relative max-w-sm">
          <input data-test="careers-tim-vi-tri"
            type="search"
            placeholder="Tìm vị trí..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="h-10 w-full rounded-[var(--radius-ui)] border border-border bg-surface pr-9 pl-3 text-sm"
          />
          <Search className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        </div>

        {filtered.length === 0 ? (
          <Card className="p-8 text-center text-sm text-muted-foreground">
            Hiện chưa có vị trí đang tuyển. Hãy quay lại sau.
          </Card>
        ) : (
          <Card className="divide-y divide-border overflow-hidden">
            {filtered.map((j) => (
              <div
                key={String(j.id)}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 hover:bg-hover"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-base font-semibold">{String(j.title)}</p>
                    <TintChip color={j.departmentColor as 'blue'}>{String(j.departmentName)}</TintChip>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {String(j.location)}, {EMPLOYMENT_TYPE_LABELS[String(j.employmentType)]} ·{' '}
                    {formatSalaryRange(j.salaryMin as number | null, j.salaryMax as number | null, Boolean(j.salaryVisible))}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  {Boolean(j.deadline) && <span className="text-xs text-muted-foreground">Hạn nộp {formatVnDate(String(j.deadline))}</span>}
                  <Button data-test="careers-xem-va-ung-tuyen" onClick={() => navigate(`/careers/${slug}/${j.id}`)}>Xem và ứng tuyển</Button>
                </div>
              </div>
            ))}
          </Card>
        )}
      </main>
    </div>
  );
}

export function PublicCareerJobScreen({ slug, jobId }: { slug: string; jobId: number }) {
  const [company, setCompany] = useState<{ name: string; slug: string } | null>(null);
  const [job, setJob] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState('');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [source, setSource] = useState('careers_page');
  const [coverLetter, setCoverLetter] = useState('');
  const [consent, setConsent] = useState(false);
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    hrApi
      .getPublicJob(slug, jobId)
      .then((res) => {
        setCompany(res.company);
        setJob(res.job);
      })
      .catch(() => setError('Không tìm thấy vị trí tuyển dụng này.'));
  }, [slug, jobId]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!fullName.trim() || !email.trim() || !phone.trim()) {
      setFormError('Vui lòng nhập đầy đủ họ tên, email và số điện thoại.');
      return;
    }
    if (!cvFile) {
      setFormError('Vui lòng chọn tệp CV của bạn.');
      return;
    }
    if (!consent) {
      setFormError('Bạn cần đồng ý để chúng tôi xử lý hồ sơ.');
      return;
    }
    setFormError('');
    setSubmitting(true);
    try {
      const form = new FormData();
      form.set('fullName', fullName.trim());
      form.set('email', email.trim());
      form.set('phone', phone.trim());
      form.set('source', source);
      form.set('coverLetter', coverLetter.trim());
      form.set('consent', 'true');
      form.set('file', cvFile);

      await submitPublicCareerApply(slug, jobId, form);
      setSubmitted(true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Không gửi được hồ sơ.');
    } finally {
      setSubmitting(false);
    }
  }

  if (error) {
    return (
      <div className="grid min-h-dvh place-items-center bg-page p-4">
        <Card className="p-8 text-center">
          <p className="text-lg font-semibold">{error}</p>
        </Card>
      </div>
    );
  }

  if (!company || !job) return <div className="p-8 text-center text-sm text-muted-foreground">Đang tải…</div>;

  return (
    <div className="min-h-dvh bg-page">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-16 max-w-[960px] items-center px-4">
          <span className="text-lg font-semibold text-[var(--color-primary)]">{company.name}</span>
        </div>
      </header>
      <main className="mx-auto max-w-[960px] space-y-6 px-4 py-8">
        <button data-test="careers-tat-ca-vi-tri"
          type="button"
          onClick={() => navigate(`/careers/${slug}`)}
          className="inline-flex items-center gap-1.5 text-sm text-[var(--color-primary)] hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>Tất cả vị trí</span>
        </button>

        <div className="grid grid-cols-1 gap-8 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div className="space-y-6">
            <div>
              <h1 className="text-[28px] font-semibold">{String(job.title)}</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {String(job.location)}, {EMPLOYMENT_TYPE_LABELS[String(job.employmentType)]} ·{' '}
                {formatSalaryRange(job.salaryMin as number | null, job.salaryMax as number | null, Boolean(job.salaryVisible))}
              </p>
            </div>
            <Card className="space-y-5 p-6">
              <div>
                <h2 className="font-semibold">Mô tả công việc</h2>
                <p className="mt-1 whitespace-pre-line text-sm">{String(job.description)}</p>
              </div>
              {Boolean(job.requirements) && (
                <div>
                  <h2 className="font-semibold">Yêu cầu</h2>
                  <p className="mt-1 whitespace-pre-line text-sm">{String(job.requirements)}</p>
                </div>
              )}
              {Boolean(job.benefits) && (
                <div>
                  <h2 className="font-semibold">Quyền lợi</h2>
                  <p className="mt-1 whitespace-pre-line text-sm">{String(job.benefits)}</p>
                </div>
              )}
            </Card>
          </div>

          <div>
            <Card className="sticky top-6 p-6">
              {!job.isAccepting ? (
                <p className="text-center text-sm text-muted-foreground">Vị trí này đã ngừng nhận hồ sơ.</p>
              ) : submitted ? (
                <div className="space-y-3 text-center">
                  <CheckCircle2 className="mx-auto size-10 text-[var(--color-success)]" aria-hidden="true" />
                  <h2 className="text-lg font-semibold">Đã nhận hồ sơ của bạn</h2>
                  <p className="text-sm text-muted-foreground">Chúng tôi sẽ liên hệ qua email nếu hồ sơ phù hợp.</p>
                  <Button data-test="careers-xem-vi-tri-khac" variant="outline" onClick={() => navigate(`/careers/${slug}`)}>
                    Xem vị trí khác
                  </Button>
                </div>
              ) : (
                <form onSubmit={submit} className="space-y-4">
                  <h2 className="text-lg font-semibold">Ứng tuyển vị trí này</h2>
                  <TextField label="Họ và tên *" value={fullName} onChange={(e) => setFullName(e.target.value)} data-test="public-apply-name" />
                  <TextField label="Email *" type="email" value={email} onChange={(e) => setEmail(e.target.value)} data-test="public-apply-email" />
                  <TextField label="Số điện thoại *" value={phone} onChange={(e) => setPhone(e.target.value)} data-test="public-apply-phone" />
                  <div className="space-y-1.5">
                    <label htmlFor="careers-candidate-sources-map-s" className="text-sm font-medium">Bạn biết tin qua đâu</label>
                    <select id="careers-candidate-sources-map-s" data-test="careers-candidate-sources-map-s"
                      value={source}
                      onChange={(e) => setSource(e.target.value)}
                      className="h-10 w-full rounded-[var(--radius-ui)] border border-border bg-field px-3 text-sm"
                    >
                      {CANDIDATE_SOURCES.map((s) => (
                        <option key={s} value={s}>
                          {SOURCE_LABELS[s] ?? s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="careers-cv-file" className="text-sm font-medium">CV của bạn *</label>
                    <label className="flex cursor-pointer items-center justify-between rounded-[var(--radius-ui)] border border-dashed border-border p-3 text-sm hover:bg-hover">
                      <span className="flex items-center gap-2 text-muted-foreground">
                        <Upload className="size-4" aria-hidden="true" />
                        {cvFile ? cvFile.name : 'PDF, DOC, DOCX, tối đa 5 MB'}
                      </span>
                      <input id="careers-cv-file" data-test="careers-cv-file" type="file" accept=".pdf,.doc,.docx" className="hidden" onChange={(e) => setCvFile(e.target.files?.[0] ?? null)} />
                    </label>
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="careers-cover-letter" className="text-sm font-medium">Thư giới thiệu</label>
                    <textarea id="careers-cover-letter" data-test="careers-cover-letter"
                      rows={3}
                      value={coverLetter}
                      onChange={(e) => setCoverLetter(e.target.value)}
                      className="w-full rounded-[var(--radius-ui)] border border-border bg-field p-3 text-sm"
                    />
                  </div>
                  <label className="flex items-start gap-2 text-xs text-muted-foreground">
                    <input data-test="careers-consent" type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5" />
                    <span>Tôi đồng ý để {company.name} lưu và xử lý thông tin này cho việc tuyển dụng. *</span>
                  </label>
                  {formError && <p className="text-sm text-destructive">{formError}</p>}
                  <Button type="submit" className="w-full" disabled={submitting} data-test="public-apply-submit">
                    {submitting ? 'Đang gửi…' : 'Gửi hồ sơ'}
                  </Button>
                </form>
              )}
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
