<#if comparisonRows??>
<div class="appendix"><h2>What-if comparison</h2>
<p>The first row shows the adjusted input. The report body shows the supplied baseline.</p>
<table class="input-comparison"><thead><tr><th>Figure</th><th>Original</th><th>What if</th><th>Difference</th></tr></thead><tbody>
<#list comparisonRows as row><tr><td>${row.label}<#if row.unit?has_content> (${row.unit})</#if></td><td>${row.original}</td><td>${row.scenario}</td><td>${row.difference}</td></tr></#list>
</tbody></table>
<#if comparisonRows?size == 1><p>No dependent result could be recalculated from the available formulas.</p><#else><p>The additional rows show changes calculated from supported formulas. Other supplied results have no scenario estimate here.</p></#if></div>
</#if>
<#if sources?has_content><div class="appendix"><input type="checkbox" class="source-toggle" id="source-toggle"/><label for="source-toggle" class="source-index-label">Show full source index</label><div class="source-list"><h2>Sources</h2><p class="note">Match the S reference beside a value to its element and property below. For yearly figures, use the year at the top of the value’s column. Gold shading marks model inputs.</p>
<table class="source"><thead><tr><th scope="col">Ref.</th><th scope="col">Element and property</th><th scope="col">Source detail</th></tr></thead><tbody>
<#list sources as s><tr id="${s.ref}"><td>${s.ref}</td><td><b>${s.property}</b><br/>${s.element}<#if s.pointer?has_content><br/>JSON location: ${s.pointer}</#if><#if s.formulaId?has_content><br/>Formula ID<br/>${s.formulaId}</#if></td><td>${s.kind} · ${s.unit}<#if s.formula?has_content><br/>${s.formula}</#if></td></tr></#list>
</tbody></table></div></div></#if></body></html>
