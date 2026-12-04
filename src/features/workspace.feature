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

  Scenario: The setup controls fit in the panel
    Given the home page is open
    When the workspace has rendered
    And I switch to setup mode
    Then the setup panel is visible
    And the start playing button is visible on screen

  Scenario: The setup controls are laid out compactly
    Given the home page is open
    When the workspace has rendered
    And I switch to setup mode
    Then the white and black piece pickers share one row
    And the move and castling controls share the next row

  Scenario: The board uses most of the available height
    Given the home page is open
    When the workspace has rendered
    Then the board takes at least 68 percent of the viewport height
