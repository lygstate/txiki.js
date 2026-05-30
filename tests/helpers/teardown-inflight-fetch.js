// Helper for test-teardown-inflight-fetch.js (spawned as a child process).
//
// It starts a fetch to a non-routable address (RFC 5737 TEST-NET-1, which
// never completes and generates no real network traffic), so libwebsockets
// has an active client connection with live libuv handles in flight, then
// terminates the program via an uncaught rejection. This drives the runtime
// teardown path while those handles are still active. Before the fix this
// aborted with:
//   vm.c: Assertion `(closed) == (1)' failed.

fetch('http://192.0.2.1/').catch(() => {});

// Keep the event loop from blocking in poll() so that (a) libwebsockets gets
// serviced and actually creates its connection handles, and (b) the unhandled
// rejection below is handled promptly. This is an ordinary JS timer and is
// cleaned up normally; it is not the handle under test.
setInterval(() => {}, 5);

// Give libwebsockets a moment to initiate the connection (and create its
// libuv handles) before terminating, so there is reliably an in-flight handle
// to clean up during teardown.
setTimeout(() => {
    Promise.reject(new Error('teardown-while-fetch-in-flight'));
}, 200);
