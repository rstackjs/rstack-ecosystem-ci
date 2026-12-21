import assert from 'node:assert';
import { mkdtemp } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { RunOptions } from '../../types';
import { getMonorepoPackages, runInRepo } from '../../utils';

export async function test(options: RunOptions) {
  const tmp = await mkdtemp(join(tmpdir(), 'lynx-stack-'));

  const overrides: Record<string, string> = {};
  if (options.stack === 'rsbuild' && !options.release) {
    // Lynx pins Rspack workspace-wide. Keep its pin for Lynx packages, but
    // let the linked Rsbuild core use the version it was built with.
    const core = (await getMonorepoPackages('rsbuild')).find(
      ({ name }) => name === '@rsbuild/core',
    );
    assert(core, `@rsbuild/core not found in ${options.stackPath}`);
    const require = createRequire(join(core.directory, 'package.json'));
    overrides['@rsbuild/core>@rspack/core'] =
      require('@rspack/core/package.json').version;
  }

  await runInRepo({
    ...options,
    workspace: tmp,
    overrides,
    repo: 'lynx-family/lynx-stack',
    branch: process.env.LYNX_STACK_REF ?? 'main',
    beforeBuild: 'rustup target add wasm32-unknown-unknown',
    // TODO(colinaaa): enable Lynx for Web tests
    build: 'pnpm turbo build',
    test: 'pnpm run test --silent',
  });
}
