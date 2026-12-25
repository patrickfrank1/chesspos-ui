@e2e
Feature: Engine boot

  Scenario: The page is cross-origin isolated
    Given the home page is open
    When the workspace has rendered
    Then the page reports cross-origin isolation

  Scenario: The engine starts and analyses
    Given the home page is open
    When the workspace has rendered
    Then the analysis shows a principal variation
    And the engine is "Stockfish 19 Lite"

  Scenario: Reuse the downloaded engine after reloading
    Given the home page is open with tracked engine downloads
    When the workspace has rendered
    Then the analysis shows a principal variation
    And the engine was downloaded once
    When I reload the engine page
    And the workspace has rendered
    Then the analysis shows a principal variation
    And the engine was downloaded once
