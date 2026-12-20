// Apps: run a script on Kernel instead of on your machine.
//
//   npx tsx building-blocks/apps/run.ts <site>
//
// <site> is where the mock payer portal is deployed, for example https://your-site.vercel.app.
// Deploys app/ to your Kernel account, runs it, and deletes it at the end.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, createReadStream, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { client, defaultProject } from '../../lib/kernel.js';
import { ACCOUNT } from '../../site/api/_claims.js';

const site = process.argv[2];
if (!site?.startsWith('https://')) throw new Error('Pass the address of the deployed site, starting with https://');

const APP = 'claims-download';
const VERSION = `demo-${Date.now()}`;
const kernel = client();

const project = await defaultProject(kernel);
// All the app does is open a browser, use it, delete it, and report its result.
const appPolicy = {
  statements: ['browsers:create', 'browsers:use', 'browsers:delete', 'invocations:write']
    .map((action) => ({ action, resource: `projects/${project}/*` })),
};

const deployment = await deploy();
try {
  await untilRunning(deployment);
  await runApp();
} finally {
  await kernel.deployments.delete(deployment);
  console.log('deployment deleted');
}

async function deploy(): Promise<string> {
  const folder = mkdtempSync(join(tmpdir(), 'kernel-app-'));
  try {
    const zip = join(folder, 'app.zip');
    execFileSync('zip', ['-qr', zip, '.', '-x', 'node_modules/*'], { cwd: fileURLToPath(new URL('./app', import.meta.url)) });
    const { id } = await kernel.deployments.create({
      file: createReadStream(zip),
      entrypoint_rel_path: 'app.ts',
      version: VERSION,
      env_vars: { PORTAL_EMAIL: ACCOUNT.email, PORTAL_PASSWORD: ACCOUNT.password },
      runtime_policy: appPolicy,
    });
    return id;
  } finally {
    rmSync(folder, { recursive: true });
  }
}

async function untilRunning(id: string) {
  const started = Date.now();
  for await (const event of await kernel.deployments.follow(id)) {
    if (event.event === 'error') throw new Error(event.error.message);
    if (event.event !== 'deployment_state') continue;
    const { status, status_reason } = event.deployment;
    if (status === 'running') return console.log(`app deployed in ${Math.round((Date.now() - started) / 1000)} s`);
    if (status === 'failed' || status === 'stopped') throw new Error(`deployment ${status}: ${status_reason}`);
  }
  throw new Error('Lost contact with the deployment before it was ready');
}

async function runApp() {
  const { id } = await kernel.invocations.create({
    app_name: APP,
    action_name: 'download-claims',
    version: VERSION,
    async: true, // runs up to 15 minutes; without this the limit is 100 seconds
    payload: JSON.stringify({ site }),
  });
  for await (const event of await kernel.invocations.follow(id)) {
    if (event.event === 'error') throw new Error(event.error.message);
    if (event.event !== 'invocation_state') continue;
    const { status, status_reason, output } = event.invocation;
    if (status === 'failed') throw new Error(`the app failed: ${output || status_reason}`);
    if (status !== 'succeeded') continue;
    const { path, totals, csv } = JSON.parse(output!) as { path: string; totals: string; csv: string };
    console.log(`the app downloaded ${path}\n\n${csv}\nbilled, by status:\n${totals}`);
    return;
  }
  throw new Error('Lost contact with the app before it finished');
}
