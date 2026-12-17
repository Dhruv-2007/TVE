package org.ecosphere.srg;

import java.math.BigDecimal;
import java.util.*;

/** Evaluate only documented, visible VPP arithmetic that reproduces the supplied baseline. */
final class ScenarioResults {
    private record Ref(String name, String period) {}
    private record Amount(BigDecimal original, BigDecimal scenario) {
        static final Amount ZERO = new Amount(BigDecimal.ZERO, BigDecimal.ZERO);
        static final Amount ONE = new Amount(BigDecimal.ONE, BigDecimal.ONE);
        Amount plus(Amount x) { return new Amount(original.add(x.original), scenario.add(x.scenario)); }
        Amount minus(Amount x) { return new Amount(original.subtract(x.original), scenario.subtract(x.scenario)); }
        Amount times(Amount x) { return new Amount(original.multiply(x.original), scenario.multiply(x.scenario)); }
        boolean bounded() {
            return original.precision() <= 64 && scenario.precision() <= 64
                    && Math.abs(original.scale()) <= 64 && Math.abs(scenario.scale()) <= 64;
        }
    }

    private final Map<Ref, Cell> symbols = new HashMap<>();
    private final Map<Cell, Amount> known = new HashMap<>();
    private final Map<String, BigDecimal> changes = new HashMap<>();
    private final ReportAdjustment change;
    private ScenarioResults(ReportAdjustment change) { this.change = change; }

    static Map<String, BigDecimal> calculate(ReportView view, ReportAdjustment change) {
        if (change == null || !view.blocks().containsKey("assumptions")) return Map.of();
        var calculation = new ScenarioResults(change);
        for (var tables : view.blocks().values())
            for (var table : tables) for (var row : table.rows()) for (var c : row.cells()) {
                String name = c.input() ? c.element() : c.element() + "." + c.property();
                calculation.symbols.putIfAbsent(new Ref(name, c.period()), c);
            }
        for (var c : calculation.symbols.values()) calculation.evaluate(c, new HashSet<>());
        for (var table : view.blocks().getOrDefault("financials", List.of())) calculation.totals(table);
        return calculation.changes;
    }

    private Amount evaluate(Cell cell, Set<Cell> visiting) {
        if (known.containsKey(cell)) return known.get(cell);
        if (visiting.size() >= 16 || !visiting.add(cell)) return null;
        Amount result;
        if (cell.input()) {
            var value = cell.value();
            if (ReportAdjustment.figureId(cell).equals(change.id()))
                value = cell.fractionalPercent() ? change.value().movePointLeft(2) : change.value();
            result = new Amount(cell.value(), value);
        } else {
            result = expression(cell.formula(), cell.period(), visiting);
            result = verify(cell, result);
        }
        visiting.remove(cell);
        known.put(cell, result);
        return result;
    }

    private Amount verify(Cell c, Amount value) {
        if (value == null || !value.bounded() || value.original.compareTo(c.value()) != 0) return null;
        if (value.original.compareTo(value.scenario) != 0) {
            var shown = c.fractionalPercent() ? value.scenario.movePointRight(2) : value.scenario;
            changes.put(ReportAdjustment.figureId(c), shown);
        }
        return value;
    }

    private Amount expression(String formula, String period, Set<Cell> visiting) {
        // Supported example: p-households × p-kw ÷ 1000 × p-avail × p-share-fcr.
        if (formula.isBlank() || formula.length() > 240) return null;
        String[] words = formula.split(" ");
        int count = words.length;
        boolean inactive = false;
        if (count >= 3 && words[count-1].equals("only)") && words[count-2].matches("\\([0-9]{4}")) {
            inactive = !period.equals(words[count-2].substring(1));
            count -= 2;
        }
        if (count % 2 != 1 || count > 17) return null;
        Amount result = Amount.ONE;
        for (int i = 0; i < count; i += 2) {
            if (i > 0 && words[i-1].equals("÷") && words[i].equals("1000")) {
                result = result.times(new Amount(new BigDecimal("0.001"), new BigDecimal("0.001")));
                continue;
            }
            if (i > 0 && !words[i-1].equals("×")) return null;
            var operand = symbols.get(new Ref(words[i], period));
            if (operand == null) operand = symbols.get(new Ref(words[i], ""));
            if (operand == null) return null;
            var amount = evaluate(operand, visiting);
            if (amount == null) return null;
            result = result.times(amount);
            if (!result.bounded()) return null;
        }
        return inactive ? Amount.ZERO : result;
    }

    private void totals(Table table) {
        // Financial line roles are disclosed by this adapter as "<label> · <kind>".
        // A partial view can withhold the role. In that case totals cannot be verified.
        var sums = new HashMap<Ref, Amount>();
        var totals = new LinkedHashMap<Ref, Cell>();
        for (var row : table.rows()) {
            for (var c : row.cells()) {
                if (c.property().startsWith("cashFlow.")) {
                    totals.put(new Ref(c.property(), c.period()), c);
                    continue;
                }
                int separator = row.label().lastIndexOf(" · ");
                if (separator < 0) return;
                String kind = row.label().substring(separator + 3);
                if (!Set.of("revenue","expense","investment").contains(kind)) return;
                var key = new Ref(kind, c.period());
                var amount = known.get(c);
                if (amount == null || sums.containsKey(key) && sums.get(key) == null) sums.put(key, null);
                else sums.put(key, sums.getOrDefault(key, Amount.ZERO).plus(amount));
            }
        }
        for (String period : table.columns()) {
            var revenue = total("revenue", "revenue", period, totals, sums);
            var expense = total("expenses", "expense", period, totals, sums);
            var investment = total("investment", "investment", period, totals, sums);
            var net = totals.get(new Ref("cashFlow.net",period));
            if (net != null && net.formula().equals("revenue − expenses − investment")
                    && revenue != null && expense != null && investment != null)
                verify(net, revenue.minus(expense).minus(investment));
        }
    }

    private Amount total(String property, String kind, String period, Map<Ref,Cell> totals,
                         Map<Ref,Amount> sums) {
        var cell = totals.get(new Ref("cashFlow." + property, period));
        if (cell == null || !cell.formula().equals("sum of " + kind + " lines")) return null;
        return verify(cell, sums.getOrDefault(new Ref(kind, period), Amount.ZERO));
    }
}
