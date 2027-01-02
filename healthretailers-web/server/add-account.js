// npm run compte -- <identifiant> <rôle> : creates the account, or gives it a new role and password.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { ROLES } from '../shared/pages.js';
import { hashPassword } from './passwords.js';

const file = new URL('../access.json', import.meta.url);
const [name, role] = process.argv.slice(2);
if (!name || !Object.hasOwn(ROLES, role ?? '')) {
  console.error(`Usage : npm run compte -- <identifiant> <${Object.keys(ROLES).join(' | ')}>`);
  process.exit(1);
}
const accounts = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
// Always generated: a long random password is what makes guessing hopeless without a lockout.
const password = randomBytes(12).toString('base64url');
accounts[name.toLowerCase()] = { role, password: await hashPassword(password) };
writeFileSync(file, `${JSON.stringify(accounts, null, 2)}\n`);
console.log(`${name.toLowerCase()} (${role}) : ${password}\nRedémarrez le serveur. Le mot de passe ne sera plus affiché.`);
