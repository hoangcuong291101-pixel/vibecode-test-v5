import {
  CreateContactSchema,
  CreateLabelSchema,
  CreateNoteSchema,
  UpdateContactSchema,
  UpdateLabelSchema,
  UpdateNoteSchema,
  type ContactType,
  type NoteType,
} from 'backend/contract';
import { request, requestJson, toQuery } from '../../core/api/client';
import type { LabelColor, Ok } from '../../core/api/types';

export type LabelDto = {
  id: number;
  name: string;
  color: LabelColor;
};

export type ContactDto = {
  id: number;
  type: ContactType;
  name: string;
  company: string;
  phone: string;
  email: string;
  ownerId: number;
  ownerName: string;
  ownerAvatarUrl: string | null;
  ownerLeft: boolean;
  labels: LabelDto[];
  createdAt: string;
  updatedAt: string;
};

export type ContactNoteDto = {
  id: number;
  contactId: number;
  type: NoteType;
  content: string;
  notedAt: string;
  authorId: number;
  authorName: string;
  authorAvatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ContactListResponse = {
  items: ContactDto[];
  total: number;
  page: number;
  limit: number;
};

export const listContacts = (
  workspaceId: number,
  filters: { q?: string; type?: ContactType; labelId?: number; ownerId?: number; page?: number; limit?: number } = {},
) => request<ContactListResponse>('GET', `/workspace/contacts${toQuery(filters)}`, undefined, { workspaceId });

export const getContact = (workspaceId: number, contactId: number) =>
  request<ContactDto>('GET', `/workspace/contacts/${contactId}`, undefined, { workspaceId });

export const createContact = (
  workspaceId: number,
  input: { type?: ContactType; name: string; company?: string; phone?: string; email?: string; ownerId?: number; labelIds?: number[] },
) => requestJson<ContactDto>('POST', '/workspace/contacts', CreateContactSchema, input, { workspaceId });

export const updateContact = (
  workspaceId: number,
  contactId: number,
  input: { type?: ContactType; name?: string; company?: string; phone?: string; email?: string; ownerId?: number; labelIds?: number[] },
) => requestJson<ContactDto>('PATCH', `/workspace/contacts/${contactId}`, UpdateContactSchema, input, { workspaceId });

export const deleteContact = (workspaceId: number, contactId: number) =>
  request<Ok>('DELETE', `/workspace/contacts/${contactId}`, undefined, { workspaceId });

export const listLabels = (workspaceId: number) =>
  request<{ items: LabelDto[] }>('GET', '/workspace/labels', undefined, { workspaceId }).then((r) => r.items);

export const createLabel = (workspaceId: number, input: { name: string; color?: LabelColor }) =>
  requestJson<LabelDto>('POST', '/workspace/labels', CreateLabelSchema, input, { workspaceId });

export const updateLabel = (workspaceId: number, labelId: number, input: { name?: string; color?: LabelColor }) =>
  requestJson<LabelDto>('PATCH', `/workspace/labels/${labelId}`, UpdateLabelSchema, input, { workspaceId });

export const deleteLabel = (workspaceId: number, labelId: number) =>
  request<Ok>('DELETE', `/workspace/labels/${labelId}`, undefined, { workspaceId });

export const listContactNotes = (workspaceId: number, contactId: number) =>
  request<{ items: ContactNoteDto[] }>('GET', `/workspace/contacts/${contactId}/notes`, undefined, { workspaceId }).then((r) => r.items);

export const createContactNote = (
  workspaceId: number,
  contactId: number,
  input: { type?: NoteType; content: string; notedAt?: string },
) => requestJson<ContactNoteDto>('POST', `/workspace/contacts/${contactId}/notes`, CreateNoteSchema, input, { workspaceId });

export const updateContactNote = (
  workspaceId: number,
  contactId: number,
  noteId: number,
  input: { type?: NoteType; content?: string; notedAt?: string },
) => requestJson<ContactNoteDto>('PATCH', `/workspace/contacts/${contactId}/notes/${noteId}`, UpdateNoteSchema, input, { workspaceId });

export const deleteContactNote = (workspaceId: number, contactId: number, noteId: number) =>
  request<Ok>('DELETE', `/workspace/contacts/${contactId}/notes/${noteId}`, undefined, { workspaceId });
