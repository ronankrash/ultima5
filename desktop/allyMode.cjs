// Policy for the explicitly requested checkout-only Ally experiment. Never imported on a normal launch.
const fs = require('node:fs');
const path = require('node:path');
const brand = require('./brand.cjs');
const DISABLED = 'Disabled in Ally playtest: Steam integration, Cloud saves, updates and external links are isolated.';
const STEAM_ENV = ['SteamAppId', 'SteamGameId', 'SteamOverlayGameId', 'STEAM_COMPAT_APP_ID', 'SteamUser'];

function inside(root, target) {
  const relative = path.relative(root, target);
  return relative !== '' && !relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative);
}

// Resolve existing ancestors too: a junction/symlink may not turn an ignored local path into a live profile.
function realTarget(target) {
  if (fs.existsSync(target)) return fs.realpathSync(target);
  const parent = path.dirname(target);
  if (parent === target) throw new Error('Ally path has no existing ancestor');
  return path.join(realTarget(parent), path.basename(target));
}

function option(argv, name, fallback) {
  const matches = argv.filter((arg) => arg === name || arg.startsWith(`${name}=`));
  if (matches.length > 1) throw new Error(`Duplicate ${name}`);
  if (!matches.length) return fallback;
  const arg = matches[0];
  const value = arg === name ? argv[argv.indexOf(arg) + 1] : arg.slice(name.length + 1);
  if (!value || value.startsWith('--') || !path.isAbsolute(value)) throw new Error(`${name} requires an absolute path`);
  return path.resolve(value);
}

function allyMode({ argv, repoRoot }) {
  if (!argv.includes('--ally-playtest')) return null;
  const repo = fs.realpathSync(repoRoot);
  const local = path.join(repo, '.local');
  if (realTarget(local) !== local) throw new Error('Ally .local cannot be a redirected directory');
  const profile = option(argv, '--ally-profile', path.join(local, 'ally-profile'));
  if (!inside(local, profile) || !inside(repo, realTarget(local)) || !inside(realTarget(local), realTarget(profile)))
    throw new Error('Ally profile must be a separate directory inside this checkout .local (no escaping links)');
  const gameData = path.join(repo, 'gamedata', brand.id);
  const data = option(argv, '--ally-data', gameData);
  const allowedData = data === gameData || inside(local, data);
  if (!allowedData || !inside(repo, realTarget(data))) throw new Error('Ally data must be copied into the game data directory or .local');
  return Object.freeze({
    profile,
    session: path.join(profile, 'session'),
    data,
    local,
  });
}

// Refuse pre-existing links in the owned profile, including files (window.json, LevelDB, caches).
function refuseLinks(target) {
  if (!fs.existsSync(target)) {
    // existsSync follows links, so a dangling link must still be rejected.
    try {
      if (fs.lstatSync(target).isSymbolicLink()) throw new Error('Ally profile cannot contain links');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    return;
  }
  const stat = fs.lstatSync(target);
  if (stat.isSymbolicLink()) throw new Error('Ally profile cannot contain links');
  if (stat.isDirectory()) for (const entry of fs.readdirSync(target)) refuseLinks(path.join(target, entry));
}

function validateOutput(mode, output) {
  if (!path.isAbsolute(output) || !inside(mode.local, path.resolve(output)) || !inside(realTarget(mode.local), realTarget(output)))
    throw new Error('Ally smoke output must remain inside this checkout .local');
  return output;
}

function initializeAlly(mode, app, env) {
  refuseLinks(mode.profile);
  if (env.ULTIMA5_SMOKE) validateOutput(mode, env.ULTIMA5_SMOKE);
  for (const key of STEAM_ENV) delete env[key];
  // Validate every path before creating anything; set paths before portable migration or the instance lock.
  if (!inside(realTarget(mode.profile), realTarget(mode.session))) throw new Error('Ally session path must remain inside its profile');
  fs.mkdirSync(mode.session, { recursive: true });
  app.setPath('userData', mode.profile);
  app.setPath('sessionData', mode.session);
}

const disabledOptions = () => ({
  playLine: false,
  compatTool: false,
  macPlay: false,
  macSync: false,
  cloud: {},
  results: {},
  lineOnAt: 0,
  cloudDefault: false,
  account: null,
});
module.exports = {
  allyMode,
  initializeAlly,
  disabledOptions,
  validateOutput,
  DISABLED,
  STEAM_ENV,
};
