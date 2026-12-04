@e2e
Feature: Workspace panels

  Scenario: Switch between the moves and import panels
    Given the home page is open
    When the workspace has rendered
    Then the moves panel is visible
    And the import panel is hidden
    When I click the "Import" tab
    Then the import panel is visible
    And the moves panel is hidden
    And the board is still visible

  Scenario: Setup mode shows the setup panel
    Given the home page is open
    When the workspace has rendered
    And I switch to setup mode
    Then the setup panel is visible
    And the moves panel is hidden
