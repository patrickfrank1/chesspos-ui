@e2e
Feature: Chess board

  Scenario: Display the starting position
    Given the board preview page is open
    When the board has rendered
    Then it shows 32 pieces
