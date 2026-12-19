export interface PinFiles {
  dockerfile: string;
  nodeVersion: string;
  packageJson: string;
}

export interface PinMismatch {
  arg: 'BUN_VERSION' | 'NODE_VERSION';
  dockerfile: string | undefined;
  source: '.node-version' | 'packageManager';
  expected: string | undefined;
}

function readArg(dockerfile: string, arg: PinMismatch['arg']): string | undefined {
  const match = new RegExp(`^ARG ${arg}=(\\S+)\\s*$`, 'm').exec(dockerfile);
  return match?.[1];
}

function readBunVersion(packageJson: string): string | undefined {
  const parsed: unknown = JSON.parse(packageJson);
  if (typeof parsed !== 'object' || parsed === null || !('packageManager' in parsed)) {
    return undefined;
  }
  const { packageManager } = parsed;
  if (typeof packageManager !== 'string') {
    return undefined;
  }
  // packageManager can end with a hash, for example "bun@1.4.4+sha512.abc".
  return /^bun@([^+]+)/.exec(packageManager)?.[1];
}

export function findPinMismatches(files: PinFiles): Array<PinMismatch> {
  const pins: Array<PinMismatch> = [
    {
      arg: 'NODE_VERSION',
      dockerfile: readArg(files.dockerfile, 'NODE_VERSION'),
      source: '.node-version',
      expected: files.nodeVersion.trim(),
    },
    {
      arg: 'BUN_VERSION',
      dockerfile: readArg(files.dockerfile, 'BUN_VERSION'),
      source: 'packageManager',
      expected: readBunVersion(files.packageJson),
    },
  ];
  return pins.filter((pin) => pin.dockerfile === undefined || pin.dockerfile !== pin.expected);
}
