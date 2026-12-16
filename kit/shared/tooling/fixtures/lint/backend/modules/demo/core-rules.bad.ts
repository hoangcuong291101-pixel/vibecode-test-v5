// Bad: explicit any, @ts-ignore, @ts-nocheck, bare @ts-expect-error, console.log, Vietnamese identifier, denied imports.
import axios from 'axios';
import dayjs from 'dayjs';
import { PrismaClient } from '@prisma/client';

// @ts-ignore
const badAny: any = 1;
// @ts-nocheck
// @ts-expect-error
const tênBiến = 'vi';

export function badFn() {
  console.log(badAny, tênBiến, axios, dayjs, PrismaClient);
}
