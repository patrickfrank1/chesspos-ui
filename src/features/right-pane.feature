@e2e
Feature: Right pane views

  Scenario: The right pane offers the workspace views
    Given the home page is open
    When the workspace has rendered
    Then the right half shows the Analysis tab
    And the right half offers the Explanations tab
    And the right half offers the Search tab

  Scenario: The later views are placeholders
    Given the home page is open
    When the workspace has rendered
    And I open the Explanations tab
    Then the right half shows "Not available yet"
    And I open the Search tab
    Then the right half shows "Not available yet"
