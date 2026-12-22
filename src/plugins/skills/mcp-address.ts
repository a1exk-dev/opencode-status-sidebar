import { createHash } from 'node:crypto';

// `<server>:<uri>`, for example `docs:skill://acme/billing/refunds/SKILL.md`. The scheme of the URI can be a different one.
const ADDRESS = /^([^:]+):([A-Za-z][A-Za-z0-9+.-]*:.+\/SKILL\.md)$/s;

// The IDs that opencode can give to the MCP skill with an address, the most exact one first. The list is empty for a text
// that is no address. opencode takes the shortest ID that is different for each skill of the server:
// - `docs:refunds`: the name of the skill, which is the name of its folder.
// - `docs:billing.refunds`: more folder names, when 2 skills have the same name. A skill that the server does not list always
//   has all folder names.
// - `docs:acme.billing.refunds.262b9528`: all folder names and a hash of the URI, when 2 skills have the same folder names.
export function idsOfAddress(text: string): ReadonlyArray<string> {
  const [, server, uri] = ADDRESS.exec(text) ?? [];
  if (server === undefined || uri === undefined) {
    return [];
  }
  const names = uri
    .replace(/^[a-z][a-z0-9+.-]*:\/\//i, '')
    .replace(/\/SKILL\.md$/, '')
    .split('/');
  const hash = createHash('sha256').update(uri).digest('hex').slice(0, 8);
  const label = server.replaceAll(/[/\\]/g, encodeURIComponent);
  return [
    `${names.join('.')}.${hash}`,
    ...names.map((_, index) => names.slice(index).join('.')),
  ].map((name) => `${label}:${name}`);
}
