import { useEffect, useMemo, useState } from 'react';
import { DragDropContext, Draggable, Droppable, useKeyboardSensor, useMouseSensor, useTouchSensor } from '@hello-pangea/dnd';
import type { DropResult, SensorAPI } from '@hello-pangea/dnd';
import { GripVertical } from 'lucide-react';
import { toast } from 'sonner';
import { getMyKanban, updateTask } from '../../../core/api/tasks';
import type { KanbanView } from '../../../core/api/types';
import { COLOR_TONE } from '../../../core/components/label-colors';
import { Button } from '../../../core/components/ui/button';
import { emitDataChanged } from '../../../core/lib/refresh';
import { cn } from '../../../core/lib/utils';
import TaskCard from '../components/TaskCard';

function useKanbanKeyboardSensor(api: SensorAPI) {
  const keyboardApi = useMemo(() => ({
    ...api,
    findClosestDraggableId(event: Event) {
      // Space on the detail button or status picker should activate that control.
      return event.target instanceof Element && event.target.closest('[data-test="my-tasks-kanban-handle"]')
        ? api.findClosestDraggableId(event)
        : null;
    },
  }), [api]);
  useKeyboardSensor(keyboardApi);
}

const kanbanSensors = [useMouseSensor, useTouchSensor, useKanbanKeyboardSensor];

export function KanbanBoard({ data, label }: { data: KanbanView; label?: number }) {
  const [columns, setColumns] = useState(data.columns);
  const [moving, setMoving] = useState(false);
  const [loadingColumn, setLoadingColumn] = useState<number>();
  useEffect(() => setColumns(data.columns), [data]);

  async function move({ draggableId, source, destination }: DropResult) {
    if (!destination || source.droppableId === destination.droppableId || data.workspaceId === null || moving) return;
    setMoving(true);
    try {
      const task = await updateTask(data.workspaceId, Number(draggableId), { statusId: Number(destination.droppableId) });
      setColumns(current => current.map(column => {
        if (String(column.status.id) === source.droppableId) {
          return { ...column, count: column.count - 1, items: column.items.filter(item => item.id !== task.id) };
        }
        if (String(column.status.id) !== destination.droppableId) return column;
        const items = [...column.items, task].sort((a, b) =>
          (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') || b.id - a.id);
        return { ...column, items, count: column.count + 1 };
      }));
      toast.success('Đã đổi trạng thái.');
      emitDataChanged();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Không đổi được trạng thái.');
    } finally {
      setMoving(false);
    }
  }

  async function loadMore(id: number, page: number) {
    if (data.workspaceId === null || loadingColumn !== undefined) return;
    setLoadingColumn(id);
    try {
      const next = (await getMyKanban({ team: data.workspaceId, label, column: id, page })).columns[0];
      if (next) setColumns(current => current.map(column => column.status.id !== id ? column : {
        ...next, items: [...column.items, ...next.items.filter(item => !column.items.some(currentItem => item.id === currentItem.id))],
      }));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Không tải thêm được việc.');
    } finally {
      setLoadingColumn(undefined);
    }
  }

  const statuses = columns.map(column => column.status);
  return (
    <DragDropContext onDragEnd={move} enableDefaultSensors={false} sensors={kanbanSensors}>
      <div data-test="my-tasks-kanban" role="region" aria-label="Bảng Kanban"
        className="grid min-w-0 auto-cols-[minmax(15rem,19rem)] grid-flow-col items-start gap-3 overflow-x-auto py-2">
        {columns.map(column => (
          <section key={column.status.id} data-test="my-tasks-kanban-column" data-id={column.status.id}
            className="min-w-0 rounded-card border border-border bg-hover">
            <div className={cn('flex justify-between gap-2 px-3 py-2 text-sm font-semibold', COLOR_TONE[column.status.color])}>
              <h2 className="wrap-anywhere">{column.status.name}</h2><span>{column.count}</span>
            </div>
            <Droppable droppableId={String(column.status.id)}>
              {provided => (
                <div ref={provided.innerRef} {...provided.droppableProps} className="min-h-28 space-y-2 p-2">
                  {column.items.length === 0 && <p data-test="my-tasks-kanban-empty" className="p-2 text-sm text-muted-foreground">Chưa có việc.</p>}
                  {column.items.map((task, index) => (
                    <Draggable draggableId={String(task.id)} key={task.id} index={index} isDragDisabled={moving} disableInteractiveElementBlocking>
                      {drag => (
                        <div ref={drag.innerRef} {...drag.draggableProps} {...drag.dragHandleProps}
                          tabIndex={undefined} role={undefined} aria-describedby={undefined}
                          data-test="my-tasks-kanban-card" data-id={task.id} className="relative cursor-grab active:cursor-grabbing">
                          <TaskCard task={task} showTeam kanban statuses={statuses} />
                          <span {...drag.dragHandleProps} data-test="my-tasks-kanban-handle" aria-label={`Kéo việc ${task.title}`}
                            className="absolute top-2 right-2 cursor-grab rounded-ui p-1 text-muted-foreground">
                            <GripVertical className="size-4" aria-hidden="true" />
                          </span>
                        </div>
                      )}
                    </Draggable>
                  ))}
                  {provided.placeholder}
                  {column.items.length < column.count && (
                    <Button variant="outline" size="sm" busy={loadingColumn === column.status.id}
                      data-test="my-tasks-kanban-more" onClick={() => void loadMore(column.status.id, column.page + 1)}>Tải thêm</Button>
                  )}
                </div>
              )}
            </Droppable>
          </section>
        ))}
      </div>
    </DragDropContext>
  );
}
