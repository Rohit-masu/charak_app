import { z } from 'zod'

export const PAGE_SIZE = 30

export const pageSchema = z.coerce.number().int().min(1).max(100_000).catch(1)
export const searchSchema = z.string().trim().max(100).catch('')

/** Prisma passes % and _ on as wildcards; people mean them literally. */
export const escapeLike = (text: string) => text.replace(/[\\%_]/g, '\\$&')

export const pageOf = (page: number) => ({ skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE })
