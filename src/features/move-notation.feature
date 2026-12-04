Feature: Move notation

  Scenario: Number the main line
    Given a tree with the moves "e4 e5 Nf3 Nc6"
    When the move list is formatted
    Then it reads "1. e4 e5 2. Nf3 Nc6"

  Scenario: Number a variation that replaces black's move
    Given a tree with the moves "e4 e5"
    When I step back to the position after "e4"
    And I play "c5"
    And the move list is formatted
    Then it reads "1. e4 e5 (1... c5)"

  Scenario: Number a variation that replaces white's move
    Given a tree with the moves "e4 e5 Nf3"
    When I step back to the position after "e5"
    And I play "d4"
    And the move list is formatted
    Then it reads "1. e4 e5 2. Nf3 (2. d4)"
