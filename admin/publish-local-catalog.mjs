import { mkdir, readFile, writeFile, rename, unlink, copyFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MAX_EXPORT_BYTES,
  buildPublishedCatalogue,
} from './lib/catalog-publish.mjs';

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const websiteRoot = path.resolve(scriptDirectory, '..');
const publicationLockPath = path.join(websiteRoot, 'lib', '.published-catalog.lock');
let publicationLockAcquired = false;

function fail(message) {
  throw new Error(message);
}

async function main() {
  const inputPath = process.argv[2];
  if (!inputPath) {
    fail('Usage: node ./admin/publish-local-catalog.mjs <dioc-products-export.json>');
  }

  const exportPath = path.resolve(process.cwd(), inputPath);
  const file = await readFile(exportPath);
  if (file.byteLength > MAX_EXPORT_BYTES) fail('The catalogue export exceeds 64 MB.');

  let catalogExport;
  try {
    catalogExport = JSON.parse(file.toString('utf8'));
  } catch {
    fail('The catalogue export is not valid JSON.');
  }
  if (catalogExport?.format_version !== 1 || !Array.isArray(catalogExport.products)) {
    fail('Unsupported catalogue export format or product count.');
  }

  const generatedAt = typeof catalogExport.generated_at === 'string' && Number.isFinite(Date.parse(catalogExport.generated_at))
    ? catalogExport.generated_at
    : new Date().toISOString();
  await mkdir(path.join(websiteRoot, 'lib'), { recursive: true });
  try {
    await writeFile(publicationLockPath, `${process.pid}\n`, { flag: 'wx' });
    publicationLockAcquired = true;
  } catch (error) {
    if (error.code === 'EEXIST') fail('Another catalogue publication is in progress.');
    throw error;
  }
  try {
    const currentManifest = JSON.parse(await readFile(path.join(websiteRoot, 'lib', 'published-catalog.manifest.json'), 'utf8').catch(() => 'null'));
    if (currentManifest?.generatedAt && Date.parse(currentManifest.generatedAt) >= Date.parse(generatedAt)) {
      fail('This catalogue export is older than or equal to the current publication. Refresh the export and retry.');
    }
  } catch (error) {
    if (error instanceof SyntaxError) fail('The existing catalogue manifest is invalid; publication stopped to protect the current catalogue.');
    throw error;
  }

  const { published, images, jsonOutput, manifestOutput, tsOutput } = await buildPublishedCatalogue(catalogExport, { generatedAt });

  const imageDirectory = path.join(websiteRoot, 'public', 'catalog-images');
  const libDirectory = path.join(websiteRoot, 'lib');
  await mkdir(imageDirectory, { recursive: true });
  await mkdir(libDirectory, { recursive: true });
  const token = `${process.pid}-${Date.now()}`;
  const staged = [];
  const newlyInstalledImages = [];
  const replacements = [
    [path.join(libDirectory, 'published-catalog.json'), jsonOutput],
    [path.join(libDirectory, 'published-catalog.ts'), tsOutput],
    [path.join(libDirectory, 'published-catalog.manifest.json'), manifestOutput],
  ];
  const backups = [];
  const replacementsDone = [];
  const targetsWithoutBackup = [];
  try {
    for (const [name, image] of images) {
      const target = path.join(imageDirectory, name);
      const temp = `${target}.${token}.tmp`;
      await writeFile(temp, image.bytes, { flag: 'wx' });
      staged.push([temp, target]);
    }
    for (const [temp, target] of staged) {
      try { await readFile(target); }
      catch (error) { if (error.code === 'ENOENT') newlyInstalledImages.push(target); else throw error; }
      await rename(temp, target);
    }
    for (const [target, contents] of replacements) {
      const temp = `${target}.${token}.tmp`;
      const backup = `${target}.${token}.bak`;
      await writeFile(temp, contents, { flag: 'wx' });
      try { await copyFile(target, backup); backups.push([backup, target]); }
      catch (error) {
        if (error.code !== 'ENOENT') throw error;
        targetsWithoutBackup.push(target);
      }
      replacementsDone.push([temp, target]);
    }
    for (const [temp, target] of replacementsDone) await rename(temp, target);
    for (const [backup] of backups) await unlink(backup).catch(() => {});
  } catch (error) {
    for (const [backup, target] of backups.reverse()) await rename(backup, target).catch(() => {});
    for (const target of targetsWithoutBackup) await unlink(target).catch(() => {});
    for (const [temp] of replacementsDone) await unlink(temp).catch(() => {});
    for (const [temp] of staged) await unlink(temp).catch(() => {});
    for (const target of newlyInstalledImages) await unlink(target).catch(() => {});
    throw error;
  }
  console.log(`Prepared ${published.length} published product(s) for the public site.`);
  console.log('Review lib/published-catalog.ts and public/catalog-images, then deploy the website.');
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}).finally(async () => {
  if (publicationLockAcquired) await unlink(publicationLockPath).catch(() => {});
});
