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
