// Never retry a failed chunk import: the browser remembers the failure, so the
// retry never reaches the network. Reloading the page once is the only fix.

const FLAG = 'faded:chunk-reload';

// Unreadable storage counts as spent: a reload nothing remembers repeats forever.
const spent = () => {
  try {
    return sessionStorage.getItem(FLAG) === '1';
  } catch {
    return true;
  }
};

const spend = () => {
  try {
    sessionStorage.setItem(FLAG, '1');
  } catch {
    // No storage: spent() already returns true.
  }
};

// Returns true when the page is reloading, so the caller waits instead of failing.
function reloadOnce() {
  if (spent()) return false;
  spend();
  window.location.reload();
  return true;
}

// Runs `load`. On failure it reloads once and never settles; once the reload is
// spent it rethrows the error.
export async function loadChunk(load) {
  try {
    return await load();
  } catch (error) {
    // Never settles during the reload: a rejection would flash the error screen.
    if (reloadOnce()) return new Promise(() => {});
    throw error;
  }
}
