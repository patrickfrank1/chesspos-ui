@e2e
Feature: Right pane views

  Scenario: The right pane offers the workspace views
    Given the home page is open
    When the workspace has rendered
    Then the right half shows the Analysis tab
    And the right half offers the Explanations tab
    And the right half offers the Search tab

  Scenario: The search view shows the position search
    Given the home page is open
    When the workspace has rendered
    And I open the Search tab
    Then the right half shows "Find similar positions"
