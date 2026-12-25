@e2e
Feature: Analysis settings requests

  Scenario: Ask the user for more lines
    Given the home page is open
    And the workspace has rendered
    And the chat API returns a settings request for 3 lines and then a reply
    When I open the Explanations tab
    And I send "Give me three candidate plans"
    Then the settings request shows "Lines: 1 → 3"
    And the chat shows the coach reply "The settings request is above."
    When I open the analysis settings from the request
    Then the analysis settings popover is visible
    When I open the Explanations tab
    And I dismiss the settings request
    Then the settings request card is hidden
