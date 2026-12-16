// Module hook used by build.test.js: when FVL_DIST is set, imports of
// ../src/index.js are served from that dist file instead, so the whole test
// suite also runs against the bundled builds.
export async function resolve(specifier, context, next) {
  if (process.env.FVL_DIST && specifier === '../src/index.js') {
    return next(new URL(`../../dist/${process.env.FVL_DIST}`, import.meta.url).href, context);
  }
  return next(specifier, context);
}
