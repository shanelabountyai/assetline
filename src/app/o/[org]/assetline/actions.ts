'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { orgAction, ref } from '@/core/authz/action';
import type { OrgCtx } from '@/core/authz/guards';
import * as store from '@/app/assetline/writes';

// assetline server actions (PHASE-3-PLAN step 3.3). Each is built by the template's orgAction (membership guard, MFA for
// owners and admins, harness-visible spec). The template permission is null: a template role grants nothing in
// assetline (D-021, D-047); the product role and the Phase 1 engine decide in the store, after every row id has been
// found in the caller's org. Fields are plain strings, enums and ref()s so the INV-01..04 harness can drive them.

const ASSET_TYPES = ['social_post', 'email', 'display_banner_set', 'landing_page', 'video_short'] as const;
const text = (max: number) => z.string().max(max);
const board = (ctx: OrgCtx) => `/o/${ctx.slug}/assetline`;

/** The intake form (D-051): creates the item in brief and opens it. */
export const submitIntake = orgAction(
  null,
  z.object({
    title: text(200), assetType: z.enum(ASSET_TYPES), channel: text(80), audience: text(1000).default(''), keyMessage: text(1000).default(''),
    neededBy: text(10), mandatories: text(2000).default(''), references: text(2000).default(''),
  }),
  async (ctx, i) => {
    const r = await store.submitIntake(ctx, i);
    if ('error' in r) return r;
    revalidatePath(board(ctx), 'layout');
    redirect(`${board(ctx)}/items/${r.code}`);
  },
);

/** Edits an item's brief while it is in brief (D-052). */
export const updateBrief = orgAction(
  null,
  z.object({ itemId: ref('item'), audience: text(1000).default(''), keyMessage: text(1000).default(''), mandatories: text(2000).default(''), references: text(2000).default('') }),
  async (ctx, { itemId, ...f }) => {
    const r = await store.updateBrief(ctx, itemId, f);
    if (!('error' in r)) revalidatePath(board(ctx), 'layout');
    return r;
  },
);

/** One PRD §6.6 move (D-053). `reviewerId` for production → review; `priority` on accept into production. */
export const moveItem = orgAction(
  null,
  z.object({
    itemId: ref('item'),
    to: z.enum(['production', 'review', 'publish', 'published', 'cancelled']),
    reviewerId: ref('person').optional(),
    priority: z.enum(['standard', 'rush']).optional(),
  }),
  async (ctx, i) => {
    const r = await store.moveItem(ctx, i);
    if (!('error' in r)) revalidatePath(board(ctx), 'layout');
    return r;
  },
);
