import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";
import fs from "node:fs/promises";
import os from "node:os";
import assert from "node:assert/strict";
const require = createRequire(
  new URL("../frontend/package.json", import.meta.url),
);
const { chromium } = require("playwright");
const root = fileURLToPath(new URL("../", import.meta.url));
const examples = path.join(root, "backend/src/main/resources/static/examples");
const base = process.env.SRG_URL || "http://127.0.0.1:8080";
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH }
    : {}),
});
const dir = await fs.mkdtemp(path.join(os.tmpdir(), "srg-check-"));
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(base);
  const examplesFolder = path.join(root, "try-it");
  const make = page.getByRole("button", { name: "Make the report" });
  const frame = page.frameLocator("iframe");
  const choose = async (file, first = false) => {
    await page
      .getByLabel(first ? "Upload model JSON" : "Change model JSON")
      .setInputFiles(path.join(examplesFolder, file));
    await page.getByRole("heading", { name: "Set up your report" }).waitFor();
    await page.waitForFunction(
      () => !document.querySelector("fieldset")?.disabled,
    );
  };
  const render = async () => {
    await make.click();
    await frame.locator("h1").waitFor({ timeout: 65000 });
  };
  await choose("community-solar.json", true);
  await page.getByRole("button", { name: "Make my report now" }).waitFor();
  assert.equal(await make.count(), 0);
  await page.getByRole("button", { name: "Pick the sections" }).click();
  await page.getByLabel("Report title").fill("Solar pilot review");
  await page.getByLabel("Add a section").selectOption("actors");
  await page.getByLabel("Move Participants up").click();
  const saved = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save this design" }).click();
  const file = path.join(dir, "solar.srg");
  await (await saved).saveAs(file);
  const settings = page
    .locator("summary")
    .filter({ hasText: "Who is included, and number style" });
  await settings.click();
  await page.getByRole("checkbox", { name: "Subscriber group" }).uncheck();
  await page.locator("summary").filter({ hasText: "Report appearance" }).click();
  await page.getByLabel("Report font", { exact: true }).selectOption("serif");
  await page.getByLabel("Report accent colour", { exact: true }).fill("#62388f");
  const checkAppearance = async () => {
    const style = await frame.locator("h2").first().evaluate((heading) => ({
      font: getComputedStyle(heading.ownerDocument.body).fontFamily,
      accent: getComputedStyle(heading).borderTopColor,
    }));
    assert.match(style.font, /ReportSerif/i);
    assert.equal(style.accent, "rgb(98, 56, 143)");
  };
  const pdfResponse = page.waitForResponse(
    (r) => r.url().endsWith("/pdf") && r.status() === 200,
  );
  await render();
  const originalPdf = await (await pdfResponse).body();
  await checkAppearance();
  const reportFigures = frame.locator("button.trace-open");
  const originalFigures = await reportFigures.allTextContents();
  assert.ok(originalFigures.includes("-10,500"));
  await page.clock.install();
  await page.clock.fastForward(20 * 60 * 1000);
  await page.context().setOffline(true);
  assert.equal(await frame.locator("h1").innerText(), "Solar pilot review");
  assert.deepEqual((await frame.locator("h2").allTextContents()).slice(0, 2), [
    "Participants",
    "Figures from your file",
  ]);
  assert.equal(
    await frame.getByText("Subscriber group", { exact: true }).count(),
    0,
  );
  const number = frame.locator("button.trace-open").first();
  await number.click();
  const panel = frame.locator(".trace-panel:popover-open");
  assert.ok((await panel.innerText()).includes("roof-coop"));
  assert.ok((await panel.innerText()).includes("-10500"));
  await panel.getByRole("button", { name: "Back to figure" }).click();
  const pdfEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save the PDF" }).click();
  await (await pdfEvent).saveAs(path.join(dir, "download.pdf"));
  const pdf = await fs.readFile(path.join(dir, "download.pdf"));
  assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
  assert.deepEqual(pdf, originalPdf);
  await page.context().setOffline(false);
  await page.getByRole("button", { name: "What if?", exact: true }).click();
  const inputPicker = page.getByRole("combobox", {name: "Model input", exact: true});
  assert.equal(await inputPicker.count(), 0, "solar provides reported results only");
  assert.equal(await page.getByRole("slider", {name: "Adjust value"}).count(), 0);
  await page.getByText("Compare sales outcomes", {exact:true}).click();
  for (const [label,value] of [["Selling price per unit","10"],["Cost per unit","4"],["Customers","100"]]) {
    await page.getByLabel(label,{exact:true}).fill(value);
  }
  await page.getByRole("button",{name:"Set starting case"}).click();
  await page.getByLabel("Selling price per unit",{exact:true}).fill("12");
  await page.getByLabel("Customers",{exact:true}).fill("120");
  await page.getByRole("button",{name:"Generate comparison PDF"}).click();
  const salesHeading = frame.getByRole("heading",{name:"Sales comparison"});
  await salesHeading.waitFor();
  const profitRow = frame.getByRole("row").filter({hasText:"Gross profit"});
  assert.deepEqual((await profitRow.locator("td").allTextContents()).slice(1),["600","960","360"]);
  await page.getByRole("button", { name: "Change the design" }).click();
  await page.getByLabel("Upload report template").setInputFiles(file);
  await page.getByRole("button", { name: "Change the design on screen" }).click();
  assert.equal(
    await page.getByLabel("Report title").inputValue(),
    "Solar pilot review",
  );
  await render();
  assert.equal(await frame.locator("h1").innerText(), "Solar pilot review");
  for (const [model, template, expected] of [
    ["repair-workshop.json", "participant-metrics.srg", "Atelier René"],
    ["storage-baseline.json", "participant-metrics.srg", "Battery operator"],
    ["hvac.json", "hvac.srg", "-12,400,000"],
    ["vpp.json", "brief.srg", "435,664.34"],
  ]) {
    await page.getByRole("button", { name: "Change the design" }).click();
    await choose(model);
    await page
      .getByLabel("Upload report template")
      .setInputFiles(path.join(examplesFolder, template));
    await render();
    assert.ok(
      (await frame.locator("body").innerText()).includes(expected),
      model,
    );
    if (model === "hvac.json") {
      await page.getByRole("button", {name: "What if?", exact:true}).click();
      await inputPicker.waitFor();
      const options = await inputPicker.locator("option").allTextContents();
      assert.ok(options.every(label => !/TOTAL REVENUE|TOTAL EXPENSES|NET VALUE/i.test(label)), "results are read-only");
      const size = inputPicker.locator("option").filter({hasText:/home owners.*size|size.*home owners/i}).first();
      await inputPicker.selectOption(await size.getAttribute("value"));
      const value = page.getByRole("spinbutton", {name: "Scenario value"});
      assert.equal(Number(await value.inputValue()), 100000);
      await page.getByRole("slider", {name:"Adjust value"}).press("ArrowRight");
      await page.waitForFunction(() => Number(document.querySelector("#scenario-value").value) !== 100000);
      await value.fill("120000");

      // Check the file bytes before Chromium serializes the multipart request.
      await page.evaluate(() => {
        const originalFetch = window.fetch.bind(window);
        window.fetch = async (url, init) => {
          if (url === "/api/reports" && init?.body instanceof FormData) {
            window.scenarioUpload = Array.from(new Uint8Array(await init.body.get("model").arrayBuffer()));
            window.fetch = originalFetch;
          }
          return originalFetch(url, init);
        };
      });
      const generatedPdf = page.waitForResponse(r => r.url().endsWith("/pdf") && r.status() === 200);
      await page.getByRole("button",{name:"Generate comparison",exact:true}).click();
      const pdfBytes = await (await generatedPdf).body();
      const table = frame.locator("table.input-comparison");
      await table.waitFor();
      assert.deepEqual(await table.locator("thead th").allTextContents(), ["Figure","Original","What if","Difference"]);
      const inputRow = table.locator("tbody tr").filter({hasText:/SIZE/i}).first();
      const cells = await inputRow.locator("td").allTextContents();
      const numericCells = cells.slice(1).map(cell => Number(cell.replaceAll(",", "").match(/[-+]?\d+(?:\.\d+)?/)[0]));
      assert.deepEqual(numericCells, [100000, 120000, 20000]);
      assert.deepEqual(Buffer.from(await page.evaluate(() => window.scenarioUpload)), await fs.readFile(path.join(examplesFolder,model)));
      const downloaded = page.waitForEvent("download");
      await page.getByRole("button",{name:"Save the PDF",exact:true}).click();
      const output = path.join(dir, "input-comparison.pdf");
      await (await downloaded).saveAs(output);
      assert.deepEqual(await fs.readFile(output), pdfBytes);
    }
  }
  await page.getByRole("button", { name: "Change the design" }).click();
  await page
    .getByLabel("Upload report template")
    .setInputFiles({
      name: "bad.srg",
      mimeType: "text/plain",
      buffer: Buffer.from("# Heading\n{{> missing}}"),
    });
  await make.click();
  await page.getByRole("alert").waitFor();
  assert.equal(await page.locator("iframe").count(), 0);
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page
    .getByLabel("Change model JSON")
    .setInputFiles(path.join(examplesFolder, "partner-ledger.json"));
  await page.getByRole("heading", { name: "Set up your report" }).waitFor();
  await page.getByRole("button", { name: "Pick the sections" }).click();
  await page
    .getByLabel("What should the report help readers do?")
    .selectOption("compare");
  await page
    .getByLabel("Short introduction (optional)")
    .fill("How do the partners compare?");
  await render();
  assert.ok(
    (await frame.locator("body").innerText()).includes(
      "How do the partners compare?",
    ),
  );
  await frame
    .getByRole("button", { name: "View source for 3,150.75", exact: false })
    .click();
  const detail = await frame.locator(".trace-panel:popover-open").innerText();
  for (const expected of [
    "Cedar cooperative",
    "Balance after fees",
    "3150.75",
    "2028",
    "partner-ledger.json",
    "/ledger/1/performance/balanceAfterFees",
  ])
    assert.ok(detail.includes(expected), expected);
  await page.getByRole("button", { name: "Change the design" }).click();
  await page.getByText("How we read this file").click();
  await page.getByRole("button", { name: "Change how this file is read" }).click();
  await page
    .getByLabel("Load saved choices")
    .setInputFiles(path.join(examplesFolder, "partner-ledger.mapping.json"));
  await page.getByText("Saved choices loaded.", { exact: false }).waitFor();
  await page.getByRole("button", { name: "Use these choices" }).click();
  await page.getByRole("heading", { name: "Set up your report" }).waitFor();
  await page
    .getByLabel("Upload report template")
    .setInputFiles(path.join(examplesFolder, "participant-metrics.srg"));
  await page.getByRole("button", { name: "Edit the design text" }).click();
  await page
    .getByLabel("Design text")
    .fill("# Energy review\n!metric /performance/yieldMWh\n{{> metrics}}");
  await render();
  assert.equal(await frame.locator("h1").innerText(), "Energy review");
  assert.ok(
    (await frame.locator("body").innerText()).includes("Energy delivered"),
  );
  assert.equal(
    await frame
      .locator('[data-property="/performance/balanceAfterFees"]')
      .count(),
    0,
  );
  for (const stem of ["site-readings", "workshop-log"]) {
    await page.getByRole("button", { name: "Change the design" }).click();
    await page
      .getByLabel("Change model JSON")
      .setInputFiles(path.join(examplesFolder, stem + ".json"));
    await page.getByRole("heading", { name: "Set up your report" }).waitFor();
    await page.getByRole("button", { name: "Pick the sections" }).click();
    await render();
    await frame.locator("table button").first().click();
    const detail = await frame.locator(".trace-panel:popover-open").innerText();
    assert.ok(detail.includes(stem + ".json"), detail);
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS mapped and native JSON, field suggestions and manual confirmation, mapping reuse, goal choice, in-place trace, measure filtering, editing an uploaded template, eight input files including keyed vectors and nested long records, uploaded and visual layouts, section order, saved template round trip, selection, trace, same-report PDF, invalid layout and mobile width.",
  );
} finally {
  await browser.close();
  await fs.rm(dir, { recursive: true, force: true });
}
