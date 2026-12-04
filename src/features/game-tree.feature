Feature: Game tree

  Scenario: Step through the main line
    Given a tree with the moves "e4 e5 Nf3"
    When I step back to the start
    Then the current move is none
    When I step forward
    Then the current move is "e4"
    When I step to the end
    Then the last move is "Nf3"

  Scenario: Create a variation by stepping back
    Given a tree with the moves "e4 e5"
    When I step back to the position after "e4"
    And I play "c5"
    Then the position after "e4" has 2 continuations
    And the current move is "c5"

  Scenario: Replaying an existing move selects it
    Given a tree with the moves "e4 e5"
    When I step back to the position after "e4"
    And I play "e5"
    Then the position after "e4" has 1 continuations
    And the current move is "e5"
