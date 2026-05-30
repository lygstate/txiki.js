import path from 'tjs:path';

// Regression test for the runtime teardown path.
//
// When the program terminates abruptly (an uncaught exception / unhandled
// rejection) while a fetch is still in flight, libwebsockets leaves active
// libuv handles behind. The teardown code must force-close those stragglers
// instead of aborting with:
//   vm.c: Assertion `(closed) == (1)' failed.
//
// That assertion only exists in debug builds (it is compiled out under
// NDEBUG), so this guards against regressions in debug builds; on a release
// build it is a harmless smoke test that teardown-with-an-in-flight-fetch
// does not crash.

const helper = path.join(import.meta.dirname, 'helpers', 'teardown-inflight-fetch.js');
const proc = tjs.spawn([ tjs.exePath, 'run', helper ], { stdout: 'ignore', stderr: 'pipe' });

// A failing (aborting) child writes the assertion to stderr and then may
// stall (e.g. in Windows Error Reporting) without closing the pipe, so bound
// the read with a hard kill. A passing child exits well before this fires.
const killer = setTimeout(() => {
    try {
        proc.kill('SIGKILL');
    } catch (_) {
        // already gone
    }
}, 5000);

let stderr = '';

try {
    stderr = await proc.stderr.text();
} catch (_) {
    // judge on whatever was captured
}

clearTimeout(killer);

const aborted = /Assertion .* failed/.test(stderr) || stderr.includes('(closed) == (1)');

// Report the verdict via tjs.exit() rather than throwing: lvgljs programs do
// not exit on their own (persistent GUI loop), and exiting explicitly also
// avoids dragging the still-live child Process object through this process's
// own teardown. 0 = pass, 1 = fail.
if (aborted) {
    console.log('FAIL: runtime aborted during teardown with leftover libuv handles');
    console.log(stderr);
    tjs.exit(1);
}

console.log('PASS: runtime tore down cleanly with an in-flight fetch');
tjs.exit(0);
