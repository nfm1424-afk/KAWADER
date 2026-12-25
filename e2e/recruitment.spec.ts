// End-to-end flow in a real browser against the real API: a company registers and posts a job,
// a candidate applies with a CV (no account needed) and sees the AI result, and the company
// sees the candidate ranked with name, email, phone and matched skills.
import path from 'node:path';
import { expect, test } from '@playwright/test';

const password = 'E2e-Test-Pass-7731';
const run = Date.now();
const cv = path.join(__dirname, 'fixtures', 'cv.docx');

test('company posts a job, candidate applies, company ranks the candidate', async ({ browser }) => {
  // --- company registers and posts a job ---
  const company = await (await browser.newContext()).newPage();
  await company.goto('/register');
  await company.getByLabel('Company Name').fill('Acme Technologies');
  await company.getByLabel('Email').fill(`hr-${run}@example.test`);
  await company.locator('#password').fill(password);
  await company.locator('#password2').fill(password);
  await company.getByRole('button', { name: 'Create Company Account' }).click();
  await expect(company.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

  await company.goto('/jobs/new');
  await company.getByLabel('Job Title').fill('Backend Developer');
  await company.getByLabel('Job Requirements').fill('We need a backend developer with Python, Django, PostgreSQL, Docker and AWS.');
  await company.getByRole('button', { name: 'Create Job' }).click();
  await expect(company.getByRole('heading', { name: 'Backend Developer' })).toBeVisible();

  // --- candidate applies without an account and reads the result ---
  const candidate = await (await browser.newContext()).newPage();
  await candidate.goto('/browse');
  await candidate.getByRole('link', { name: /Apply Now/ }).first().click();
  await candidate.locator('#cvInput').setInputFiles(cv);
  await candidate.getByRole('button', { name: /Analyse with AI/ }).click();
  await expect(candidate).toHaveURL(/\/result\//);
  await expect(candidate.getByText('Jane Doe')).toBeVisible();
  await expect(candidate.getByText('Match', { exact: false }).first()).toBeVisible();

  // --- company sees the ranked candidate with contact details ---
  await company.goto('/candidates');
  await expect(company.getByText('Jane Doe')).toBeVisible();
  await expect(company.getByText('jane@example.com')).toBeVisible();
  await company.getByText('Jane Doe').click();
  await expect(company.getByRole('heading', { name: 'Jane Doe', level: 1 })).toBeVisible();
  await expect(company.getByText('+966 55 123 4567')).toBeVisible();
});

test('language and theme switches work on the home page', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Hire Smarter')).toBeVisible();
  await page.locator('.site-ctl').first().click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByText('وظّف بذكاء')).toBeVisible();
  await page.locator('.site-ctl').nth(1).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.locator('.site-ctl').first().click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByText('Hire Smarter')).toBeVisible();
  await expect(page.getByText('وظّف بذكاء')).toHaveCount(0);
});
