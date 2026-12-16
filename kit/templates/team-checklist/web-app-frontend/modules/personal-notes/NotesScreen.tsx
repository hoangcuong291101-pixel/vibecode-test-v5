import { useEffect, useId, useState } from 'react';
import type { FormEvent } from 'react';
import { Plus, Search } from 'lucide-react';
import { toast } from 'sonner';
import { searchQuerySchema } from 'backend/contract';
import { listNotes } from './notes-api';
import type { Note } from '../../core/api/types';
import EmptyState from '../../core/components/EmptyState';
import ErrorText from '../../core/components/ErrorText';
import PageTitle from '../../core/components/PageTitle';
import RefreshArea from '../../core/components/RefreshArea';
import { COLOR_TONE, LABEL_COLORS } from '../../core/components/label-colors';
import { Button } from '../../core/components/ui/button';
import { Input } from '../../core/components/ui/input';
import { Skeleton } from '../../core/components/ui/skeleton';
import { fieldErrors, focusField } from '../../core/helpers/form-errors';
import { emitDataChanged } from '../../core/lib/refresh';
import { cn } from '../../core/lib/utils';
import { setQuery, useRoute } from '../../core/router';
import { useLoader } from '../../core/hooks/use-loader';
import NoteSheet from './NoteSheet';
import { formatNoteTime } from './note-time';

// #/notes: private notes of the signed-in person. ?view=list switches grid -> list, ?q= searches.
export function NotesScreen() {
  const { query } = useRoute();
  const isList = query.get('view') === 'list';
  const q = query.get('q') ?? '';
  const [draft, setDraft] = useState(q);
  const [queryError, setQueryError] = useState<string>();
  const queryErrorId = useId();
  const [editing, setEditing] = useState<Note | 'new' | null>(null);
  const parsedQuery = searchQuerySchema.safeParse({ q });
  const urlQueryError = !parsedQuery.success && draft === q ? parsedQuery.error.issues[0].message : undefined;
  const searchError = queryError ?? urlQueryError;
  const result = useLoader(
    () => parsedQuery.success ? listNotes(parsedQuery.data.q || undefined) : Promise.resolve(null),
    q,
  );
  const notes = result.data;

  useEffect(() => {
    setDraft(q);
    setQueryError(undefined);
  }, [q]);

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    const checked = fieldErrors(searchQuerySchema, { q: draft });
    if (!checked.success) {
      setQueryError(checked.errors.q);
      focusField(checked.firstField, { q: 'notes-query' });
      return;
    }
    setDraft(checked.data.q);
    setQuery({ q: checked.data.q || null }, { replace: true });
  }

  function handleSaved(message: string) {
    toast.success(message);
    setEditing(null);
    emitDataChanged();
  }

  const segment = (active: boolean) =>
    cn(
      'inline-flex h-9 items-center rounded-ui px-4 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground',
      active && 'bg-surface font-semibold text-foreground shadow-card',
    );

  return (
    <div className="flex flex-col gap-4">
      <PageTitle
        testPrefix="notes"
        title="Ghi chú"
        count={notes?.length}
        actions={
          <Button data-test="notes-create" onClick={() => setEditing('new')}>
            <Plus />
            Thêm ghi chú
          </Button>
        }
      />
      <div className="flex flex-wrap items-center gap-3 max-sm:items-stretch">
        <nav aria-label="Kiểu hiển thị ghi chú" className="inline-flex gap-1 rounded-ui bg-accent p-1">
          <a href={`#/notes${q ? `?q=${encodeURIComponent(q)}` : ''}${q ? '&' : '?'}view=list`} data-test="notes-view-list" aria-current={isList ? 'page' : undefined} className={segment(isList)}>
            Danh sách
          </a>
          <a href={`#/notes${q ? `?q=${encodeURIComponent(q)}` : ''}`} data-test="notes-view-grid" aria-current={!isList ? 'page' : undefined} className={segment(!isList)}>
            Lưới
          </a>
        </nav>
        <form data-test="notes-search-form" onSubmit={handleSearch} className="flex min-w-0 flex-1 gap-2 sm:max-w-md" role="search">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground" aria-hidden="true" />
            <Input
              data-test="notes-query"
              type="search"
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value);
                setQueryError(undefined);
              }}
              placeholder="Tìm ghi chú"
              aria-label="Tìm ghi chú"
              aria-invalid={searchError ? true : undefined}
              aria-describedby={searchError ? queryErrorId : undefined}
              className="pl-9"
            />
            {searchError && <ErrorText id={queryErrorId} testId="notes-query-error" variant="field">{searchError}</ErrorText>}
          </div>
          <Button data-test="notes-search" type="submit" variant="outline">
            Tìm
          </Button>
        </form>
      </div>

      {!parsedQuery.success ? null : result.error ? (
        <div>
          <ErrorText testId="notes-error">{result.error}</ErrorText>
          <Button data-test="notes-retry" variant="outline" className="mt-3" onClick={result.retry}>
            Thử lại
          </Button>
        </div>
      ) : !notes ? (
        result.showSkeleton ? (
          <div data-test="notes-loading" className="grid gap-4 md:grid-cols-3" aria-busy="true" aria-label="Đang tải ghi chú">
            {[0, 1, 2].map((key) => (
              <Skeleton key={key} className="h-36 rounded-card" />
            ))}
          </div>
        ) : null
      ) : notes.length === 0 ? (
        <EmptyState
          testId="notes-empty"
          title={q ? 'Không tìm thấy ghi chú.' : 'Chưa có ghi chú.'}
          hint={q ? undefined : 'Ghi chú chỉ mình bạn thấy.'}
        />
      ) : isList ? (
        <RefreshArea refreshing={result.refreshing}>
        <section data-test="notes-list" aria-label="Ghi chú cá nhân" className="enter-list overflow-hidden rounded-card border border-border bg-surface">
          {notes.map((note) => (
            <button
              key={note.id}
              data-test="notes-row"
              data-id={note.id}
              type="button"
              onClick={() => setEditing(note)}
              className="grid w-full gap-1 border-b border-border px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-accent"
            >
              <span className="font-semibold wrap-anywhere">{note.title}</span>
              <span className="line-clamp-1 text-muted-foreground wrap-anywhere">{note.body}</span>
              <span className="text-sm text-muted-foreground">{formatNoteTime(note.updatedAt)}</span>
            </button>
          ))}
        </section>
        </RefreshArea>
      ) : (
        <RefreshArea refreshing={result.refreshing}>
        <section data-test="notes-list" aria-label="Ghi chú cá nhân" className={cn('enter-list grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3', notes.length >= 3 && 'sm:[&>:first-child]:col-auto lg:[&>:first-child]:col-span-2 lg:[&>:first-child]:row-span-2')}>
          {notes.map((note) => (
            <button
              key={note.id}
              data-test="notes-row"
              data-id={note.id}
              type="button"
              onClick={() => setEditing(note)}
              className={cn('grid min-w-0 content-start gap-2 rounded-card p-4 text-left transition-transform hover:-translate-y-0.5', COLOR_TONE[LABEL_COLORS[note.id % LABEL_COLORS.length]])}
            >
              <span className="text-base font-semibold wrap-anywhere">{note.title}</span>
              <span className="line-clamp-4 whitespace-pre-wrap wrap-anywhere">{note.body}</span>
              <span className="text-sm">{formatNoteTime(note.updatedAt)}</span>
            </button>
          ))}
        </section>
        </RefreshArea>
      )}

      <NoteSheet note={editing} onClose={() => setEditing(null)} onSaved={handleSaved} />
    </div>
  );
}
