Feature: Tool call budget

  Scenario: Do not warn early
    Given 7 tool calls have been used
    When the text tool result "Analysis" is delivered
    Then the result has no tool budget warning

  Scenario: Warn when two calls remain
    Given 8 tool calls have been used
    When the text tool result "Analysis" is delivered
    Then the result contains "Tool budget"
    And the warning says "2 tool calls left"

  Scenario: Warn when one call remains
    Given 9 tool calls have been used
    When the text tool result "Analysis" is delivered
    Then the warning says "1 tool call left"

  Scenario: Preserve structured tool output
    Given 10 tool calls have been used
    When a structured tool result is delivered
    Then the structured result has a tool budget warning
