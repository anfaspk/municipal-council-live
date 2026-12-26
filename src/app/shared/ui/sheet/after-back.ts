const WAIT = 400;

export function afterBack(go: () => void): void {
  let done = false;
  const run = () => {
    if (done) return;
    done = true;
    removeEventListener('popstate', run);
    go();
  };
  addEventListener('popstate', run);
  setTimeout(run, WAIT);
}
