@e2e
Feature: Default annotated game

  Scenario: Load the Kasparov-Topalov game at move 23
    Given the default game is open
    And the workspace has rendered
    Then the current move in the move list is "Qd6"
    And the move list has 87 plies
