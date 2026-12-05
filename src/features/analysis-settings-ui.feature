@e2e
Feature: Analysis settings UI

  Scenario: Choose the full engine
    Given the home page is open in play mode
    When the analysis shows a principal variation
    And I choose the full engine
    Then the engine is "Stockfish 19 Full"
    And the analysis shows a principal variation

  Scenario: Show several lines
    Given the home page is open in play mode
    When the analysis shows a principal variation
    And I open the analysis settings
    And I set the number of lines to 3
    Then the analysis shows 3 principal variations

  Scenario: Analyse without a depth limit
    Given the home page is open in play mode
    When the analysis shows a principal variation
    And I open the analysis settings
    And I choose unlimited depth
    Then the depth keeps increasing

  Scenario: Show the raw engine output
    Given the home page is open in play mode
    When the analysis shows a principal variation
    And I open the analysis settings
    And I turn on the raw view
    Then I see the UCI output

  Scenario: Remember the settings
    Given the home page is open in play mode
    When the analysis shows a principal variation
    And I open the analysis settings
    And I set the number of lines to 2
    And I reload the page
    Then the analysis shows 2 principal variations
