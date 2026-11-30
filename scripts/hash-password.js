// Usage: node scripts/hash-password.js "your new password"
// Paste the printed hash into src/adminConfig.js
import { passwordHash } from '../src/hash.js';

const pw = process.argv[2];
if (!pw) {
  console.error('Usage: node scripts/hash-password.js "your new password"');
  process.exit(1);
}
console.log(passwordHash(pw));
