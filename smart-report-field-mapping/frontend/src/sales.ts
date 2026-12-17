import { Component, EventEmitter, Input, Output } from "@angular/core";

const assumptions = [
  { key: "price", label: "Selling price per unit" },
  { key: "cost", label: "Cost per unit" },
  { key: "customers", label: "Customers" },
  { key: "perCustomer", label: "Units per customer" },
] as const;
type Key = typeof assumptions[number]["key"];
type Values = Record<Key, string>;
export interface SalesInputs { base: Values; scenario: Values }
interface Figure { key: string; value: string; label: string }

@Component({
  selector: "sales-comparison",
  standalone: true,
  template: `
    <details>
      <summary>Compare sales outcomes</summary>
      <p>{{base ? "Adjust the assumptions to compare revenue and gross profit in your PDF." :
        "Enter sales assumptions for one product and one period."}}</p>
      <fieldset [disabled]="busy">
        <div class="sales-grid">
          @for (item of assumptions; track item.key) {
            <label>{{item.label}}
              <input type="number" min="0" [step]="step(item.key)" [value]="values[item.key]"
                (input)="values[item.key]=$any($event.target).value" [attr.aria-label]="item.label">
            </label>
          }
        </div>
        @if (!base && figures.length) {
          <details><summary>Use a model input</summary>
            <label>Model input to use<select #source>
              @for (f of figures; track f.key) { <option [value]="f.value">{{f.label}}</option> }
            </select></label>
            <label>Use for<select #target>
              @for (item of assumptions; track item.key) { <option [value]="item.key">{{item.label}}</option> }
            </select></label>
            <button (click)="useFigure(target.value, source.value)">Use figure</button>
          </details>
        }
        @if (!base) {
          <button [disabled]="!valid" (click)="setStartingCase()">Set starting case</button>
        } @else {
          <button class="primary" [disabled]="!valid || !changed" (click)="generate()">Generate comparison PDF</button>
          <button class="textbtn" (click)="base=undefined">Set up another case</button>
        }
      </fieldset>
    </details>
  `,
  styles: [`
    .sales-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:14px 20px; margin:14px 0 }
    label { display:block; font-size:14px; font-weight:600 }
    input { box-sizing:border-box; width:100%; display:block; margin-top:4px; padding:8px; border:1px solid #bbcbbc; border-radius:5px; font:inherit }
    button + button { margin-left:12px }
  `],
})
export class SalesComparison {
  @Input() busy = false;
  @Input() figures: Figure[] = [];
  @Output() compare = new EventEmitter<SalesInputs>();
  readonly assumptions = assumptions;
  values: Values = {price:"", cost:"", customers:"", perCustomer:"1"};
  base?: Values;
  step(key: Key) { return key === "customers" || key === "perCustomer" ? "1" : "0.0001"; }
  get valid() {
    return assumptions.every(({key}) => {
      const pattern = this.step(key) === "1" ? /^\d{1,9}$/ : /^\d{1,9}(\.\d{1,4})?$/;
      return pattern.test(this.values[key]);
    });
  }
  get changed() {
    const base = this.base;
    return base && assumptions.some(({key}) => Number(base[key]) !== Number(this.values[key]));
  }
  useFigure(key:string, value:string) {
    for (const item of assumptions) if (item.key===key) this.values[item.key]=value;
  }
  setStartingCase() { if (this.valid) this.base = {...this.values}; }
  generate() {
    if (this.base && this.valid && this.changed) this.compare.emit({base:this.base, scenario:{...this.values}});
  }
}
