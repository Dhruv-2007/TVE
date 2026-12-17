package org.ecosphere.srg;

import com.fasterxml.jackson.databind.JsonNode;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

record ReportAdjustment(String id, BigDecimal value) {
  static ReportAdjustment parse(JsonNode n) {
    String id = n.path("id").asText("");
    String number = n.path("value").asText("");
    Problem.require(id.matches("[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}")
        && number.matches("-?[0-9]{1,15}(\\.[0-9]{1,12})?"), "Choose a figure and enter a valid number.");
    return new ReportAdjustment(id, new BigDecimal(number));
  }

  static String figureId(Cell c) {
    // Source fields and original value distinguish periods and measurements, and
    // keep a figure's identity across sections, ordering, and translated formats.
    String key = String.join("\u0000", c.element(), c.property(), c.period(), c.formulaId(),
        c.pointer(), c.unit(), c.raw(), String.valueOf(c.fractionalPercent()));
    return UUID.nameUUIDFromBytes(key.getBytes(StandardCharsets.UTF_8)).toString();
  }

  static BigDecimal displayed(Cell c) {
    return c.fractionalPercent() ? c.value().movePointRight(2) : c.value();
  }
}
