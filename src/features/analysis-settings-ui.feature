@e2e
Feature: Analysis settings UI

  Scenario: Choose the full Stockfish build
    Given the home page is open in play mode
    When the analysis shows a principal variation
    And I open the analysis settings
    And I choose the full build
    And I apply the settings
    Then the engine is "Stockfish 19 Full"
    And the analysis shows a principal variation

  Scenario: Show the build download size
    Given the home page is open in play mode
    When the analysis shows a principal variation
    And I open the analysis settings
    Then the build description shows "1.8 MB"

  Scenario: Show the advanced statistics
    Given the home page is open in play mode
    When the analysis shows a principal variation
    And I open the analysis settings
    And I turn on the advanced stats
    And I apply the settings
    Then I see the advanced statistics

  Scenario: Show several lines
    Given the home page is open in play mode
    When the analysis shows a principal variation
    And I open the analysis settings
    And I set the number of lines to 3
    And I apply the settings
    Then the analysis shows 3 principal variations

  Scenario: Analyse without a depth limit
    Given the home page is open in play mode
    When the analysis shows a principal variation
    And I open the analysis settings
    And I choose unlimited depth
    And I apply the settings
    Then the depth keeps increasing

  Scenario: Show the raw engine output
    Given the home page is open in play mode
    When the analysis shows a principal variation
    And I open the analysis settings
    And I turn on the raw view
    And I apply the settings
    Then I see the UCI output

  Scenario: Offer every thread the engine supports
    Given the home page is open in play mode
    When the analysis shows a principal variation
    And I open the analysis settings
    Then the thread input allows 32 threads
    And the thread input shows 1

  Scenario: Changing the threads does not download the engine again
    Given the home page is open in play mode
    When the analysis shows a principal variation
    And I open the analysis settings
    And I change the thread count to 2
    And I apply the settings
    Then the engine is not downloaded again
    And the analysis shows a principal variation

  Scenario: Changes only apply after confirmation
    Given the home page is open in play mode
    When the analysis shows a principal variation
    And I open the analysis settings
    And I set the number of lines to 3
    And I close the analysis settings
    Then the analysis still shows 1 principal variation

  Scenario: Remember the settings
    Given the home page is open in play mode
    When the analysis shows a principal variation
    And I open the analysis settings
    And I set the number of lines to 2
    And I apply the settings
    And I reload the page
    Then the analysis shows 2 principal variations
