import { expect, test } from "@playwright/test";

const email = process.env.RECALLHUB_TEST_OWNER_EMAIL;
const password = process.env.RECALLHUB_TEST_OWNER_PASSWORD;

test.skip(!email || !password, "Synthetic owner credentials are required for the local auth test.");

test("private owner sign-in, protected access, and sign-out", async ({ page }) => {
  await page.goto("/hub");
  await expect(page).toHaveURL(/\/login\?next=%2Fhub$/);

  await page.getByLabel("Email").fill(email!);
  await page.getByLabel("Password").fill("deliberately-wrong-password");
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await expect(page.getByRole("alert")).toContainText("Sign-in could not be completed");

  await page.getByLabel("Email").fill(email!);
  await page.getByLabel("Password").fill(password!);
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await expect(page).toHaveURL(/\/hub$/);
  await expect(page.getByRole("heading", { name: "Private hub access verified." })).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.goto("/hub");
  await expect(page).toHaveURL(/\/login\?next=%2Fhub$/);
});
