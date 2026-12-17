package org.ecosphere.srg;

import com.fasterxml.jackson.databind.JsonNode;
import java.math.BigDecimal;
import java.text.NumberFormat;
import java.util.Locale;

final class SalesComparison {
    private record Sales(BigDecimal price, BigDecimal cost, BigDecimal customers, BigDecimal perCustomer) {
        BigDecimal units() { return customers.multiply(perCustomer); }
        BigDecimal costs() { return units().multiply(cost); }
        BigDecimal revenue() { return units().multiply(price); }
        BigDecimal grossProfit() { return revenue().subtract(costs()); }
    }

    private static BigDecimal amount(JsonNode data, String key, boolean whole) {
        String text = data.path(key).asText("");
        Problem.require(text.matches(whole ? "[0-9]{1,9}" : "[0-9]{1,9}(\\.[0-9]{1,4})?"),
                "Enter nonnegative prices and costs (up to four decimals), and whole counts of up to nine digits.");
        return new BigDecimal(text);
    }

    private static Sales sales(JsonNode data) {
        return new Sales(amount(data,"price",false), amount(data,"cost",false),
                amount(data,"customers",true), amount(data,"perCustomer",true));
    }

    static String render(JsonNode data, String locale, String currency) {
        Sales base = sales(data.path("base")), scenario = sales(data.path("scenario"));
        var format = NumberFormat.getNumberInstance(Locale.forLanguageTag(locale));
        format.setMaximumFractionDigits(4);
        String unit = currency != null && currency.matches("[A-Z]{3}") ? " (" + currency + ")" : "";
        var html = new StringBuilder("<div style=\"page-break-before:always\"><h2>Sales comparison</h2>"
                + "<p>Calculated from the assumptions below for one product over the same period. "
                + "Units sold = customers × units per customer. Gross profit excludes fixed costs and taxes.</p>"
                + "<table><thead><tr><th>Item</th><th>Original</th><th>What if</th><th>Change</th></tr></thead><tbody>");
        row(html,format,"Selling price per unit"+unit,base.price,scenario.price);
        row(html,format,"Cost per unit"+unit,base.cost,scenario.cost);
        row(html,format,"Customers",base.customers,scenario.customers);
        row(html,format,"Units per customer",base.perCustomer,scenario.perCustomer);
        row(html,format,"Units sold",base.units(),scenario.units());
        row(html,format,"Revenue"+unit,base.revenue(),scenario.revenue());
        row(html,format,"Total unit costs"+unit,base.costs(),scenario.costs());
        row(html,format,"Gross profit"+unit,base.grossProfit(),scenario.grossProfit());
        return html.append("</tbody></table></div>").toString();
    }

    private static void row(StringBuilder html, NumberFormat format, String label, BigDecimal a, BigDecimal b) {
        html.append("<tr><td>").append(label).append("</td><td>").append(format.format(a))
            .append("</td><td>").append(format.format(b)).append("</td><td>")
            .append(format.format(b.subtract(a))).append("</td></tr>");
    }
}
