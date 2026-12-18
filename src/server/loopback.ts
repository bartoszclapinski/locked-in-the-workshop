/** True when the request comes from the laptop itself (the TV browser). */
export function isLoopback(address: string | undefined): boolean {
  if (address === undefined) return false;
  const ipv4 = address.startsWith('::ffff:') ? address.slice('::ffff:'.length) : address;
  return ipv4 === '::1' || ipv4.startsWith('127.');
}

/** `/` sends the laptop to the TV page and every other device to the phone page. */
export function rootRedirectTarget(address: string | undefined): '/tv/' | '/phone/' {
  return isLoopback(address) ? '/tv/' : '/phone/';
}
