import { Component, EventEmitter, Input, Output } from "@angular/core";

@Component({
  selector: "report-appearance",
  standalone: true,
  template: `
    <details>
      <summary>Report appearance</summary>
      <div class="appearance-fields">
        <label>Report font
          <select aria-label="Report font" [value]="font" (change)="fontChange.emit($any($event.target).value)">
            <option value="sans">Sans serif</option>
            <option value="serif">Serif</option>
            <option value="mono">Monospace</option>
          </select>
        </label>
        <label>Report accent colour
          <input type="color" aria-label="Report accent colour" [value]="accent"
            (input)="accentChange.emit($any($event.target).value)">
        </label>
      </div>
    </details>
  `,
  styles: [`
    .appearance-fields { display:flex; flex-wrap:wrap; align-items:start; gap:12px 24px; margin-top:16px }
    label { font-weight:600; font-size:14px }
    input { display:block; margin-top:6px; height:38px; width:68px; cursor:pointer }
  `],
})
export class ReportAppearance {
  @Input() font = "sans";
  @Input() accent = "#24665b";
  @Output() fontChange = new EventEmitter<string>();
  @Output() accentChange = new EventEmitter<string>();
}
