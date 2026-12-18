// Apps: run a script on Kernel instead of on your machine, and start it with a key that can do little else.
//
//   npx tsx building-blocks/apps/run.ts <site>
//
// <site> is where the mock payer portal is deployed, for example https://your-site.vercel.app.
// Deploys app/ to your Kernel account and makes a key that lasts an hour. Deletes both at the end.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, createReadStream, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import Kernel from '@onkernel/sdk';
import { client } from '../../lib/kernel.js';
import { ACCOUNT } from '../../site/api/_claims.js';

const site = process.argv[2];
if (!site?.startsWith('https://')) throw new Error('Pass the address of the deployed site, starting with https://');

const APP = 'claims-download';
const VERSION = `demo-${Date.now()}`;
const kernel = client();

const project = await defaultProject();
const inProject = `projects/${project}/*`;
// All the app does is open a browser, use it, delete it, and report its result.
const appPolicy = { statements: ['browsers:create', 'browsers:use', 'browsers:delete', 'invocations:write'].map(allow) };
// Whoever starts the app needs everything the app can do, plus the right to start it and follow it.
const starterPolicy = { statements: [...appPolicy.statements, ...['invocations:create', 'invocations:read', 'deployments:read'].map(allow)] };

const deployment = await deploy();
let keyId = '';
try {
  await untilRunning(deployment);
  const limited = await kernel.apiKeys.create({
    name: `speedrun-apps-${Date.now()}`,
    project_id: project,
    expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    policy: starterPolicy,
  });
  keyId = limited.id;
  const starter = new Kernel({ apiKey: limited.key }); // never print limited.key
  await runApp(starter);
  await tryMore(starter);
} finally {
  if (keyId) await cleanUp('key', () => kernel.apiKeys.delete(keyId));
  await cleanUp('deployment', () => kernel.deployments.delete(deployment));
}

function allow(action: string) {
  return { action, resource: inProject };
}

async function defaultProject(): Promise<string> {
  const projects = [];
  for await (const p of kernel.projects.list()) projects.push(p);
  const chosen = projects.length === 1 ? projects[0] : projects.find((p) => p.name.toLowerCase() === 'default');
  if (!chosen) throw new Error(`Can't tell which project to use: ${projects.map((p) => p.name).join(', ')}`);
  return chosen.id;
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

async function runApp(starter: Kernel) {
  const { id } = await starter.invocations.create({
    app_name: APP,
    action_name: 'download-claims',
    version: VERSION,
    async: true, // runs up to 15 minutes; without this the limit is 100 seconds
    payload: JSON.stringify({ site }),
  });
  for await (const event of await starter.invocations.follow(id)) {
    if (event.event === 'error') throw new Error(event.error.message);
    if (event.event !== 'invocation_state') continue;
    const { status, status_reason, output } = event.invocation;
    if (status === 'failed') throw new Error(`the app failed: ${status_reason ?? output}`);
    if (status !== 'succeeded') continue;
    const { path, csv } = JSON.parse(output!) as { path: string; csv: string };
    console.log(`the app downloaded ${path}\n\n${csv}`);
    return;
  }
  throw new Error('Lost contact with the app before it finished');
}

// The same key, used for something it wasn't given: reading an API key's details, here its own.
// Don't test this with a list. Lists leave out what the key can't see instead of refusing.
async function tryMore(starter: Kernel) {
  try {
    await starter.apiKeys.retrieve(keyId);
  } catch (e) {
    if ((e as { status?: number }).status !== 403) throw e;
    return console.log('the same key, asked to look up an API key: refused (403)');
  }
  throw new Error('The limited key could look up API keys. It should not be able to.');
}

async function cleanUp(what: string, remove: () => Promise<unknown>) {
  try {
    await remove();
    console.log(`${what} deleted`);
  } catch (e) {
    console.warn(`Could not delete the ${what}. Delete it in the Kernel dashboard. ${(e as Error).message}`);
  }
}
