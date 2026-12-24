export type NpmState = 'version-found' | 'version-absent' | 'package-absent';

export interface NpmResponse {
  status: number;
  body: string;
}

// npm can publish this version itself before the first version of a new package.
const NPM_PLACEHOLDER = '0.0.0-stage';
const MAX_BODY_LENGTH = 200;

function parseVersions(body: string): Array<string> | undefined {
  let value: unknown;
  try {
    value = JSON.parse(body);
  } catch {
    return undefined;
  }
  if (typeof value !== 'object' || value === null || !('versions' in value)) {
    return undefined;
  }
  const { versions } = value;
  return typeof versions === 'object' && versions !== null ? Object.keys(versions) : undefined;
}

// Reads the response of the registry for the full package. The response for one version has
// the status 404 for an absent package and also for an absent version.
export function readNpmState({ status, body }: NpmResponse, version: string): NpmState {
  if (status === 404) {
    return 'package-absent';
  }
  const versions = status === 200 ? parseVersions(body) : undefined;
  if (versions === undefined) {
    throw new Error(
      `npm gave an unexpected response with the status ${status}: ${body.slice(0, MAX_BODY_LENGTH)}`,
    );
  }
  if (versions.includes(version)) {
    return 'version-found';
  }
  return versions.every((found) => found === NPM_PLACEHOLDER) ? 'package-absent' : 'version-absent';
}
