// Idempotent setup script. It creates the system roles, the settings document
// and the homepage document if they are missing. It does not add demo content.
import { connectDatabase, disconnectDatabase } from '../Config/Database.js';
import { RoleService } from '../Service/RoleService.js';
import { SettingService } from '../Service/SettingService.js';
import { HomepageService } from '../Service/HomepageService.js';

async function run() {
  await connectDatabase();
  await RoleService.ensureDefaultRoles();
  await SettingService.getOrCreate();
  await HomepageService.getOrCreate();
  console.log('Default roles, settings and homepage are ready.');
}

try {
  await run();
} catch (error) {
  console.error('Seed failed:', error?.message || error);
  process.exitCode = 1;
} finally {
  await disconnectDatabase().catch(() => {});
}
