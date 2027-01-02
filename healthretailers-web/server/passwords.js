import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const NOBODY = `${'0'.repeat(32)}:${'0'.repeat(64)}`;

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${(await derive(password, salt, 32)).toString('hex')}`;
}

/** An unknown account costs the same time as a wrong password, so the answer does not reveal which accounts exist. */
export async function checkPassword(password, stored = NOBODY) {
  const [salt, hash] = stored.split(':');
  return timingSafeEqual(await derive(password, salt, 32), Buffer.from(hash, 'hex')) && stored !== NOBODY;
}
