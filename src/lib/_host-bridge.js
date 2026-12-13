// Whacka's native-app bridge is gone: the app runs as a normal website, so
// print.js always uses the browser's own printing.
export function shouldUseHostBridge() {
  return false
}

export async function sendHostRequest() {
  throw new Error('No host app')
}
