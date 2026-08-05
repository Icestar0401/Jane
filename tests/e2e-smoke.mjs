/**
 * End-to-end smoke test for the complete application, all three units.
 *
 * Drives the real domain services against the real database, then fetches every page
 * with a real session and asserts what rendered.
 *
 * ASSERTION METHOD: a Next.js response contains both server-rendered markup and an
 * embedded RSC flight payload, so raw substring counts see elements roughly twice.
 * React also inserts <!-- --> between adjacent text nodes. Assertions therefore count
 * UNIQUE data-testid values and match against comment-stripped text.
 *
 * NFR-6.4: no Bedrock call is made here. Reflection generation is exercised by the
 * unit and integration suites with an injected fake provider.
 */
import 'dotenv/config';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { PrismaClient } from '../src/generated/prisma/client.ts';
import { AccountComponent } from '../src/features/account/account-component.ts';
import { PrismaAccountRepository } from '../src/features/account/account-repository.ts';
import { PrismaTaskRepository } from '../src/features/tasks/task-repository.ts';
import { PrismaGoalRepository } from '../src/features/goals/goal-repository.ts';
import { PrismaJournalRepository } from '../src/features/journal/journal-repository.ts';
import { PrismaAttachmentRepository } from '../src/features/attachments/attachment-repository.ts';
import { TaskComponent } from '../src/features/tasks/task-component.ts';
import { GoalComponent } from '../src/features/goals/goal-component.ts';
import { JournalComponent } from '../src/features/journal/journal-component.ts';
import { AttachmentComponent } from '../src/features/attachments/attachment-component.ts';
import { LocalAttachmentStore } from '../src/shared/ports/local-attachment-store.ts';

const BASE = process.env.SMOKE_BASE ?? 'http://localhost:3112';
let pass = 0;
let fail = 0;
const failures = [];

function check(label, ok, detail = '') {
  if (ok) {
    console.log(`  PASS  ${label}`);
    pass += 1;
  } else {
    console.log(`  FAIL  ${label}${detail ? ` — ${detail}` : ''}`);
    failures.push(label);
    fail += 1;
  }
}

const uniqueTestIds = (html, prefix) =>
  new Set(
    [...html.matchAll(new RegExp(`data-testid="(${prefix}[^"]*)"`, 'g'))].map((m) => m[1]),
  );
const plain = (html) => html.replace(/<!--[^>]*-->/g, '').replace(/\s+/g, ' ');

const client = new PrismaClient({
  adapter: new PrismaBetterSqlite3({ url: process.env.DATABASE_URL }),
});

const accountRepo = new PrismaAccountRepository(client);
const taskRepo = new PrismaTaskRepository(client);
const goalRepo = new PrismaGoalRepository(client);
const journalRepo = new PrismaJournalRepository(client);
const attachmentRepo = new PrismaAttachmentRepository(client);
const store = new LocalAttachmentStore(process.env.ATTACHMENT_DIR ?? './attachments');

const tasks = new TaskComponent(taskRepo);
const goals = new GoalComponent(goalRepo, taskRepo);
const journal = new JournalComponent(journalRepo);
const attachments = new AttachmentComponent(attachmentRepo, store);
const account = new AccountComponent(accountRepo);

const now = new Date();
const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = iso(now);
const stale = iso(new Date(now.getTime() - 40 * 86400000));
const recent = iso(new Date(now.getTime() - 2 * 86400000));

// ---------------------------------------------------------------- unauthenticated
console.log('AR-1 — no content without a session');
for (const path of ['/today', '/week', '/month', '/year', '/search', '/data', '/']) {
  const res = await fetch(`${BASE}${path}`, { redirect: 'manual' });
  check(`GET ${path} redirects`, res.status === 307, `status ${res.status}`);
}
const attachmentUnauth = await fetch(`${BASE}/attachments/anything`, { redirect: 'manual' });
check(
  'GET /attachments/:id is guarded',
  attachmentUnauth.status === 401 || attachmentUnauth.status === 307,
  `status ${attachmentUnauth.status}`,
);

const loginPage = await fetch(`${BASE}/login`);
check('GET /login returns 200', loginPage.status === 200);

// ---------------------------------------------------------------------- seed data
console.log('\nSeeding through the real domain services');
await client.reflection.deleteMany({});
await client.entryTag.deleteMany({});
await client.attachment.deleteMany({});
await client.entry.deleteMany({});
await client.tag.deleteMany({});
await client.task.deleteMany({});
await client.goal.updateMany({ data: { parentGoalId: null } });
await client.goal.deleteMany({});

check('task created', (await tasks.create({ title: 'Finish the planner', plannedDate: today })).ok);
check('stale carry-over created', (await tasks.create({ title: 'Ancient todo', plannedDate: stale })).ok);
check('recent carry-over created', (await tasks.create({ title: 'Recent miss', plannedDate: recent })).ok);

const weekGoal = await goals.create({ title: 'Ship all three units', scope: 'week', periodStart: today });
const emptyGoal = await goals.create({ title: 'Unlinked goal', scope: 'week', periodStart: today });
check('goals created', weekGoal.ok && emptyGoal.ok);

const entry = await journal.create({
  entryDate: today,
  bodyMarkdown: '# Today\n\nFelt **stretched** but it went okay.\n\n<script>alert(1)</script>',
  moodRating: 4,
  tags: ['Work', 'work', 'reflection'],
});
check('journal entry created with mood and tags', entry.ok);
check('tags lower-cased and deduplicated', entry.ok && entry.value.tags.join(',') === 'reflection,work');

const attached = entry.ok
  ? await attachments.attach(entry.value.id, today, {
      filename: 'evidence.txt',
      contentType: 'text/plain',
      content: Buffer.from('attachment bytes'),
    })
  : { ok: false };
check('attachment stored', attached.ok);
check(
  'AT-4 filename never used as a storage path',
  attached.ok && /^\d{4}\/\d{2}\/[0-9a-f]{32}$/.test(attached.value.storageRef),
);

const acct = await accountRepo.findByUsername('jane');
check('account exists', acct !== null);
const session = await account.createSession(acct.id);
const cookie = `planner_session=${session.token}`;

const get = async (path) => {
  const res = await fetch(`${BASE}${path}`, { headers: { cookie }, redirect: 'manual' });
  const body = await res.text();
  return { status: res.status, body, text: plain(body) };
};

// ------------------------------------------------------------------ Unit 1 in situ
console.log('\nUnit 1 — planner');
const todayPage = await get('/today');
check('GET /today authenticated', todayPage.status === 200, `status ${todayPage.status}`);
check('task rendered', todayPage.text.includes('Finish the planner'));
check('TR-6 recent carry-over listed', todayPage.text.includes('Recent miss'));
check('TR-6 older carry-over collapsed with a count', todayPage.text.includes('1 older task'));
check('GR-8 no-linked-tasks is not 0%', todayPage.text.includes('No linked tasks'));
check('week goal shown', todayPage.text.includes('Ship all three units'));

const weekPage = await get('/week');
check('S6 seven day columns', uniqueTestIds(weekPage.body, 'week-day-column-').size === 7);

const monthPage = await get('/month');
const monthCells = new Set(
  [...monthPage.body.matchAll(/data-testid="month-day-cell-(\d{4}-\d{2}-\d{2})"/g)].map((m) => m[1]),
);
check('PR-4 complete month weeks', monthCells.size % 7 === 0, `${monthCells.size} cells`);

const yearPage = await get('/year');
check('S7 twelve month cards', uniqueTestIds(yearPage.body, 'year-month-card-').size === 12);

// ------------------------------------------------------------------ Unit 2 in situ
console.log('\nUnit 2 — journal');
check('S9 entry rendered on Today', todayPage.text.includes('but it went okay'));
check('MR-2 script tag was escaped, not emitted', !todayPage.body.includes('<script>alert(1)</script>'));
check('MR-2 escaped form is present instead', todayPage.body.includes('&lt;script&gt;'));
check('S10 mood label rendered, not a bare number', todayPage.text.includes('Good'));
check('S9 tags rendered', todayPage.text.includes('#work'));
check('S11 attachment listed', todayPage.text.includes('evidence.txt'));
check('mood selector offers an explicit no-mood option (MO-2)', todayPage.body.includes('mood-selector-clear'));

check('S7 month view now shows a mood label (Q2:B payoff)', (await get('/month')).text.includes('Good'));

const attachmentRes = await fetch(`${BASE}/attachments/${attached.value.id}`, { headers: { cookie } });
check('attachment downloads', attachmentRes.status === 200);
check(
  'AT-6 served as a download, never inline',
  (attachmentRes.headers.get('content-disposition') ?? '').startsWith('attachment;'),
);
check(
  'AT-6 content type is forced to octet-stream',
  attachmentRes.headers.get('content-type') === 'application/octet-stream',
);
check('attachment bytes round-trip', (await attachmentRes.text()) === 'attachment bytes');

console.log('\nUnit 2 — search (completes S8)');
const searchPrompt = await get('/search');
check('SR-5 blank search prompts rather than dumping everything', searchPrompt.body.includes('search-prompt'));
const searchHit = await get('/search?q=stretched');
check('SR-1 substring match found', searchHit.body.includes('search-results'));
check('search result shows an excerpt', searchHit.text.includes('stretched'));
const searchTag = await get('/search?tag=work');
check('SR-3 tag filter works', searchTag.body.includes('search-results'));
const searchMiss = await get('/search?q=zzzznotpresent');
check('SR-6 no matches gives an explicit empty state', searchMiss.body.includes('search-empty-state'));

// ------------------------------------------------------------------ Unit 3 in situ
console.log('\nUnit 3 — reflection and data ownership');
check('reflection panel present on Today', todayPage.body.includes('day-reflection-panel'));
check('reflect button present', todayPage.body.includes('reflection-generate-day-button'));
check('no reflection stored yet is stated plainly', todayPage.text.includes('No reflection for'));
for (const [path, testId] of [
  ['/week', 'week-reflection-panel'],
  ['/month', 'month-reflection-panel'],
  ['/year', 'year-reflection-panel'],
]) {
  check(`reflection panel on ${path}`, (await get(path)).body.includes(testId));
}

const dataPage = await get('/data');
check('S16 data page renders', dataPage.status === 200);
check('S16 export control present', dataPage.body.includes('export-all-button'));
check('S16 erase requires typing an exact phrase', dataPage.body.includes('erase-confirm-input'));
check(
  'S16 erase button present and gated',
  dataPage.body.includes('erase-all-button') && dataPage.text.includes('permanently deletes'),
);

await client.$disconnect();

console.log(`\npassed=${pass} failed=${fail}`);
if (fail > 0) console.log('failures:', failures.join(' | '));
process.exit(fail === 0 ? 0 : 1);
