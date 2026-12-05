@e2e
Feature: Analysis view

  Scenario: Show analysis for the current position
    Given the home page is open in play mode
    When I open the Analysis tab
    Then the analysis shows a principal variation
    And the analysis shows a depth
    And the analysis shows a score

  Scenario: Restart the analysis after a move
    Given the home page is open in play mode
    When the analysis shows a principal variation
    And I move the piece from e2 to e4
    Then the analysis shows a line for Black to move

  Scenario: Pause and resume
    Given the home page is open in play mode
    When the analysis shows a principal variation
    And I pause the analysis
    Then the analysis is paused
    When I resume the analysis
    Then the analysis is searching

  Scenario: Show the evaluation bar
    Given the home page is open in play mode
    When the analysis shows a principal variation
    Then the board has an evaluation bar

  Scenario: A finished game shows its result
    Given the home page is open with the FEN "7k/6Q1/6K1/8/8/8/8/8 b - - 0 1"
    When I open the Analysis tab
    Then the analysis shows "Checkmate"
