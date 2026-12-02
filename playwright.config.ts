import {defineConfig} from '@playwright/test';
export default defineConfig({
  testDir:'tests/e2e',
  outputDir:'evidence/test-reports/playwright-artifacts',
  reporter:[['list'],['json',{outputFile:'evidence/test-reports/playwright.json'}]],
  use:{baseURL:'http://127.0.0.1:4300',trace:'off',video:'on'},
  workers:1
});
