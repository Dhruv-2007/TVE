import assert from "node:assert/strict";
import test from "node:test";
import { sliderBounds, validAdjustment } from "../out/scenario.js";
import { reportForm } from "../out/api.js";

test("scenario submission preserves the upload and precise display-unit decimal", async () => {
  const contents = '{ "amount": 900719925474099312345 }';
  const source = new File([contents], "model.json");
  const adjustment = {id:"visible-figure",value:"123456789012345.000000000001"};
  const form = reportForm(source, new File(["# Report"],"layout.srg"),["a"],"en-GB",
      undefined,undefined,undefined,undefined,adjustment);
  assert.equal(await form.get("model").text(), contents);
  assert.deepEqual(JSON.parse(form.get("adjustment")),adjustment);
  assert.ok(validAdjustment(adjustment.value,"123456789012345.000000000002"));
  assert.equal(validAdjustment("3.500","3.50"),false);
  assert.equal(validAdjustment("-0.00","0"),false);
  assert.equal(validAdjustment("1e12","0"),false);
});

test("slider covers negative amounts, zero, and values entered outside its starting range", () => {
  assert.deepEqual(sliderBounds("-10500","-8000"),{min:-21000,max:0});
  assert.deepEqual(sliderBounds("0","0.5"),{min:-100,max:100});
  assert.deepEqual(sliderBounds("2.5","200"),{min:0,max:200});
});
