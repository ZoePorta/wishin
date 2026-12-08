/* eslint-disable @typescript-eslint/no-require-imports */
// Sentry's wrapper around Expo's default config adds Debug IDs to bundles and source maps (ADR 033).
const { getSentryExpoConfig } = require("@sentry/react-native/metro");
const path = require("path");

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, "../..");

const config = getSentryExpoConfig(projectRoot);

// 1. Watch all files within the monorepo
config.watchFolders = [workspaceRoot];

// 2. Let Metro know where to look for modules
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(workspaceRoot, "node_modules"),
];

// 3. Force Metro to resolve modules from the node_modules folders
config.resolver.disableHierarchicalLookup = true;

module.exports = config;
